# Phase 2: Authentication Migration - Detailed Plan

## Overview
Replace Firebase Authentication with Supabase Auth throughout the application.

## ✅ Completed So Far

1. **Supabase Auth Helpers** (`src/lib/supabase/auth.ts`)
   - registerWithEmail()
   - signInWithEmail()
   - signInWithGoogle()
   - signOut()
   - sendPasswordReset()
   - updatePassword()
   - Error mapping

2. **OAuth Callback Handler** (`app/auth/callback/route.ts`)
   - Handles Google OAuth redirects
   - Exchanges code for session

3. **Middleware** (`middleware.ts`)
   - Refreshes auth sessions on every request
   - Keeps users logged in

## 🎯 Next Steps

### Step 1: Update Auth Context (Priority: HIGH)
**File**: `src/context/DecompressContext.tsx`

**Changes Needed**:
- Replace Firebase imports with Supabase
- Update `registerWithEmail` to use Supabase
- Update `signInWithEmail` to use Supabase  
- Update `signInWithGoogle` to use Supabase
- Update `signOutUser` to use Supabase
- Update auth state listener (`onAuthStateChanged` → Supabase listener)
- Update user profile creation flow

**Strategy**: Create new Supabase-based implementations alongside Firebase, test, then remove Firebase.

### Step 2: Update User Profile Storage
**Current**: Firestore collections (`users`, `users/{uid}/private`)
**New**: Supabase tables (`users`, `users_private`)

**Changes**:
- User registration creates entries in both tables
- Profile updates modify Supabase tables
- Link guest bookings when email verified

### Step 3: Update Login/Register Components
**Files**:
- `src/components/auth/LoginClient.tsx`
- `src/components/auth/RegisterClient.tsx`

**Changes**:
- Import from Supabase auth helpers
- Update error handling for Supabase errors
- Test Google OAuth flow
- Test email/password flow

### Step 4: Update Account Components
**Files**:
- `src/components/account/AccountShell.tsx`
- `src/components/account/SettingsTab.tsx`

**Changes**:
- Update profile loading from Supabase
- Update password change to Supabase
- Update email verification flow

### Step 5: Testing
- [ ] Email/password registration
- [ ] Email/password login
- [ ] Google OAuth registration
- [ ] Google OAuth login
- [ ] Password reset
- [ ] Email verification
- [ ] Sign out
- [ ] Session persistence

## 🚧 Challenges & Solutions

### Challenge 1: User ID Format
**Firebase**: String UIDs (e.g., "abc123def")
**Supabase**: UUID format (e.g., "550e8400-e29b-41d4-a716-446655440000")

**Solution**: Supabase auth.users table uses UUIDs. Our schema references auth.users(id) with UUID type. No conversion needed!

### Challenge 2: Email Verification
**Firebase**: Manual sendEmailVerification()
**Supabase**: Automatic on signup, configurable in dashboard

**Solution**: Configure Supabase to send verification emails automatically.

### Challenge 3: Custom Claims (Admin)
**Firebase**: Custom claims via Admin SDK
**Supabase**: Use `admin_members` table + RLS policies

**Solution**: Already implemented in RLS policies with `is_admin()` function.

### Challenge 4: Guest Booking Linking
**Firebase**: Query bookings by email, attach to UID
**Supabase**: Same approach using SQL queries

**Solution**: Query `bookings` table where `guest_email` matches and `user_id` is null, then update.

## 📋 Migration Checklist

### Core Auth Functions
- [ ] Replace Firebase auth imports
- [ ] Update registerWithEmail implementation
- [ ] Update signInWithEmail implementation
- [ ] Update signInWithGoogle implementation  
- [ ] Update signOutUser implementation
- [ ] Update auth state listener
- [ ] Update password reset
- [ ] Update email verification

### User Profile Management
- [ ] Create user profile in `users` table on registration
- [ ] Create private data in `users_private` table
- [ ] Update profile queries to use Supabase
- [ ] Update profile updates to use Supabase
- [ ] Link guest bookings on email verification

### Components
- [ ] Update LoginClient component
- [ ] Update RegisterClient component
- [ ] Update AccountShell component
- [ ] Update SettingsTab component
- [ ] Update any auth guards/checks

### Testing
- [ ] Test registration flow end-to-end
- [ ] Test login flow end-to-end
- [ ] Test Google OAuth end-to-end
- [ ] Test password reset
- [ ] Test email verification
- [ ] Test profile updates
- [ ] Test sign out
- [ ] Test session persistence across page reloads

## 🎯 Current Priority

**RIGHT NOW**: Update the core auth functions in DecompressContext.tsx

This is the most critical file. Once updated, the rest will follow naturally.

## Estimated Time Remaining

- **Core Context Update**: 2-3 hours
- **Component Updates**: 1-2 hours  
- **Testing & Fixes**: 1-2 hours
- **Total**: 4-7 hours

Let's proceed step by step!
