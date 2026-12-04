# Google OAuth Setup for Decompress

## 🔐 Your Credentials

**Client ID**: `[Stored in .env.local - see file]`  
**Client Secret**: `[Stored in .env.local - see file]`

**Supabase Project**: `swgkmjfcrlxztvvzngwa.supabase.co`

**To get your credentials**: Check `.env.local` file (not committed to git for security)

---

## 📋 Configuration Checklist

### 1. Google Cloud Console Configuration

**URL**: https://console.cloud.google.com/apis/credentials

#### Authorized JavaScript origins
Add these 3 URLs:
```
http://localhost:3000
https://www.decompresshub.com
https://decompresshub.com
```

#### Authorized redirect URIs
Add these 4 URLs:
```
https://swgkmjfcrlxztvvzngwa.supabase.co/auth/v1/callback
http://localhost:3000/auth/callback
https://www.decompresshub.com/auth/callback
https://decompresshub.com/auth/callback
```

**Important**: The Supabase callback URL is the PRIMARY redirect - this is where Google sends the auth code first!

---

### 2. Supabase Dashboard Configuration

**URL**: https://supabase.com/dashboard/project/swgkmjfcrlxztvvzngwa/auth/providers

1. Click on **Google** provider
2. Toggle **Enable** to ON
3. Enter **Client ID** from your `.env.local` file
4. Enter **Client Secret** from your `.env.local` file
5. Click **Save**

---

### 3. Supabase URL Configuration

**URL**: https://supabase.com/dashboard/project/swgkmjfcrlxztvvzngwa/auth/url-configuration

#### Site URL
- **Development**: `http://localhost:3000`
- **Production**: `https://www.decompresshub.com`

#### Redirect URLs
Add all these:
```
http://localhost:3000/**
https://www.decompresshub.com/**
https://decompresshub.com/**
```

---

## 🔄 OAuth Flow

```
1. User clicks "Continue with Google" on /register or /login
   ↓
2. Browser opens Google auth popup from www.decompresshub.com
   ↓
3. User selects Google account and grants permissions
   ↓
4. Google redirects to: swgkmjfcrlxztvvzngwa.supabase.co/auth/v1/callback?code=...
   ↓
5. Supabase exchanges the code for a session token
   ↓
6. Supabase redirects to: www.decompresshub.com/auth/callback?code=...
   ↓
7. Your app (route handler) extracts the session
   ↓
8. User is redirected to /account (signed in!)
```

---

## ✅ Environment Variables

Already configured in `.env.local` (not committed to git):

```bash
GOOGLE_CLIENT_ID="YOUR_CLIENT_ID.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="YOUR_CLIENT_SECRET"
```

**Security Note**: Never commit `.env.local` to git. The credentials are stored locally only.

---

## 🧪 Testing

### Local Testing (after auth migration completes)

1. Start dev server: `npm run dev`
2. Go to: http://localhost:3000/register
3. Click "Continue with Google"
4. Should open Google popup
5. Select account
6. Should redirect to /account (signed in)

### Production Testing

1. Deploy to www.decompresshub.com
2. Go to: https://www.decompresshub.com/register
3. Click "Continue with Google"
4. Same flow as local

---

## 🚨 Common Issues

### "redirect_uri_mismatch"
**Cause**: The redirect URI doesn't match exactly in Google Cloud Console  
**Fix**: Double-check all 4 redirect URIs are added EXACTLY as shown above

### "unauthorized_client"
**Cause**: Client ID or Secret is wrong in Supabase  
**Fix**: Re-enter credentials in Supabase dashboard

### "access_denied"
**Cause**: User denied permissions OR OAuth consent screen not configured  
**Fix**: Check OAuth consent screen in Google Cloud Console

### Popup blocked
**Cause**: Browser blocked the popup  
**Fix**: User needs to allow popups for your domain

### "Invalid grant"
**Cause**: Code expired (user took too long)  
**Fix**: User should try again

---

## 📝 OAuth Consent Screen

Make sure your OAuth consent screen is configured:

**URL**: https://console.cloud.google.com/apis/credentials/consent

**Required fields**:
- App name: **Decompress**
- User support email: **decompresshub@gmail.com**
- Developer contact: **decompresshub@gmail.com**
- Application home page: **https://www.decompresshub.com**
- Application privacy policy: **https://www.decompresshub.com/privacy** (TODO)
- Application terms of service: **https://www.decompresshub.com/terms** (TODO)

**Scopes needed**:
- `.../auth/userinfo.email`
- `.../auth/userinfo.profile`

---

## ✅ Ready Checklist

Before going live:

- [ ] All 3 JavaScript origins added in Google Cloud Console
- [ ] All 4 redirect URIs added in Google Cloud Console
- [ ] Google provider enabled in Supabase with correct credentials
- [ ] Site URL configured in Supabase
- [ ] All redirect URLs added in Supabase
- [ ] OAuth consent screen configured
- [ ] Tested on localhost
- [ ] Tested on production

---

**Status**: Configuration ready! Once the auth migration workflow completes, Google OAuth will work immediately! 🎉
