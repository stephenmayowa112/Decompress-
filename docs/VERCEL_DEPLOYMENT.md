# Vercel Deployment Guide

## Environment Variables Setup

Your Vercel deployment is failing because the environment variables aren't configured. Here's how to fix it:

### 1. Go to Vercel Project Settings
1. Open https://vercel.com/dashboard
2. Select your Decompress project
3. Go to **Settings** → **Environment Variables**

### 2. Add These Required Variables

**CRITICAL - Must be set for the app to work:**

| Variable Name | Value | Environment |
|--------------|-------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://swgkmjfcrlxztvvzngwa.supabase.co` | Production, Preview, Development |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJhbGc...` (copy from `.env.production`) | Production, Preview, Development |
| `SUPABASE_SERVICE_ROLE_KEY` | `eyJhbGc...` (copy from `.env.production`) | Production, Preview, Development |
| `SUPABASE_DB_PASSWORD` | `q/kqHAAi-8tsCLB` | Production, Preview, Development |
| `GOOGLE_CLIENT_ID` | `654402040159-...googleusercontent.com` (copy from `.env.production`) | Production, Preview, Development |
| `GOOGLE_CLIENT_SECRET` | `GOCSPX-...` (copy from `.env.production`) | Production, Preview, Development |

**OPTIONAL - Platform settings:**

| Variable Name | Value | Environment |
|--------------|-------|-------------|
| `APP_URL` | `https://www.decompresshub.com` | Production |
| `APP_URL` | `https://your-preview-url.vercel.app` | Preview |
| `APP_URL` | `http://localhost:3000` | Development |
| `DEFAULT_CURRENCY` | `NGN` | All |
| `DEFAULT_TIMEZONE` | `Africa/Lagos` | All |
| `GUEST_PAYMENT_MODE` | `guest_checkout` | All |
| `WALLET_ENABLED` | `true` | All |
| `PAYMENT_PROVIDER` | `mock_sandbox` | All |
| `ALLOW_SANDBOX_SIGNING` | `false` | Production |
| `PAYMENT_WEBHOOK_SECRET` | (leave empty for now) | All |
| `EMAIL_PROVIDER_API_KEY` | (leave empty for now) | All |

### 3. Redeploy After Adding Variables

After adding all environment variables:
1. Click **Save** on each variable
2. Go to **Deployments** tab
3. Find the latest deployment
4. Click the **⋯** menu → **Redeploy**
5. OR push a new commit to trigger automatic deployment

### 4. Verify Deployment

Once redeployed, your site should load without the middleware error. You can verify:
- Site loads at https://www.decompresshub.com
- No "500 MIDDLEWARE_INVOCATION_FAILED" error
- Auth functionality works (after OAuth setup)

## Important Notes

⚠️ **NEVER commit `.env.production` to git** - it contains secrets  
⚠️ **Copy values from `.env.production`** when setting up Vercel environment variables  
⚠️ **Firebase is still handling data operations** - Phase 3 migration pending  
⚠️ **Google OAuth must be configured** separately in Google Cloud Console and Supabase dashboard

## Troubleshooting

### Still getting middleware errors?
- Check Vercel function logs: Dashboard → Deployments → Click deployment → Runtime Logs
- Ensure ALL required env vars are set (especially the `NEXT_PUBLIC_*` ones)
- Redeploy after adding variables (they don't apply to existing deployments)

### Auth not working?
- Complete Google OAuth setup (see `docs/GOOGLE_OAUTH_SETUP.md`)
- Verify callback URLs are added to both Google Console and Supabase
- Check Supabase Auth logs in dashboard

### Want to test with preview URLs?
- Vercel generates preview URLs for each branch/PR
- Add your preview URL pattern to Google OAuth authorized redirect URIs:
  - `https://*-yourusername.vercel.app/auth/callback`
- Or set up a separate Google OAuth client for staging
