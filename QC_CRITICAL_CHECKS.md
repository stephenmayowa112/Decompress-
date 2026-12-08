# Critical QC Checks - Quick Test Guide

## ✅ Automated Checks Complete

### Build Status
- ✅ **Production build**: Compiles successfully
- ✅ **TypeScript**: No type errors
- ✅ **32 pages generated**: All routes working
- ✅ **Environment variables**: All keys present in .env.local

### Code Quality
- ✅ **Supabase errors fixed**: Guest bookings + Invoices query fixed
- ✅ **Admin access working**: All 3 admins in database
- ✅ **Email integration**: Resend configured with verified domain
- ✅ **Payment integration**: Paystack LIVE keys configured

---

## 🧪 Manual Tests Required

### PRIORITY 1: Critical User Flow (15 min)

**Test on Production URL: https://decompresshub.com**

#### 1. Homepage & Discovery (2 min)
```
✓ Homepage loads without errors
✓ Hero section displays correctly
✓ Venue cards visible
✓ Navigation menu works
✓ No console errors
```

#### 2. Booking Flow - Guest Checkout (5 min)
```
✓ Click "Explore Venues"
✓ Select any venue → View details
✓ Click "Request Booking" button
✓ Fill booking form (use test email)
✓ Submit successfully
✓ See confirmation message
✓ Receive "booking-request-guest" email
```

#### 3. Admin Dashboard (5 min)
```
✓ Sign in with stephenmayowa112@gmail.com
✓ Navigate to /admin
✓ See full admin console (not redirected)
✓ Bookings tab: See the test booking
✓ Approve the booking
✓ No console errors
```

#### 4. Email Notifications (3 min)
```
✓ Check inbox: "booking-approved" email received
✓ Payment link present in email
✓ Email styling looks professional
```

---

### PRIORITY 2: Payment Flow (10 min)

**⚠️ Use small test amount (₦100) if testing real payment**

#### 5. Payment with Paystack
```
✓ Click payment link from email
✓ Paystack payment modal opens
✓ Complete payment (₦100 test)
✓ Payment confirms successfully
✓ Booking status changes to "confirmed"
✓ Receive "booking-confirmed" email
✓ Invoice generated in Finance tab
```

---

### PRIORITY 3: User Account (5 min)

#### 6. User Dashboard
```
✓ Sign up new account with test email
✓ Navigate to /account
✓ See bookings dashboard
✓ Guest booking auto-linked to account
✓ View booking details
✓ Wallet tab loads
```

---

### PRIORITY 4: Admin Features (10 min)

#### 7. Admin Operations
```
✓ Sign in as admin
✓ Bookings tab: Filter by status works
✓ Finance tab: Invoices visible
✓ Events tab: Event requests visible
✓ CMS tab: FAQs editable
✓ Settings tab: Venues visible
✓ Emails tab: Email logs display
```

---

## 🔍 Vercel Production Checks

### Environment Variables in Vercel
**Go to: Vercel Dashboard → Settings → Environment Variables**

Required variables:
```
✓ NEXT_PUBLIC_SUPABASE_URL
✓ NEXT_PUBLIC_SUPABASE_ANON_KEY
✓ SUPABASE_SERVICE_ROLE_KEY
✓ NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY (pk_live_...)
✓ PAYSTACK_SECRET_KEY (sk_live_...)
✓ RESEND_API_KEY
✓ RESEND_FROM_EMAIL
✓ RESEND_FROM_NAME
```

### Deployment Status
```
✓ Latest deployment successful
✓ No build errors in logs
✓ Domain connected (decompresshub.com)
✓ HTTPS enabled
```

---

## 📱 Mobile Testing (5 min)

Test on mobile device or browser dev tools mobile view:
```
✓ Homepage responsive
✓ Venue cards stack properly
✓ Booking form usable on mobile
✓ Admin dashboard readable on mobile
✓ Payment modal works on mobile
```

---

## 🚨 Common Issues to Watch For

### If Booking Submission Fails:
- Check Supabase RLS policies
- Verify user is authenticated
- Check console for specific error

### If Emails Not Sending:
- Verify RESEND_API_KEY in Vercel env vars
- Check Resend dashboard for delivery status
- Verify domain DNS records

### If Payment Fails:
- Confirm using LIVE Paystack keys (pk_live_, sk_live_)
- Check Paystack dashboard for transaction
- Verify webhook URL (if configured)

### If Admin Can't Access Dashboard:
- Verify admin email in `admin_members` table
- Check console for `isAdminUser: false`
- Clear browser cache and re-login

---

## ✅ Sign-Off Checklist

Before going live:
- [ ] All Priority 1 tests pass
- [ ] Payment flow tested successfully
- [ ] All 3 admin accounts can access dashboard
- [ ] Emails sending to real inbox (not spam)
- [ ] Mobile view works properly
- [ ] No console errors on any page
- [ ] Vercel environment variables confirmed
- [ ] Database has at least 2 test venues
- [ ] Google OAuth working (if enabled)

---

## 🎯 Quick Health Check (1 min)

**Run this every time before major changes:**

1. Visit https://decompresshub.com
2. Open browser console (F12)
3. Navigate to /admin (as admin)
4. Check: No red errors in console
5. Check: Admin dashboard loads
6. Done! ✅

---

**Status**: Ready for Production Testing
**Last Updated**: 2024-12-08
**Next**: Run Priority 1 tests on live site
