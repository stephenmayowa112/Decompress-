import { createClient } from '@/src/lib/supabase/server';
import { getSafeRedirectPath } from '@/src/lib/auth-helpers';
import { SUPER_ADMIN_EMAILS } from '@/src/lib/constants';
import { NextResponse } from 'next/server';

/**
 * Auth callback handler for OAuth (Google) sign-in
 * Exchanges the code for a session and redirects to the app
 * Admins are redirected to /admin, regular users to /account (or ?next param)
 */
export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const next = requestUrl.searchParams.get('next');

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return NextResponse.redirect(
      `${requestUrl.origin}/login?error=${encodeURIComponent('Supabase authentication is not configured yet.')}`
    );
  }

  if (code) {
    const supabase = await createClient();

    const { error, data } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return NextResponse.redirect(
        `${requestUrl.origin}/login?error=${encodeURIComponent(error.message)}`
      );
    }

    // Check if user is admin and redirect accordingly
    if (data?.user?.email) {
      const isAdmin = SUPER_ADMIN_EMAILS.has(data.user.email.trim().toLowerCase());
      
      if (isAdmin) {
        // Admin users go directly to admin dashboard
        return NextResponse.redirect(`${requestUrl.origin}/admin`);
      }
    }
  }

  // Regular users go to /account or their intended destination
  const redirectPath = getSafeRedirectPath(next, '/account');
  return NextResponse.redirect(`${requestUrl.origin}${redirectPath}`);
}
