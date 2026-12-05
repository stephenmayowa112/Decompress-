/**
 * Supabase Admin Client
 * Uses service role key to bypass Row Level Security
 * ⚠️ ONLY use in server-side code (API routes, Server Actions)
 */

import { createClient } from '@supabase/supabase-js';

/**
 * Create admin client with service role key
 * Bypasses RLS - use with caution!
 */
export function createAdminClient() {
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
  }

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    throw new Error('NEXT_PUBLIC_SUPABASE_URL is not set');
  }

  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}
