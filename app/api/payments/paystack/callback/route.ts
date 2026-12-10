import { NextRequest, NextResponse } from 'next/server';
import { verifyPaystackTransaction } from '@/src/lib/payments/paystack';
import {
  createPaystackInvoice,
  getPaystackBooking,
  getPaystackPaymentByReference,
  updatePaystackBookingStatus,
  updatePaystackPaymentStatus,
} from '@/src/lib/payments/paystack-server-data';
import { generateInvoiceNumber, generateSecureToken } from '@/src/lib/booking-machine';
import type { Invoice, BookingStatusHistory } from '@/src/types/domain';

/**
 * Paystack callback handler
 * GET /api/payments/paystack/callback?reference=xxx
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const reference = searchParams.get('reference');

  if (!reference) {
    return NextResponse.redirect(
      new URL('/payment-error?reason=missing_reference', request.url)
    );
  }

  try {
    // Verify transaction with Paystack
    const verification = await verifyPaystackTransaction(reference);

    if (verification.status !== 'success') {
      return NextResponse.redirect(
        new URL(`/payment-error?reason=payment_${verification.status}&ref=${reference}`, request.url)
      );
    }

    const payment = await getPaystackPaymentByReference(reference);

    if (!payment) {
      return NextResponse.redirect(
        new URL(`/payment-error?reason=payment_not_found&ref=${reference}`, request.url)
      );
    }

    if (
      verification.reference !== payment.providerReference ||
      verification.amount !== payment.amountMinor ||
      verification.currency.toUpperCase() !== payment.currency.toUpperCase()
    ) {
      return NextResponse.redirect(
        new URL(`/payment-error?reason=payment_mismatch&ref=${reference}`, request.url)
      );
    }

    const booking = await getPaystackBooking(payment.bookingId);
    
    if (!booking) {
      return NextResponse.redirect(
        new URL(`/payment-error?reason=booking_not_found&ref=${reference}`, request.url)
      );
    }

    if (booking.status === 'confirmed' && payment.status === 'succeeded') {
      // Already processed - redirect to payment page
      return NextResponse.redirect(
        new URL(`/pay/${payment.guestPayToken}?status=already_paid`, request.url)
      );
    }

    if (payment.status !== 'pending' || booking.status !== 'approved') {
      return NextResponse.redirect(
        new URL(`/payment-error?reason=booking_not_payable&ref=${reference}`, request.url)
      );
    }

    await updatePaystackPaymentStatus(payment.id, 'succeeded');
    await updatePaystackBookingStatus(booking.id, 'confirmed');

    // Create invoice
    const nowIso = new Date().toISOString();
    const invoice: Omit<Invoice, 'id'> = {
      bookingId: booking.id,
      bookingReference: booking.reference,
      invoiceNumber: generateInvoiceNumber(),
      venueName: booking.venueName,
      eventDate: booking.date,
      customerName: booking.guestName,
      customerEmail: booking.guestEmail,
      companyName: undefined,
      lineItems: [
        {
          description: `${booking.venueName} — ${booking.occasion} (${booking.guestCount} guests)`,
          amountMinor: payment.amountMinor,
        },
      ],
      discountOrFeeMinor: 0,
      amountPaidMinor: payment.amountMinor,
      currency: payment.currency,
      status: 'paid',
      userId: booking.userId || null,
      issuedAtUtc: nowIso,
    };

    await createPaystackInvoice(invoice);

    // Create booking history entry
    const historyEntry: BookingStatusHistory = {
      id: generateSecureToken('id'),
      bookingId: booking.id,
      fromStatus: 'approved',
      toStatus: 'confirmed',
      actor: 'payment_webhook:paystack',
      note: `Payment ${reference} verified via Paystack. Invoice ${invoice.invoiceNumber} issued.`,
      timestampUtc: nowIso,
    };

    // Note: BookingStatusHistory isn't in the data layer yet, so we skip saving it to Supabase
    // When the history table is added to Supabase, uncomment:
    // await SupabaseData.createBookingHistory(historyEntry);

    // Redirect to payment page with success status
    return NextResponse.redirect(
      new URL(`/pay/${payment.guestPayToken}?status=success`, request.url)
    );
  } catch (error) {
    console.error('[Paystack Callback] Error:', error);
    return NextResponse.redirect(
      new URL(`/payment-error?reason=verification_failed&ref=${reference}`, request.url)
    );
  }
}
