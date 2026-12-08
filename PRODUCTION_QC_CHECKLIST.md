# Production QC Checklist - Decompress

## 🔐 Security & Authentication

### Supabase Auth
- [ ] **Admin accounts in database**: All 3 admins added to `admin_members` table
  - stephenmayowa112@gmail.com ✅
  - onwukavivian9@gmail.com ✅
  - decompresshub@gmail.com ✅
- [ ] **Email verification**: Test sign-up flow with new user
- [ ] **Google OAuth**: Test "Sign in with Google" button
- [ ] **Password reset**: Test forgot password flow
- [ ] **Session persistence**: Test refresh/reload maintains login

### Environment Variables (Vercel)
- [ ] **Supabase keys**: All 3 keys set in Vercel
  - NEXT_PUBLIC_SUPABASE_URL
  - NEXT_PUBLIC_SUPABASE_ANON_KEY
  - SUPABASE_SERVICE_ROLE_KEY
- [ ] **Paystack keys**: Both keys set (LIVE mode)
  - NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY (pk_live_...)
  - PAYSTACK_SECRET_KEY (sk_live_...)
- [ ] **Resend keys**: API key and from email set
  - RESEND_API_KEY
  - RESEND_FROM_EMAIL (notifications@decompresshub.com)
  - RESEND_FROM_NAME

---

## 📧 Email Notifications (Resend)

### Domain Verification
- [ ] **Domain verified**: decompresshub.com verified in Resend dashboard
- [ ] **DNS records**: SPF, DKIM records added to domain

### Email Templates (All 8)
Test by triggering each workflow:
- [ ] **booking-request-guest**: New booking submitted
- [ ] **booking-request-admin**: Admin notified of new booking
- [ ] **booking-approved**: Booking approved with payment link
- [ ] **booking-confirmed**: Payment completed
- [ ] **booking-unavailable**: Venue unavailable for date
- [ ] **booking-cancelled**: Booking cancelled
- [ ] **event-planning-received-guest**: Event request submitted
- [ ] **event-planning-received-admin**: Admin notified of event request

---

## 💳 Payment Integration (Paystack)

### Configuration
- [ ] **Live mode active**: Using pk_live_ and sk_live_ keys
- [ ] **Webhook URL**: Paystack webhook configured (if needed)
- [ ] **Test payment flow**: Complete test booking with real payment
- [ ] **Payment confirmation**: Invoice generated after payment
- [ ] **Wallet top-up**: Test wallet funding

---

## 👥 Admin Dashboard

### Access Control
- [ ] **Admin login**: All 3 admin emails can access /admin
- [ ] **Non-admin blocked**: Regular users redirected from /admin
- [ ] **RLS policies working**: Admins see all data, users see only their own

### Admin Features
- [ ] **Bookings tab**: View all bookings, filter by status
- [ ] **Finance tab**: View invoices and settlements
- [ ] **Events tab**: View event planning requests
- [ ] **CMS tab**: Manage FAQs, reviews, support enquiries
- [ ] **Settings tab**: Manage venues, categories, add-ons
- [ ] **Emails tab**: View email notification logs

---

## 👤 User Dashboard (/account)

### My Account Features
- [ ] **Profile view**: User sees their name and email
- [ ] **Bookings list**: User sees only their bookings
- [ ] **Booking details**: View individual booking with status
- [ ] **Wallet**: View balance and transaction history
- [ ] **Favourites**: Add/remove venue favourites
- [ ] **Settings**: Update profile information
- [ ] **Guest booking linking**: Guest bookings auto-link after sign-up

---

## 🏢 Venue Discovery

### Venue Pages
- [ ] **Homepage**: Hero section, featured venues display
- [ ] **Venues list** (/venues): All venues load, filters work
- [ ] **Venue detail page**: Individual venue page loads with all info
- [ ] **Categories**: Filter venues by category
- [ ] **Search**: Search venues by name
- [ ] **Experiences** (/experiences): Experience packages display

