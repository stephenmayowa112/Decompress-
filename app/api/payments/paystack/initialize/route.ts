import { NextRequest, NextResponse } from 'next/server';
import { paystackProvider } from '@/src/lib/payments/paystack';
import {
  getPaystackBooking,
  getPaystackPaymentByToken,
} from '@/src/lib/payments/paystack-server-data';

/**
 * Initialize Paystack payment
 * POST /api/payments/paystack/initialize
 * 
 * This route creates a Paystack checkout session and returns the redirect URL.
 */
export async function POST(request: NextRequest) {
  try {
    const { guestPayToken } = await request.json();

    if (!guestPayToken) {
      return NextResponse.json(
        { error: 'Missing guestPayToken' },
        { status: 400 }
      );
    }

    // Load payment from database
    const payment = await getPaystackPaymentByToken(guestPayToken);
    
    if (!payment) {
      return NextResponse.json(
        { error: 'Payment not found' },
        { status: 404 }
      );
    }

    if (payment.status !== 'pending') {
      return NextResponse.json(
        { error: 'Payment already processed' },
        { status: 400 }
      );
    }

    // Load booking to get guest email
    const booking = await getPaystackBooking(payment.bookingId);
    
    if (!booking) {
      return NextResponse.json(
        { error: 'Booking not found' },
        { status: 404 }
      );
    }

    if (booking.status !== 'approved') {
      return NextResponse.json(
        { error: `Booking is ${booking.status}, not approved` },
        { status: 400 }
      );
    }

    // Initialize Paystack transaction and get checkout URL
    const checkoutUrl = await paystackProvider.getCheckoutUrl({
      payment,
      email: booking.guestEmail,
      metadata: {
        bookingId: booking.id,
        bookingReference: booking.reference,
        guestName: booking.guestName,
        venueName: booking.venueName,
        guestPayToken: payment.guestPayToken,
      },
    });

    return NextResponse.json({
      success: true,
      checkoutUrl,
      reference: payment.providerReference,
    });
  } catch (error) {
    console.error('[Paystack Initialize] Error:', error);
    return NextResponse.json(
      { 
        error: error instanceof Error ? error.message : 'Failed to initialize payment'
      },
      { status: 500 }
    );
  }
}
