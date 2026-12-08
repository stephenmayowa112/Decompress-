-- Atomic wallet funding and wallet booking payment operations.

CREATE OR REPLACE FUNCTION public.fund_wallet(
  p_user_id UUID,
  p_amount_minor BIGINT,
  p_currency VARCHAR,
  p_provider_reference VARCHAR,
  p_description VARCHAR
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wallet wallets%ROWTYPE;
  v_transaction wallet_transactions%ROWTYPE;
  v_currency VARCHAR(10);
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'Wallet user mismatch';
  END IF;

  IF p_amount_minor <= 0 THEN
    RAISE EXCEPTION 'Invalid wallet amount';
  END IF;

  v_currency := LEFT(COALESCE(NULLIF(p_currency, ''), 'NGN'), 10);

  SELECT * INTO v_wallet
  FROM wallets
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    INSERT INTO wallets (
      user_id,
      balance_minor,
      currency,
      provider_account_ref
    )
    VALUES (
      p_user_id,
      p_amount_minor,
      v_currency,
      'WAL-' || LEFT(REPLACE(p_user_id::TEXT, '-', ''), 8)
    )
    RETURNING * INTO v_wallet;
  ELSE
    UPDATE wallets
    SET balance_minor = v_wallet.balance_minor + p_amount_minor,
        currency = v_currency,
        updated_at = NOW()
    WHERE id = v_wallet.id
    RETURNING * INTO v_wallet;
  END IF;

  INSERT INTO wallet_transactions (
    wallet_id,
    user_id,
    type,
    amount_minor,
    currency,
    status,
    provider_reference,
    description
  )
  VALUES (
    v_wallet.id,
    p_user_id,
    'funding',
    p_amount_minor,
    v_currency,
    'succeeded',
    LEFT(p_provider_reference, 120),
    LEFT(COALESCE(p_description, 'Wallet funding via fintech provider (Sandbox)'), 300)
  )
  RETURNING * INTO v_transaction;

  RETURN jsonb_build_object(
    'wallet', row_to_json(v_wallet),
    'transaction', row_to_json(v_transaction)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_wallet_booking_payment(
  p_user_id UUID,
  p_booking_id UUID,
  p_payment_id UUID,
  p_amount_minor BIGINT,
  p_currency VARCHAR,
  p_provider_reference VARCHAR,
  p_description VARCHAR,
  p_company_name VARCHAR DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_wallet wallets%ROWTYPE;
  v_transaction wallet_transactions%ROWTYPE;
  v_booking bookings%ROWTYPE;
  v_payment payments%ROWTYPE;
  v_invoice invoices%ROWTYPE;
  v_currency VARCHAR(10);
  v_invoice_number VARCHAR(40);
BEGIN
  IF auth.uid() IS NOT NULL AND auth.uid() <> p_user_id THEN
    RAISE EXCEPTION 'Wallet user mismatch';
  END IF;

  IF p_amount_minor <= 0 THEN
    RAISE EXCEPTION 'Invalid wallet amount';
  END IF;

  v_currency := LEFT(COALESCE(NULLIF(p_currency, ''), 'NGN'), 10);

  SELECT * INTO v_booking
  FROM bookings
  WHERE id = p_booking_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  IF v_booking.user_id IS NOT NULL AND v_booking.user_id <> p_user_id THEN
    RAISE EXCEPTION 'Booking does not belong to wallet user';
  END IF;

  IF v_booking.status = 'confirmed' THEN
    SELECT * INTO v_invoice
    FROM invoices
    WHERE booking_id = v_booking.id;

    IF FOUND THEN
      SELECT * INTO v_wallet
      FROM wallets
      WHERE user_id = p_user_id;

      SELECT * INTO v_payment
      FROM payments
      WHERE id = p_payment_id
      FOR UPDATE;

      RETURN jsonb_build_object(
        'duplicate', true,
        'wallet', row_to_json(v_wallet),
        'transaction', NULL,
        'booking', row_to_json(v_booking),
        'payment', row_to_json(v_payment),
        'invoice', row_to_json(v_invoice)
      );
    END IF;
  END IF;

  IF v_booking.status <> 'approved' THEN
    RAISE EXCEPTION 'Booking is not eligible for payment';
  END IF;

  IF v_booking.amount_due_minor IS NULL OR v_booking.amount_due_minor <> p_amount_minor THEN
    RAISE EXCEPTION 'Booking payment amount mismatch';
  END IF;

  SELECT * INTO v_payment
  FROM payments
  WHERE id = p_payment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Payment not found';
  END IF;

  IF v_payment.booking_id <> v_booking.id THEN
    RAISE EXCEPTION 'Payment does not belong to booking';
  END IF;

  IF v_payment.user_id IS NOT NULL AND v_payment.user_id <> p_user_id THEN
    RAISE EXCEPTION 'Payment does not belong to wallet user';
  END IF;

  IF v_payment.status <> 'pending' THEN
    RAISE EXCEPTION 'Payment is no longer pending';
  END IF;

  IF v_payment.amount_minor <> p_amount_minor OR v_payment.currency <> v_currency THEN
    RAISE EXCEPTION 'Payment amount or currency mismatch';
  END IF;

  SELECT * INTO v_wallet
  FROM wallets
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wallet not found';
  END IF;

  IF v_wallet.balance_minor < p_amount_minor THEN
    RAISE EXCEPTION 'Insufficient wallet balance';
  END IF;

  UPDATE wallets
  SET balance_minor = v_wallet.balance_minor - p_amount_minor,
      updated_at = NOW()
  WHERE id = v_wallet.id
  RETURNING * INTO v_wallet;

  INSERT INTO wallet_transactions (
    wallet_id,
    user_id,
    type,
    amount_minor,
    currency,
    status,
    provider_reference,
    booking_reference,
    description
  )
  VALUES (
    v_wallet.id,
    p_user_id,
    'booking_payment',
    p_amount_minor,
    v_currency,
    'succeeded',
    LEFT(p_provider_reference, 120),
    LEFT(v_booking.reference, 20),
    LEFT(COALESCE(p_description, 'Booking payment from wallet'), 300)
  )
  RETURNING * INTO v_transaction;

  UPDATE payments
  SET status = 'succeeded',
      method = 'wallet',
      updated_at = NOW()
  WHERE id = v_payment.id
  RETURNING * INTO v_payment;

  UPDATE bookings
  SET status = 'confirmed',
      updated_at = NOW()
  WHERE id = v_booking.id
  RETURNING * INTO v_booking;

  v_invoice_number :=
    'INV-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', '') FROM 1 FOR 12));

  INSERT INTO invoices (
    booking_id,
    booking_reference,
    user_id,
    invoice_number,
    venue_name,
    event_date,
    customer_name,
    customer_email,
    company_name,
    line_items,
    discount_or_fee_minor,
    amount_paid_minor,
    currency,
    status
  )
  VALUES (
    v_booking.id,
    v_booking.reference,
    p_user_id,
    v_invoice_number,
    v_booking.venue_name,
    v_booking.event_date,
    v_booking.guest_name,
    v_booking.guest_email,
    NULLIF(p_company_name, ''),
    jsonb_build_array(
      jsonb_build_object(
        'description',
        v_booking.venue_name || ' - ' || v_booking.occasion || ' (' ||
          v_booking.guest_count::TEXT || ' guests)',
        'amountMinor',
        p_amount_minor
      )
    ),
    0,
    p_amount_minor,
    v_currency,
    'paid'
  )
  RETURNING * INTO v_invoice;

  INSERT INTO booking_status_history (
    booking_id,
    from_status,
    to_status,
    actor,
    note
  )
  VALUES (
    v_booking.id,
    'approved',
    'confirmed',
    'payment_webhook:wallet',
    'Wallet payment ' || v_payment.provider_reference ||
      ' verified and debited. Invoice ' || v_invoice.invoice_number || ' issued.'
  );

  INSERT INTO settlements (
    booking_id,
    booking_reference,
    customer_amount_received_minor,
    venue_bill_amount_minor,
    agreed_discount_minor,
    decompress_share_minor,
    amount_payable_to_venue_minor,
    amount_retained_minor,
    currency,
    settlement_status,
    updated_by
  )
  VALUES (
    v_booking.id,
    v_booking.reference,
    p_amount_minor,
    0,
    0,
    0,
    0,
    0,
    v_currency,
    'unreconciled',
    'system_on_wallet_payment'
  )
  ON CONFLICT (booking_id) DO NOTHING;

  RETURN jsonb_build_object(
    'duplicate', false,
    'wallet', row_to_json(v_wallet),
    'transaction', row_to_json(v_transaction),
    'booking', row_to_json(v_booking),
    'payment', row_to_json(v_payment),
    'invoice', row_to_json(v_invoice)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.fund_wallet(UUID, BIGINT, VARCHAR, VARCHAR, VARCHAR) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.complete_wallet_booking_payment(UUID, UUID, UUID, BIGINT, VARCHAR, VARCHAR, VARCHAR, VARCHAR) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fund_wallet(UUID, BIGINT, VARCHAR, VARCHAR, VARCHAR) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.complete_wallet_booking_payment(UUID, UUID, UUID, BIGINT, VARCHAR, VARCHAR, VARCHAR, VARCHAR) TO authenticated, service_role;
