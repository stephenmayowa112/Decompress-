/**
 * Initialize Paystack Payment
 * API route to create a Paystack checkout session
 */

import { NextRequest, NextResponse } from 'next/server';
import { paystackProvider } from '@/src/lib/payments/paystack';
import { createClient } from '@/src/lib/supabase/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { paymentId, email } = body;

    if (!paymentId || !email) {
      return NextResponse.json(
        { error: 'Missing required fields: paymentId, email' },
        { status: 400 }
      );
    }

    // Get the payment record from database
    const supabase = await createClient();
    const { data: payment, error: fetchError } = await supabase
      .from('payments')
      .select('*')
      .eq('id', paymentId)
      .single();

    if (fetchError || !payment) {
      return NextResponse.json(
        { error: 'Payment not found' },
        { status: 404 }
      );
    }

    // Check if already paid
    if (payment.status === 'succeeded') {
      return NextResponse.json(
        { error: 'Payment already completed' },
        { status: 400 }
      );
    }

    // Initialize Paystack transaction and get checkout URL
    const checkoutUrl = await paystackProvider.getCheckoutUrl({
      payment,
      email,
      metadata: {
        customer_email: email,
        booking_id: payment.booking_id,
      },
    });

    return NextResponse.json({
      success: true,
      checkoutUrl,
      reference: payment.provider_reference,
    });
  } catch (error) {
    console.error('Paystack initialization error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to initialize payment' },
      { status: 500 }
    );
  }
}
