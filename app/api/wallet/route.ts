import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/src/lib/supabase/server';
import { createAdminClient } from '@/src/lib/supabase/admin';
import { fromDatabase, fromDatabaseArray } from '@/src/lib/supabase/transforms';
import type { Wallet, WalletTransaction } from '@/src/types/domain';

type WalletActionBody = {
  action?: 'fund' | 'debit';
  amountMinor?: number;
  currency?: string;
  providerReference?: string;
  bookingReference?: string;
  description?: string;
  bookingId?: string;
  paymentId?: string;
  companyName?: string;
};

async function ensureUserWallet(
  admin: ReturnType<typeof createAdminClient>,
  userId: string,
  currency = 'NGN'
) {
  const { data: existing, error: fetchError } = await admin
    .from('wallets')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (fetchError) throw fetchError;
  if (existing) return existing;

  const { data: created, error: insertError } = await admin
    .from('wallets')
    .insert({
      user_id: userId,
      balance_minor: 0,
      currency,
      provider_account_ref: `WAL-${userId.slice(0, 8).toUpperCase()}`,
    })
    .select('*')
    .single();

  if (insertError) throw insertError;
  return created;
}

/**
 * GET /api/wallet
 * Ensures the signed-in user has a wallet row and returns their wallet + ledger transactions.
 */
export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const admin = createAdminClient();
    const walletRow = await ensureUserWallet(admin, user.id);

    const { data: txRows, error: txError } = await admin
      .from('wallet_transactions')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (txError) throw txError;

    return NextResponse.json({
      wallet: fromDatabase<Wallet>(walletRow),
      transactions: fromDatabaseArray<WalletTransaction>(txRows || []),
    });
  } catch (err) {
    console.error('GET /api/wallet failed:', err);
    return NextResponse.json(
      { error: 'Unable to load wallet from database.' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/wallet
 * Server-authorized wallet funding & booking debit under strict RLS.
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    if (!user.email_confirmed_at && !user.confirmed_at) {
      return NextResponse.json(
        { error: 'Verified email required to modify wallet balance.' },
        { status: 403 }
      );
    }

    const body = (await request.json()) as WalletActionBody;
    const action = body.action;
    const amountMinor = Math.round(Number(body.amountMinor));

    if (action !== 'fund' && action !== 'debit') {
      return NextResponse.json({ error: 'Invalid wallet action.' }, { status: 400 });
    }

    if (!Number.isFinite(amountMinor) || amountMinor <= 0 || amountMinor > 10_000_000_000) {
      return NextResponse.json({ error: 'Invalid wallet amount.' }, { status: 400 });
    }

    const admin = createAdminClient();
    const currency = (body.currency || 'NGN').slice(0, 10);
    if (action === 'fund') {
      const { data, error } = await admin.rpc('fund_wallet', {
        p_user_id: user.id,
        p_amount_minor: amountMinor,
        p_currency: currency,
        p_provider_reference: body.providerReference || `TX-${Date.now()}`,
        p_description:
          body.description || 'Wallet funding via fintech provider (Sandbox)',
      });

      if (error) throw error;
      const result = data as { wallet: Record<string, unknown>; transaction: Record<string, unknown> };

      return NextResponse.json({
        wallet: fromDatabase<Wallet>(result.wallet),
        transaction: fromDatabase<WalletTransaction>(result.transaction),
      });
    }

    if (!body.bookingId || !body.paymentId) {
      return NextResponse.json(
        { error: 'Booking and payment identifiers are required.' },
        { status: 400 }
      );
    }

    const { data, error } = await admin.rpc('complete_wallet_booking_payment', {
      p_user_id: user.id,
      p_booking_id: body.bookingId,
      p_payment_id: body.paymentId,
      p_amount_minor: amountMinor,
      p_currency: currency,
      p_provider_reference: body.providerReference || `TX-${Date.now()}`,
      p_description: body.description || 'Booking payment from wallet',
      p_company_name: body.companyName || null,
    });

    if (error) {
      const message = error.message || 'Unable to complete wallet payment.';
      const status =
        message.includes('Insufficient wallet balance') ? 400 :
        message.includes('no longer pending') ? 409 :
        message.includes('not eligible') || message.includes('mismatch') ? 409 :
        400;
      return NextResponse.json({ error: message }, { status });
    }

    const result = data as {
      duplicate: boolean;
      wallet: Record<string, unknown>;
      transaction: Record<string, unknown> | null;
      booking: Record<string, unknown>;
      payment: Record<string, unknown>;
      invoice: Record<string, unknown>;
    };

    return NextResponse.json({
      duplicate: result.duplicate,
      wallet: fromDatabase<Wallet>(result.wallet),
      transaction: result.transaction ? fromDatabase<WalletTransaction>(result.transaction) : null,
      booking: fromDatabase(result.booking),
      payment: fromDatabase(result.payment),
      invoice: fromDatabase(result.invoice),
    });
  } catch (err) {
    console.error('POST /api/wallet failed:', err);
    return NextResponse.json(
      { error: 'Unable to update wallet balance.' },
      { status: 500 }
    );
  }
}
