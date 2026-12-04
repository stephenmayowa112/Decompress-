import { createClient } from '@/src/lib/supabase/server';
import { NextResponse } from 'next/server';

/**
 * Auth callback handler for OAuth (Google) sign-in
 * Exchanges the code for a session and redirects to the app
 */
export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const next = requestUrl.searchParams.get('next') || '/account';

  if (code) {
    const supabase = await createClient();
    
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    
    if (error) {
      // Redirect to login with error
      return NextResponse.redirect(
        `${requestUrl.origin}/login?error=${encodeURIComponent(error.message)}`
      );
    }
  }

  // Redirect to the app (or the 'next' parameter if provided)
  return NextResponse.redirect(`${requestUrl.origin}${next}`);
}
