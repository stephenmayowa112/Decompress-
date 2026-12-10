'use client';

import React, { use, useState, useEffect } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  CreditCard,
  Download,
  Lock,
  ShieldCheck,
  Wallet as WalletIcon,
} from 'lucide-react';
import { useDecompress } from '@/src/context/DecompressContext';
import { formatCurrencyMinor, formatUtcTimestamp } from '@/src/lib/format';
import { downloadInvoicePdf } from '@/src/lib/pdf-invoice';
import { generateSecureToken, generateInvoiceNumber } from '@/src/lib/booking-machine';
import { BrandButton, BrandLinkButton } from '@/src/components/ui/Button';
import * as SupabaseData from '@/src/lib/supabase/data';
import type { Payment, Booking } from '@/src/types/domain';

export default function TokenisedPaymentPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const {
    payments: contextPayments,
    bookings: contextBookings,
    invoices,
    wallet,
    siteSettings,
    currentUser,
    completePaymentCheckout,
    payBookingWithWallet,
  } = useDecompress();

  const [payment, setPayment] = useState<Payment | null | undefined>(undefined);
  const [booking, setBooking] = useState<any>(undefined);
  const [loading, setLoading] = useState(true);

  // Load payment from Supabase on mount
  useEffect(() => {
    async function loadPayment() {
      try {
        // Always load from Supabase to get the latest status
        // Payment links are designed for email access (cross-session)
        const dbPayment = await SupabaseData.getPaymentByToken(token);
        setPayment(dbPayment);
        
        if (dbPayment) {
          const dbBooking = await SupabaseData.getBooking(dbPayment.bookingId);
          setBooking(dbBooking);
        }
      } catch (err) {
        console.error('Error loading payment:', err);
        setPayment(null);
      } finally {
        setLoading(false);
      }
    }
    loadPayment();
  }, [token]);
  const existingInvoice = booking ? invoices.find((inv) => inv.bookingId === booking.id) : undefined;

  const [processing, setProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [paidInvoiceId, setPaidInvoiceId] = useState<string | null>(null);
  const [idempotentNotice, setIdempotentNotice] = useState(false);

  const activeInvoice =
    existingInvoice || invoices.find((inv) => inv.id === paidInvoiceId);

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-10 sm:py-16 text-center space-y-4">
        <h1 className="text-xl sm:text-2xl font-bold text-brand-navy">Loading payment details...</h1>
      </div>
    );
  }

  if (!payment || !booking) {
    return (
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-10 sm:py-16 text-center space-y-4">
        <h1 className="text-xl sm:text-2xl font-bold text-brand-navy">Payment link not found</h1>
        <p className="text-sm text-brand-navy/75">
          This payment link may have expired or does not match an approved booking in this session.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <BrandLinkButton href="/account" variant="primary" size="md" fullWidthOnMobile={false}>
            View My Account
          </BrandLinkButton>
          <BrandLinkButton href="/contact" variant="alternative" size="md" fullWidthOnMobile={false}>
            Contact Support
          </BrandLinkButton>
        </div>
      </div>
    );
  }

  const isPaid = payment.status === 'succeeded' && booking.status === 'confirmed' && Boolean(activeInvoice);
  const canUseWallet =
    siteSettings.walletEnabled &&
    Boolean(currentUser?.email_confirmed_at) &&
    Boolean(wallet && wallet.balanceMinor >= payment.amountMinor);
  
  // Determine active payment provider from environment (overrides stored provider field)
  const activeProvider = process.env.NEXT_PUBLIC_PAYMENT_PROVIDER || 'mock_sandbox';
  const isPaystackMode = activeProvider === 'paystack';
  const paystackPublicKey = process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;

  if (isPaystackMode && !paystackPublicKey) {
    console.error('NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY is not configured');
  }

  const handleGatewayCheckout = async () => {
    setErrorMessage(null);
    setProcessing(true);
    try {
      // Check if this is a Paystack payment based on environment (not stored provider)
      if (isPaystackMode) {
        // Use Paystack Popup (Inline) checkout instead of redirect
        // Load Paystack script dynamically
        const script = document.createElement('script');
        script.src = 'https://js.paystack.co/v1/inline.js';
        script.async = true;
        document.body.appendChild(script);

        await new Promise((resolve) => {
          script.onload = resolve;
        });

        // @ts-ignore - PaystackPop is loaded from external script
        const handler = window.PaystackPop.setup({
          key: paystackPublicKey,
          email: booking.guestEmail,
          amount: payment.amountMinor, // Amount in kobo
          currency: payment.currency,
          ref: payment.providerReference,
          metadata: {
            bookingId: booking.id,
            bookingReference: booking.reference,
            guestName: booking.guestName,
            venueName: booking.venueName,
            guestPayToken: payment.guestPayToken,
          },
          onClose: function() {
            setProcessing(false);
            setErrorMessage('Payment cancelled. You can try again when ready.');
          },
          callback: function(response: any) {
            // Payment successful on Paystack, now verify and confirm booking
            // Note: This must be a regular function, not async (Paystack requirement)
            
            // Handle async operations inside
            (async () => {
              try {
                // Reload payment and booking from Supabase to get latest status
                const updatedPayment = await SupabaseData.getPaymentByToken(token);
                const updatedBooking = updatedPayment ? await SupabaseData.getBooking(updatedPayment.bookingId) : null;
                
                if (!updatedPayment || !updatedBooking) {
                  throw new Error('Payment or booking not found');
                }
                
                // Check if already processed (webhook might have already updated it)
                if (updatedPayment.status === 'succeeded' && updatedBooking.status === 'confirmed') {
                  // Already confirmed by webhook
                  window.location.reload();
                  return;
                }
                
                // Update payment and booking status
                await SupabaseData.updatePayment(updatedPayment.id, {
                  status: 'succeeded',
                });
                
                await SupabaseData.updateBooking(updatedBooking.id, {
                  status: 'confirmed',
                });
                
                // Create invoice
                const nowIso = new Date().toISOString();
                const invoice = {
                  bookingId: updatedBooking.id,
                  bookingReference: updatedBooking.reference,
                  invoiceNumber: generateInvoiceNumber(),
                  venueName: updatedBooking.venueName,
                  eventDate: updatedBooking.date,
                  customerName: updatedBooking.guestName,
                  customerEmail: updatedBooking.guestEmail,
                  lineItems: [
                    {
                      description: `${updatedBooking.venueName} — ${updatedBooking.occasion} (${updatedBooking.guestCount} guests)`,
                      amountMinor: updatedPayment.amountMinor,
                    },
                  ],
                  discountOrFeeMinor: 0,
                  amountPaidMinor: updatedPayment.amountMinor,
                  currency: updatedPayment.currency,
                  status: 'paid' as const,
                  userId: updatedBooking.userId || null,
                  issuedAtUtc: nowIso,
                };
                
                await SupabaseData.createInvoice(invoice);
                
                // Reload the page to show success
                window.location.reload();
              } catch (err) {
                setErrorMessage(
                  err instanceof Error ? err.message : 'Payment verification failed. Please contact support with reference: ' + response.reference
                );
                setProcessing(false);
              }
            })();
          },
        });

        handler.openIframe();
        return;
      }

      // Fall back to mock sandbox for other providers
      const res = await completePaymentCheckout(token, 'card_sandbox');
      setPayment(res.payment);
      setBooking(res.booking);
      setPaidInvoiceId(res.invoice.id);
      if (res.duplicate) setIdempotentNotice(true);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to complete payment. Please try again.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleWalletCheckout = async () => {
    setErrorMessage(null);
    setProcessing(true);
    try {
      const res = await payBookingWithWallet(booking.id);
      setPayment((current) => (current ? { ...current, status: 'succeeded', method: 'wallet' } : current));
      setBooking(res.booking);
      setPaidInvoiceId(res.invoice.id);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to pay with wallet. Please try again.'
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-6 sm:py-14 space-y-5 sm:space-y-6">
      <div className="rounded-2xl sm:rounded-3xl bg-white p-4 sm:p-10 border border-brand-navy/15 space-y-5 sm:space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <p className="text-xs font-semibold text-brand-teal-text">
              Decompress Secure Payment · Ref {booking.reference}
            </p>
            <h1 className="text-xl sm:text-3xl font-bold text-brand-navy">
              {isPaid ? 'Booking Confirmed & Paid' : `Complete Payment for ${booking.venueName}`}
            </h1>
          </div>
          <div className="rounded-xl bg-surface-teal px-4 py-2.5 text-left sm:text-right shrink-0">
            <span className="block text-xs text-brand-navy/70">
              {isPaid ? 'Amount Paid' : 'Confirmed Amount Due'}
            </span>
            <span className="text-xl font-bold text-brand-navy tabular-nums">
              {formatCurrencyMinor(payment.amountMinor, payment.currency)}
            </span>
          </div>
        </div>

        {/* Booking Summary Grid */}
        <div className="rounded-2xl bg-surface p-4 sm:p-5 border border-brand-navy/10 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div>
            <span className="block text-xs text-brand-navy/65">Venue</span>
            <span className="font-semibold text-brand-navy">{booking.venueName}</span>
          </div>
          <div>
            <span className="block text-xs text-brand-navy/65">Guest Name</span>
            <span className="font-semibold text-brand-navy">{booking.guestName}</span>
          </div>
          <div>
            <span className="block text-xs text-brand-navy/65">Event Date &amp; Time</span>
            <span className="font-semibold text-brand-navy">
              {booking.date} at {booking.preferredTime}
            </span>
          </div>
          <div>
            <span className="block text-xs text-brand-navy/65">Party &amp; Occasion</span>
            <span className="font-semibold text-brand-navy">
              {booking.guestCount} guests · {booking.occasion}
            </span>
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 text-sm text-[#B91C1C]"
          >
            {errorMessage}
          </div>
        )}

        {isPaid && activeInvoice ? (
          <div className="space-y-5">
            <div className="rounded-2xl bg-surface-teal p-4 sm:p-5 border border-brand-teal/30 flex items-start gap-3">
              <CheckCircle2 className="h-6 w-6 text-brand-teal shrink-0 mt-0.5" />
              <div className="space-y-1 text-sm min-w-0">
                <p className="font-bold text-brand-navy">
                  Payment Verified (Invoice {activeInvoice.invoiceNumber})
                </p>
                <p className="text-brand-navy/80">
                  Your booking at <strong>{booking.venueName}</strong> is confirmed. Provider
                  reference: <span className="font-mono break-all">{payment.providerReference}</span>.
                </p>
                <p className="text-xs text-brand-navy/65">
                  Issued: {formatUtcTimestamp(activeInvoice.issuedAtUtc, siteSettings.defaultTimezone)}
                  {idempotentNotice ? ' · Duplicate webhook delivery safely ignored.' : ''}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3">
              <BrandButton
                type="button"
                variant="primary"
                size="md"
                onClick={() => downloadInvoicePdf(activeInvoice, siteSettings.defaultTimezone)}
                className="w-full sm:w-auto"
              >
                <Download className="h-4 w-4 mr-2 inline" />
                Download PDF Invoice
              </BrandButton>
              <BrandLinkButton href={`/venues/${booking.venueSlug}`} variant="alternative" size="md">
                View Venue Details
              </BrandLinkButton>
              {currentUser && (
                <BrandLinkButton href="/account" variant="secondary" size="md">
                  Go to My Bookings
                </BrandLinkButton>
              )}
            </div>
          </div>
        ) : siteSettings.guestPaymentMode === 'wallet_only' && !currentUser ? (
          <div className="rounded-2xl bg-[#FFF3E8] p-4 sm:p-5 border border-[#FDBA74] space-y-3">
            <p className="text-sm font-bold text-[#9A3412]">
              Sign in required for Wallet-Only Payment Mode
            </p>
            <p className="text-xs text-[#9A3412] leading-relaxed">
              This platform is currently configured to accept booking payments via a funded
              Decompress Wallet. Sign in or create an account to fund your wallet and confirm
              booking {booking.reference}.
            </p>
            <BrandLinkButton
              href={`/login?next=${encodeURIComponent(`/pay/${token}`)}`}
              variant="primary"
              size="md"
            >
              Sign In to Pay with Wallet
            </BrandLinkButton>
          </div>
        ) : (
          <div className="space-y-4">
            {siteSettings.guestPaymentMode !== 'wallet_only' && (
              <div className="rounded-2xl border border-brand-navy/15 p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <CreditCard className="h-5 w-5 text-brand-teal shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h2 className="text-base font-bold text-brand-navy">
                        {isPaystackMode 
                          ? 'Pay with Paystack' 
                          : 'Direct Checkout (Mock / Sandbox Payment Gateway)'}
                      </h2>
                      <p className="text-xs text-brand-navy/75 leading-relaxed">
                        {isPaystackMode
                          ? 'Secure payment processing via Paystack. A payment popup will open for you to complete your payment.'
                          : 'Processes payment via our provider-agnostic adapter with server-side HMAC-SHA256 webhook signature verification and idempotency protection.'}
                      </p>
                    </div>
                  </div>
                </div>

                <BrandButton
                  type="button"
                  variant="primary"
                  size="lg"
                  disabled={processing}
                  onClick={handleGatewayCheckout}
                  className="w-full sm:w-auto"
                >
                  {processing
                    ? (isPaystackMode ? 'Loading Paystack...' : 'Verifying Payment Webhook...')
                    : `Pay ${formatCurrencyMinor(payment.amountMinor, payment.currency)} Now`}
                </BrandButton>
              </div>
            )}

            {siteSettings.walletEnabled && (
              <div className="rounded-2xl border border-brand-teal/25 bg-surface-teal/40 p-4 sm:p-5 space-y-3">
                <div className="flex items-start gap-3">
                  <WalletIcon className="h-5 w-5 text-brand-teal shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-brand-navy">
                      Pay with Decompress Wallet
                    </h2>
                    {currentUser && wallet ? (
                      <p className="text-xs text-brand-navy/80">
                        Available provider-backed balance:{' '}
                        <strong className="tabular-nums">
                          {formatCurrencyMinor(wallet.balanceMinor, wallet.currency)}
                        </strong>
                      </p>
                    ) : (
                      <p className="text-xs text-brand-navy/75">
                        Sign in to pay using your Decompress Wallet balance.
                      </p>
                    )}
                  </div>
                </div>

                {currentUser ? (
                  canUseWallet ? (
                    <BrandButton
                      type="button"
                      variant="secondary"
                      size="md"
                      disabled={processing}
                      onClick={handleWalletCheckout}
                      className="w-full sm:w-auto"
                    >
                      {processing ? 'Processing Wallet Payment...' : 'Pay Using Wallet Balance'}
                    </BrandButton>
                  ) : (
                    <Link
                      href="/account/wallet"
                      className="inline-block text-sm font-semibold text-brand-teal-text underline"
                    >
                      Fund your wallet to pay this booking →
                    </Link>
                  )
                ) : (
                  <Link
                    href={`/login?next=${encodeURIComponent(`/pay/${token}`)}`}
                    className="inline-block text-sm font-semibold text-brand-teal-text underline"
                  >
                    Sign in to use Wallet →
                  </Link>
                )}
              </div>
            )}

            <div className="flex items-center gap-2 text-xs text-brand-navy/65 pt-1">
              <Lock className="h-3.5 w-3.5 text-brand-teal shrink-0" />
              <span>
                Your booking is confirmed immediately once the signed payment webhook is verified,
                and your downloadable PDF invoice is issued automatically.
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-brand-navy/65 text-center">
        <ShieldCheck className="h-4 w-4 text-brand-teal shrink-0" />
        <span>
          Need assistance with booking {booking.reference}? Contact{' '}
          <a href={`mailto:${siteSettings.supportEmail}`} className="underline font-semibold break-all sm:break-normal">
            {siteSettings.supportEmail}
          </a>
        </span>
      </div>
    </div>
  );
}
