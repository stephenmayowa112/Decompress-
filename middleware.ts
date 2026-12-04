import { type NextRequest } from 'next/server';
import { updateSession } from '@/src/lib/supabase/middleware';

/**
 * Middleware to refresh Supabase auth sessions
 * Runs on every request to keep user sessions alive
 */
export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico, sitemap.xml, robots.txt (meta files)
     * - Public assets
     */
    '/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|assets).*)',
  ],
};
