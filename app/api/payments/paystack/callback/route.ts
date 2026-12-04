/**
 * Paystack Payment Callback Handler
 * This route is called when users return from Paystack checkout
 */

import { NextRequest, NextResponse } from 'next/server';
import { verifyPaystackTransaction } from '@/src/lib/payments/paystack';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const reference = searchParams.get('reference');
  const trxref = searchParams.get('trxref'); // Paystack also sends this

  if (!reference && !trxref) {
    return NextResponse.redirect(
      new URL('/payment/error?message=Missing+payment+reference', request.url)
    );
  }

  const paymentReference = reference || trxref;

  try {
    // Verify the transaction with Paystack
    const verification = await verifyPaystackTransaction(paymentReference!);

    if (verification.status === 'success') {
      // Payment successful - redirect to success page
      return NextResponse.redirect(
        new URL(`/payment/success?reference=${paymentReference}`, request.url)
      );
    } else {
      // Payment failed or pending
      return NextResponse.redirect(
        new URL(
          `/payment/error?message=Payment+${verification.status}&reference=${paymentReference}`,
          request.url
        )
      );
    }
  } catch (error) {
    console.error('Paystack callback error:', error);
    return NextResponse.redirect(
      new URL(
        `/payment/error?message=Verification+failed&reference=${paymentReference}`,
        request.url
      )
    );
  }
}