### Booking Flow
- [ ] **Plan an Event** (/plan-event): Form submits successfully
- [ ] **Quick booking**: Book from venue page
- [ ] **Guest checkout**: Complete booking without account
- [ ] **Calendar availability**: Date picker works
- [ ] **Service levels**: Select service tier (if applicable)
- [ ] **Add-ons**: Select event add-ons

---

## 🗄️ Database (Supabase)

### RLS Policies
- [ ] **Users table**: Users can only read/update their own record
- [ ] **Bookings**: Users see own bookings, admins see all
- [ ] **Payments**: Users see own payments, admins see all
- [ ] **Invoices**: Users see own invoices, admins see all
- [ ] **Admin-only tables**: Settlements, admin_members restricted
- [ ] **Public tables**: Venues, categories, FAQs readable by all

### Data Integrity
- [ ] **No orphaned records**: All foreign keys have valid references
- [ ] **Timestamps**: All records have created_at/updated_at
- [ ] **No NULL violations**: Required fields populated

---

## 🚀 Performance & Build

### Vercel Deployment
- [ ] **Build succeeds**: No build errors in Vercel logs
- [ ] **Domain connected**: Custom domain (decompresshub.com) working
- [ ] **HTTPS enabled**: Site loads with SSL certificate
- [ ] **Environment**: Production environment selected

### Performance
- [ ] **Page load speed**: Homepage loads < 3 seconds
- [ ] **Image optimization**: Images use Next.js Image component
- [ ] **API response times**: API routes respond < 1 second
- [ ] **Mobile responsive**: Test on mobile device
- [ ] **Console errors**: No errors in browser console

---

## 🐛 Error Handling

### Error Scenarios
- [ ] **Invalid booking**: Proper error message on form validation
- [ ] **Payment failure**: User notified, booking status correct
- [ ] **Network errors**: Graceful fallback messaging
- [ ] **404 pages**: Custom 404 page displays
- [ ] **Supabase errors**: All 400 errors fixed (guest bookings, invoices)

---

## 📱 Cross-Browser Testing

- [ ] **Chrome**: Desktop & mobile
- [ ] **Safari**: Desktop & iOS
- [ ] **Firefox**: Desktop
- [ ] **Edge**: Desktop

---

## 🔍 SEO & Meta Tags

- [ ] **Title tags**: All pages have descriptive titles
- [ ] **Meta descriptions**: Homepage and key pages
- [ ] **OG images**: Social sharing images set
- [ ] **Favicon**: Logo displays in browser tab
- [ ] **Sitemap**: robots.txt and sitemap.xml present

---

## 📊 Analytics & Monitoring (If Applicable)

- [ ] **Google Analytics**: Tracking ID configured
- [ ] **Error monitoring**: Sentry or similar (optional)
- [ ] **Uptime monitoring**: Status page (optional)

---

## ✅ Critical Path Tests

### End-to-End User Journey
1. [ ] New user visits homepage
2. [ ] Browse venues, view venue detail page
3. [ ] Submit booking request (as guest)
4. [ ] Receive confirmation email
5. [ ] Admin approves booking
6. [ ] User receives payment link email
7. [ ] Complete payment on Paystack
8. [ ] User receives booking confirmed email
9. [ ] Invoice generated and visible
10. [ ] User signs up and guest booking links to account

### Admin Journey
1. [ ] Admin signs in
2. [ ] Access /admin dashboard
3. [ ] View pending booking
4. [ ] Approve booking
5. [ ] View invoice in Finance tab
6. [ ] Check email logs
7. [ ] Manage venue settings

---

## 🔒 Final Security Checks

- [ ] **No secrets in repo**: All keys in .env.local only
- [ ] **Service role key secure**: Only used server-side
- [ ] **API rate limiting**: Consider if needed
- [ ] **CORS configured**: API routes have proper CORS
- [ ] **SQL injection**: All queries use parameterized queries (Supabase handles)

---

## Status: Ready for Production Testing

**Last Updated**: 2024-12-08

**Next Actions**:
1. Run through Critical Path Tests
2. Test with all 3 admin accounts
3. Submit test booking as regular user
4. Verify all email notifications arrive
5. Complete test payment on Paystack
6. Monitor Vercel logs for errors
