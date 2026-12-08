'use client';

import { use } from 'react';
import { AlertCircle } from 'lucide-react';
import { BrandLinkButton } from '@/src/components/ui/Button';

export default function PaymentErrorPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string; ref?: string }>;
}) {
  const params = use(searchParams);
  const { reason, ref } = params;

  const errorMessages: Record<string, string> = {
    missing_reference: 'Payment reference is missing.',
    payment_failed: 'Payment was not successful.',
    payment_pending: 'Payment is still pending verification.',
    payment_not_found: 'Payment record could not be found.',
    booking_not_found: 'Associated booking could not be found.',
    verification_failed: 'Payment verification failed. Please contact support.',
  };

  const message = reason ? errorMessages[reason] : 'An error occurred during payment processing.';

  return (
    <div className="mx-auto max-w-2xl px-4 sm:px-6 py-10 sm:py-16 text-center space-y-6">
      <div className="flex justify-center">
        <div className="rounded-full bg-red-100 p-4">
          <AlertCircle className="h-12 w-12 text-red-600" />
        </div>
      </div>
      
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-brand-navy">
          Payment Error
        </h1>
        <p className="text-brand-navy/75">
          {message}
        </p>
        {ref && (
          <p className="text-sm text-brand-navy/60">
            Reference: <span className="font-mono">{ref}</span>
          </p>
        )}
      </div>

      <div className="flex flex-wrap justify-center gap-3 pt-4">
        <BrandLinkButton href="/contact" variant="primary" size="md">
          Contact Support
        </BrandLinkButton>
        <BrandLinkButton href="/account" variant="alternative" size="md">
          View My Account
        </BrandLinkButton>
      </div>
    </div>
  );
}
