# Quick Start: Enable Google Sign-In (5 Minutes)

## Your Firebase Project Details

- **Project ID**: `gen-lang-client-0828454544`
- **Auth Domain**: `gen-lang-client-0828454544.firebaseapp.com`
- **OAuth Client ID**: `400474333315-ukqaod4q14c765nvferspd0mt2fo9tcv.apps.googleusercontent.com`

---

## Step-by-Step Instructions

### 1. Open Firebase Console

🔗 **Direct Link**: https://console.firebase.google.com/project/gen-lang-client-0828454544/authentication/providers

Or navigate manually:
1. Go to https://console.firebase.google.com
2. Click on your project: **gen-lang-client-0828454544**
3. Click **Authentication** in left sidebar
4. Click **Sign-in method** tab

---

### 2. Enable Google Provider

1. In the providers list, find **Google**
2. Click on the **Google** row
3. Toggle **Enable** switch to ON
4. Set **Project support email** to: `decompresshub@gmail.com`
5. Click **Save**

✅ **Google Sign-In is now enabled!**

---

### 3. Add Localhost to Authorized Domains

1. Click on the **Settings** tab (gear icon) in Authentication
2. Scroll down to **Authorized domains**
3. Click **Add domain**
4. Enter: `localhost`
5. Click **Add**

✅ **You can now test Google Sign-In locally!**

---

### 4. Test It!

1. Run your dev server:
   ```bash
   npm run dev
   ```

2. Go to: http://localhost:3000/register

3. Click **"Continue with Google"**

4. Select your Google account

5. ✅ You're signed in!

---

## That's It!

Google authentication is now working. Your app already has all the code configured.

### What Happens Next?

- Users can sign up with Google on `/register`
- Users can sign in with Google on `/login`
- Google accounts are automatically verified (no email confirmation needed)
- Names and emails are pre-filled from Google profiles
- Guest bookings are linked when users sign up with matching email

---

## For Production Deployment

When you're ready to deploy:

1. Go back to Firebase Console → Authentication → Settings → Authorized domains
2. Add your production domains:
   - `decompresshub.com`
   - `www.decompresshub.com`

---

## Need Help?

See the full guide: `docs/GOOGLE_AUTH_SETUP.md`

Common errors and solutions are documented there.
