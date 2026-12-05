import { createClient } from '@/src/lib/supabase/server';
import { getSafeRedirectPath } from '@/src/lib/auth-helpers';
import { NextResponse } from 'next/server';

/**
 * Auth callback handler for OAuth (Google) sign-in
 * Exchanges the code for a session and redirects to the app
 */
export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const next = getSafeRedirectPath(requestUrl.searchParams.get('next'), '/account');

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.redirect(
      `${requestUrl.origin}/login?error=${encodeURIComponent('Supabase authentication is not configured yet.')}`
    );
  }

  if (code) {
    const supabase = await createClient();

    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return NextResponse.redirect(
        `${requestUrl.origin}/login?error=${encodeURIComponent(error.message)}`
      );
    }
  }

  return NextResponse.redirect(`${requestUrl.origin}${next}`);
}
