-- Update all existing pending/approved bookings to ₦1 for testing
-- This ensures bookings created before the venue price change also use test amounts

UPDATE public.bookings
SET amount_due_minor = 100  -- ₦1.00 in kobo
WHERE status IN ('pending', 'approved')
  AND amount_due_minor > 100;  -- Only update bookings with amounts greater than ₦1

UPDATE public.payments
SET amount_minor = 100  -- ₦1.00 in kobo
WHERE status = 'pending'
  AND amount_minor > 100;  -- Only update pending payments with amounts greater than ₦1

-- Verify the updates
SELECT 
  b.reference,
  b.status,
  b.venue_name,
  b.amount_due_minor,
  CONCAT('₦', CAST(b.amount_due_minor / 100.0 AS DECIMAL(10,2))) as display_amount,
  p.amount_minor as payment_amount
FROM public.bookings b
LEFT JOIN public.payments p ON p.booking_id = b.id
WHERE b.status IN ('pending', 'approved')
ORDER BY b.created_at DESC
LIMIT 10;
