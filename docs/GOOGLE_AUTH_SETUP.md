# Google Authentication Setup Guide for Decompress

Your Decompress application already has Google authentication fully integrated in the code. You just need to enable it in Firebase Console and configure the authorized domains.

## Current Status

✅ **Code Integration Complete**
- Google Auth Provider configured in `src/lib/firebase.ts`
- Sign-in with Google buttons in Login and Register pages
- Error handling for Google auth
- OAuth Client ID already configured: `400474333315-ukqaod4q14c765nvferspd0mt2fo9tcv.apps.googleusercontent.com`

🔧 **Firebase Console Configuration Needed**

---

## Step 1: Enable Google Sign-In Provider

1. **Open Firebase Console**
   - Go to: https://console.firebase.google.com
   - Select your project: `gen-lang-client-0828454544`

2. **Navigate to Authentication**
   - In the left sidebar, click **Authentication**
   - Click on the **Sign-in method** tab

3. **Enable Google Provider**
   - Find **Google** in the list of providers
   - Click on **Google**
   - Toggle the **Enable** switch to ON
   - **Project support email**: Enter `decompresshub@gmail.com` (or your preferred support email)
   - Click **Save**

4. **Verify Email/Password is Also Enabled**
   - While you're here, make sure **Email/Password** is also enabled
   - If not, click on it and enable it

---

## Step 2: Add Authorized Domains

For Google Sign-In to work, you need to authorize the domains where your app will run.

1. **Still in Firebase Console → Authentication**
   - Click on the **Settings** tab (gear icon)
   - Scroll to **Authorized domains**

2. **Add Your Domains**
   
   For **Development**:
   ```
   localhost
   ```
   
   For **Production** (add when deploying):
   ```
   decompresshub.com
   www.decompresshub.com
   ```
   
   - Click **Add domain** for each one
   - Firebase already includes `gen-lang-client-0828454544.firebaseapp.com` by default

3. **Click Save**

---

## Step 3: Test Google Sign-In

1. **Start your development server**
   ```bash
   npm run dev
   ```

2. **Navigate to Sign-In page**
   - Open: http://localhost:3000/login
   - Or: http://localhost:3000/register

3. **Click "Continue with Google"**
   - You should see a Google account picker
   - Select your Google account
   - Grant permissions
   - You'll be redirected to your account dashboard

---

## Common Issues & Solutions

### Issue: "auth/operation-not-allowed"
**Solution:** Google provider is not enabled in Firebase Console. Follow Step 1 above.

### Issue: "auth/unauthorized-domain"
**Solution:** The domain you're running on (localhost or your production domain) needs to be added to Authorized domains. Follow Step 2 above.

### Issue: "auth/popup-blocked"
**Solution:** Your browser blocked the popup. Allow popups for this site:
- Chrome: Click the popup blocked icon in address bar
- Firefox: Click the shield icon and allow popups
- Edge: Similar to Chrome

### Issue: "auth/account-exists-with-different-credential"
**Solution:** An account with this email already exists using email/password. Sign in with email/password first, then link Google from Account Settings.

### Issue: Google sign-in popup closes immediately
**Solution:** Check browser console for errors. Usually means:
- OAuth client ID is misconfigured
- Domain not authorized
- Firebase configuration is incorrect

---

## How It Works

### For New Users (Registration)
1. User clicks "Continue with Google" on `/register`
2. Google popup opens for account selection
3. User grants permissions
4. Firebase creates account with Google credential
5. App creates user profile in Firestore with:
   - Name from Google profile
   - Email from Google account
   - `googleLinked: true`
   - `emailVerified: true` (Google emails are pre-verified)
   - Selected account type (personal/corporate)

### For Existing Users (Login)
1. User clicks "Continue with Google" on `/login`
2. If email matches existing account, sign in succeeds
3. User is redirected to their dashboard

### Account Linking
- Users can link Google to existing email/password accounts from Account Settings
- Once linked, they can use either method to sign in

---

## Security Features

✅ **Automatic email verification** - Google accounts are pre-verified
✅ **Guest booking linking** - When a user signs up with Google using an email that made guest bookings, those bookings are automatically linked
✅ **Provider conflict handling** - Clear error messages if email exists with different provider
✅ **Profile pre-fill** - Name and email auto-populated from Google profile

---

## Production Deployment Checklist

Before deploying to production:

- [ ] Add production domains to Firebase Authorized domains:
  - `decompresshub.com`
  - `www.decompresshub.com`
  - Any other subdomains (e.g., `staging.decompresshub.com`)

- [ ] Update `APP_URL` in `.env.local`:
  ```
  APP_URL="https://www.decompresshub.com"
  ```

- [ ] Verify OAuth consent screen is configured:
  - Go to: https://console.cloud.google.com/apis/credentials/consent
  - Set app name: "Decompress"
  - Add support email: `decompresshub@gmail.com`
  - Add logo if available
  - Add privacy policy and terms of service URLs

- [ ] Test Google Sign-In on production domain before launch

---

## Support & Troubleshooting

If you encounter issues:

1. **Check Firebase Console Logs**
   - Firebase Console → Authentication → Users
   - Check if accounts are being created

2. **Check Browser Console**
   - Open DevTools (F12)
   - Look for Firebase/Auth errors
   - Error messages are translated to user-friendly text by `mapAuthErrorMessage()`

3. **Verify OAuth Configuration**
   - Firebase Console → Authentication → Sign-in method → Google
   - Check that Web SDK configuration is correct
   - OAuth client ID should match `firebase-applet-config.json`

4. **Test in Incognito Mode**
   - Rules out browser extension conflicts
   - Clears cached authentication state

---

## Code References

### Firebase Configuration
- **Config file**: `firebase-applet-config.json`
- **Firebase setup**: `src/lib/firebase.ts`
- **Auth provider**: `googleAuthProvider` with scopes for profile and email

### UI Components
- **Login page**: `src/components/auth/LoginClient.tsx`
- **Register page**: `src/components/auth/RegisterClient.tsx`
- **Context**: `src/context/DecompressContext.tsx` (handles `signInWithGoogle()`)

### Error Handling
- **Helper**: `src/lib/auth-helpers.ts`
- **Function**: `mapAuthErrorMessage()` translates Firebase errors to user-friendly messages

---

## Next Steps

1. Enable Google Sign-In in Firebase Console (5 minutes)
2. Add localhost to Authorized domains
3. Test the sign-in flow
4. Create a test account using Google
5. Verify profile is created correctly in Firestore

That's it! Your Google authentication is ready to use. 🎉
