/**
 * Paystack Payment Provider Integration
 * https://paystack.com/docs/api/
 */

import { Payment, PaymentStatus } from '@/src/types/domain';
import { generateSecureToken } from '@/src/lib/booking-machine';
import type { PaymentProvider, CreateCheckoutInput } from '../payments';

export interface PaystackConfig {
  publicKey: string;
  secretKey: string;
  callbackUrl: string;
}

/**
 * Get Paystack configuration from environment variables
 */
export function getPaystackConfig(): PaystackConfig {
  const publicKey = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  const callbackUrl = process.env.APP_URL 
    ? `${process.env.APP_URL}/api/payments/paystack/callback`
    : 'http://localhost:3000/api/payments/paystack/callback';

  if (!publicKey || !secretKey) {
    throw new Error('Paystack keys not configured. Set NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY and PAYSTACK_SECRET_KEY');
  }

  return { publicKey, secretKey, callbackUrl };
}

/**
 * Initialize a Paystack transaction
 * https://paystack.com/docs/api/transaction/#initialize
 */
export async function initializePaystackTransaction(params: {
  email: string;
  amount: number; // In kobo (smallest currency unit)
  reference: string;
  callback_url: string;
  metadata?: Record<string, any>;
}): Promise<{
  authorization_url: string;
  access_code: string;
  reference: string;
}> {
  const config = getPaystackConfig();

  const response = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${config.secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Paystack initialization failed: ${error.message || response.statusText}`);
  }

  const result = await response.json();
  
  if (!result.status || !result.data) {
    throw new Error('Paystack initialization failed: Invalid response');
  }

  return result.data;
}

/**
 * Verify a Paystack transaction
 * https://paystack.com/docs/api/transaction/#verify
 */
export async function verifyPaystackTransaction(reference: string): Promise<{
  status: 'success' | 'failed' | 'pending';
  amount: number;
  currency: string;
  reference: string;
  metadata?: Record<string, any>;
}> {
  const config = getPaystackConfig();

  const response = await fetch(`https://api.paystack.co/transaction/verify/${reference}`, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${config.secretKey}`,
    },
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(`Paystack verification failed: ${error.message || response.statusText}`);
  }

  const result = await response.json();

  if (!result.status || !result.data) {
    throw new Error('Paystack verification failed: Invalid response');
  }

  return {
    status: result.data.status,
    amount: result.data.amount,
    currency: result.data.currency,
    reference: result.data.reference,
    metadata: result.data.metadata,
  };
}

/**
 * Paystack Payment Provider
 */
export class PaystackProvider implements PaymentProvider {
  readonly providerName = 'paystack';

  createCheckout(input: CreateCheckoutInput): Payment {
    const token = generateSecureToken('pay');
    // Use booking reference as base, add timestamp for uniqueness
    const reference = `${input.bookingReference}_${Date.now()}`;

    return {
      id: generateSecureToken('id'),
      bookingId: input.bookingId,
      bookingReference: input.bookingReference,
      userId: input.userId ?? null,
      provider: 'paystack',
      providerReference: reference,
      amountMinor: input.amountMinor,
      currency: input.currency,
      status: 'pending',
      method: input.method,
      guestPayToken: token,
      createdAtUtc: new Date().toISOString(),
    };
  }

  async verifyWebhook(payload: {
    eventId: string;
    bookingReference: string;
    providerReference: string;
    amountMinor: number;
    currency: string;
  }): Promise<{
    verified: boolean;
    duplicate: boolean;
    eventId: string;
    providerReference: string;
    error?: string;
  }> {
    try {
      // Verify the transaction with Paystack API
      const verification = await verifyPaystackTransaction(payload.providerReference);

      // Check if payment was successful
      if (verification.status !== 'success') {
        return {
          verified: false,
          duplicate: false,
          eventId: payload.eventId,
          providerReference: payload.providerReference,
          error: `Payment not successful: ${verification.status}`,
        };
      }

      // Verify amount matches
      if (verification.amount !== payload.amountMinor) {
        return {
          verified: false,
          duplicate: false,
          eventId: payload.eventId,
          providerReference: payload.providerReference,
          error: 'Amount mismatch',
        };
      }

      return {
        verified: true,
        duplicate: false,
        eventId: payload.eventId,
        providerReference: payload.providerReference,
      };
    } catch (error) {
      return {
        verified: false,
        duplicate: false,
        eventId: payload.eventId,
        providerReference: payload.providerReference,
        error: error instanceof Error ? error.message : 'Verification failed',
      };
    }
  }

  fetchStatus(payment: Payment): PaymentStatus {
    return payment.status;
  }

  refund(payment: Payment): Payment {
    // Paystack refunds are handled via their dashboard or API
    // This is a placeholder - implement actual refund API call if needed
    return {
      ...payment,
      status: 'refunded',
    };
  }

  /**
   * Initialize payment and get checkout URL
   * This should be called from your API route, not directly from the client
   */
  async getCheckoutUrl(params: {
    payment: Payment;
    email: string;
    metadata?: Record<string, any>;
  }): Promise<string> {
    const config = getPaystackConfig();

    const result = await initializePaystackTransaction({
      email: params.email,
      amount: params.payment.amountMinor,
      reference: params.payment.providerReference,
      callback_url: `${config.callbackUrl}?reference=${params.payment.providerReference}`,
      metadata: {
        bookingId: params.payment.bookingId,
        bookingReference: params.payment.bookingReference,
        ...params.metadata,
      },
    });

    return result.authorization_url;
  }
}

/**
 * Singleton instance
 */
export const paystackProvider = new PaystackProvider();
