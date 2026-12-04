/**
 * Supabase Auth Helper Functions
 * Wraps Supabase auth operations with app-specific logic
 */

import { createClient } from './client';
import type { User } from '@supabase/supabase-js';
import type { AccountType } from '@/src/types/domain';

export interface RegisterEmailPayload {
  name: string;
  email: string;
  password: string;
  phone?: string;
  accountType: AccountType;
  companyName?: string;
}

/**
 * Register a new user with email/password
 */
export async function registerWithEmail(payload: RegisterEmailPayload) {
  const supabase = createClient();
  
  const { data, error } = await supabase.auth.signUp({
    email: payload.email.trim().toLowerCase(),
    password: payload.password,
    options: {
      data: {
        name: payload.name.trim().slice(0, 120),
        phone: payload.phone?.trim().slice(0, 40) || '',
        account_type: payload.accountType,
        company_name: payload.accountType === 'corporate' ? payload.companyName?.trim().slice(0, 160) : '',
      },
    },
  });

  if (error) throw error;
  return data;
}

/**
 * Sign in with email/password
 */
export async function signInWithEmail(email: string, password: string) {
  const supabase = createClient();
  
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error) throw error;
  return data;
}

/**
 * Sign in with Google OAuth
 */
export async function signInWithGoogle(preferredAccountType?: AccountType, preferredCompanyName?: string) {
  const supabase = createClient();
  
  const redirectTo = `${window.location.origin}/auth/callback`;
  
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: {
        access_type: 'offline',
        prompt: 'select_account',
      },
      // Store preferred account type in session for callback
      ...(preferredAccountType && {
        data: {
          preferred_account_type: preferredAccountType,
          preferred_company_name: preferredCompanyName || '',
        },
      }),
    },
  });

  if (error) throw error;
  return data;
}

/**
 * Sign out current user
 */
export async function signOut() {
  const supabase = createClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

/**
 * Send password reset email
 */
export async function sendPasswordReset(email: string) {
  const supabase = createClient();
  
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: `${window.location.origin}/auth/reset-password`,
  });

  if (error) throw error;
}

/**
 * Update user password (requires current session)
 */
export async function updatePassword(newPassword: string) {
  const supabase = createClient();
  
  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) throw error;
}

/**
 * Resend verification email
 */
export async function resendVerificationEmail() {
  const supabase = createClient();
  
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) throw new Error('No user email found');

  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: user.email,
  });

  if (error) throw error;
}

/**
 * Get current session
 */
export async function getSession() {
  const supabase = createClient();
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  return session;
}

/**
 * Get current user
 */
export async function getUser(): Promise<User | null> {
  const supabase = createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error) throw error;
  return user;
}

/**
 * Refresh session
 */
export async function refreshSession() {
  const supabase = createClient();
  const { data: { session }, error } = await supabase.auth.refreshSession();
  if (error) throw error;
  return session;
}

/**
 * Map Supabase auth errors to user-friendly messages
 */
export function mapSupabaseAuthError(error: any): string {
  const message = error?.message?.toLowerCase() || '';
  
  if (message.includes('invalid login credentials')) {
    return 'Email address or password did not match our records. Please try again or reset your password.';
  }
  
  if (message.includes('email already registered') || message.includes('user already registered')) {
    return 'An account with this email address already exists. Please sign in instead or use Continue with Google.';
  }
  
  if (message.includes('password should be at least')) {
    return 'Please choose a stronger password (at least 8 characters with letters and numbers).';
  }
  
  if (message.includes('email not confirmed')) {
    return 'Please verify your email address. Check your inbox for the verification link.';
  }
  
  if (message.includes('invalid email')) {
    return 'Please enter a valid email address.';
  }
  
  if (message.includes('too many requests')) {
    return 'Too many attempts. Please wait a few moments before trying again.';
  }
  
  if (message.includes('network request failed')) {
    return 'Network connection issue. Please check your internet and try again.';
  }
  
  // Return original message if no mapping found
  return error?.message || 'Something went wrong. Please try again.';
}
