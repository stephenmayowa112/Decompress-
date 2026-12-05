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
    const currentRow = await ensureUserWallet(admin, user.id, currency);
    const currentBalance = Number(currentRow.balance_minor || 0);

    if (action === 'debit' && currentBalance < amountMinor) {
      return NextResponse.json(
        { error: 'Insufficient wallet balance.' },
        { status: 400 }
      );
    }

    const nextBalance =
      action === 'fund' ? currentBalance + amountMinor : currentBalance - amountMinor;

    const { data: updatedWallet, error: updateError } = await admin
      .from('wallets')
      .update({
        balance_minor: nextBalance,
        updated_at: new Date().toISOString(),
      })
      .eq('id', currentRow.id)
      .eq('balance_minor', currentBalance)
      .select('*')
      .maybeSingle();

    if (updateError) throw updateError;
    if (!updatedWallet) {
      return NextResponse.json(
        { error: 'Wallet balance changed concurrently. Please retry.' },
        { status: 409 }
      );
    }

    const txInsert = {
      wallet_id: updatedWallet.id,
      user_id: user.id,
      type: action === 'fund' ? 'funding' : 'booking_payment',
      amount_minor: amountMinor,
      currency: updatedWallet.currency || currency,
      status: 'succeeded',
      provider_reference: (body.providerReference || `TX-${Date.now()}`).slice(0, 120),
      booking_reference: body.bookingReference ? body.bookingReference.slice(0, 20) : null,
      description: (
        body.description ||
        (action === 'fund'
          ? 'Wallet funding via fintech provider (Sandbox)'
          : 'Booking payment from wallet')
      ).slice(0, 300),
    };

    const { data: createdTx, error: txError } = await admin
      .from('wallet_transactions')
      .insert(txInsert)
      .select('*')
      .single();

    if (txError) throw txError;

    return NextResponse.json({
      wallet: fromDatabase<Wallet>(updatedWallet),
      transaction: fromDatabase<WalletTransaction>(createdTx),
    });
  } catch (err) {
    console.error('POST /api/wallet failed:', err);
    return NextResponse.json(
      { error: 'Unable to update wallet balance.' },
      { status: 500 }
    );
  }
}
