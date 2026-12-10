# Decompress Technical Handover Document

**Project:** Decompress Venue Booking Platform  
**Website:** https://www.decompresshub.com  
**Version:** 1.0.0  
**Last Updated:** December 9, 2024  
**Prepared By:** Development Team

---

## Table of Contents

1. [Complete Source Code](#1-complete-source-code)
2. [GitHub Repository Access](#2-github-repository-access)
3. [Hosting Account Access](#3-hosting-account-access)
4. [Domain Account Access](#4-domain-account-access)
5. [Database Access](#5-database-access)
6. [Super Admin Credentials](#6-super-admin-credentials)
7. [API and Integration Details](#7-api-and-integration-details)
8. [Environment Variables](#8-environment-variables)
9. [Technical Documentation](#9-technical-documentation)
10. [Deployment Instructions](#10-deployment-instructions)
11. [Database and Code Backups](#11-database-and-code-backups)
12. [Design Assets](#12-design-assets)
13. [Software Licenses Information](#13-software-licenses-information)
14. [Maintenance Documentation](#14-maintenance-documentation)
15. [Known Bugs and Limitations](#15-known-bugs-and-limitations)

---

## 1. Complete Source Code

### Technology Stack
- **Framework:** Next.js 15.5.29 (App Router)
- **Language:** TypeScript 5.9.3
- **Styling:** Tailwind CSS v4.1.11
- **UI Components:** Lucide React Icons, Motion animations
- **Backend:** Supabase (PostgreSQL database, Authentication, Storage)
- **Email:** Resend API
- **Payments:** Paystack (Live mode)

### Project Structure
```
Decompress-/
├── app/                      # Next.js App Router pages
│   ├── account/             # User account dashboard
│   ├── admin/               # Admin dashboard
│   ├── auth/                # OAuth callback handlers
│   ├── book/                # Booking flow
│   ├── pay/                 # Payment checkout pages
│   ├── review/              # Review submission
│   ├── venues/              # Venue listing and details
│   ├── faq/                 # FAQ help center
│   └── contact/             # Contact/support form
├── src/
│   ├── components/          # React components
│   │   ├── admin/          # Admin-specific components
│   │   ├── auth/           # Authentication forms
│   │   ├── booking/        # Booking forms and displays
│   │   ├── ui/             # Reusable UI components
│   │   └── venue/          # Venue cards and details
│   ├── context/            # React Context (DecompressContext)
│   ├── lib/                # Utility functions
│   │   ├── supabase/       # Database queries and transforms
│   │   ├── payments/       # Payment provider integrations
│   │   └── email/          # Email templates
│   └── types/              # TypeScript type definitions
├── supabase/
│   └── migrations/         # Database migration SQL files
├── public/                 # Static assets (images, logos)
└── tests/                  # Automated tests

```

### Key Files
- **Main Entry:** `app/layout.tsx`, `app/page.tsx`
- **Global State:** `src/context/DecompressContext.tsx`
- **Database Layer:** `src/lib/supabase/data.ts`, `src/lib/supabase/transforms.ts`
- **Authentication:** `src/lib/supabase/auth.ts`
- **Payment Logic:** `src/lib/payments/`
- **Email Templates:** `src/lib/email/templates.tsx`

---

## 2. GitHub Repository Access

**Repository URL:** https://github.com/stephenmayowa112/Decompress-

### Access Requirements
- Request collaborator access from repository owner: `stephenmayowa112`
- Required permissions: **Write** or **Admin** access
- Main branch: `main` (protected)

### Git Workflow
```bash
# Clone repository
git clone https://github.com/stephenmayowa112/Decompress-.git
cd Decompress-

# Install dependencies
npm install

# Create feature branch
git checkout -b feature/your-feature-name

# Commit changes
git add .
git commit -m "feat: your descriptive message"

# Push to GitHub
git push origin feature/your-feature-name

# Create Pull Request on GitHub
```

### Branch Protection Rules
- Main branch requires pull request review
- All tests must pass before merge
- Direct commits to main are restricted

---

## 3. Hosting Account Access

**Platform:** Vercel  
**Project Name:** Decompress  
**Production URL:** https://www.decompresshub.com

### Vercel Account Details
- **Account Email:** [TO BE PROVIDED BY CLIENT]
- **Team/Organization:** [TO BE PROVIDED]
- **Project Dashboard:** https://vercel.com/[team-name]/decompress

### Deployment Configuration
- **Framework Preset:** Next.js
- **Build Command:** `npm run build`
- **Output Directory:** `.next`
- **Install Command:** `npm install`
- **Node Version:** 20.x

### Auto-Deployment
- **Production:** Automatically deploys from `main` branch
- **Preview:** Automatically creates preview URLs for all pull requests
- **Domains:** 
  - Primary: `www.decompresshub.com`
  - Vercel subdomain: `decompress-[hash].vercel.app`

---

## 4. Domain Account Access

**Domain:** decompresshub.com  
**Registrar:** [TO BE PROVIDED BY CLIENT]

### DNS Configuration (Vercel)
Point your domain to Vercel by configuring these DNS records:

**A Record:**
```
Type: A
Name: @ (or root)
Value: 76.76.21.21
TTL: Auto
```

**CNAME Record:**
```
Type: CNAME
Name: www
Value: cname.vercel-dns.com
TTL: Auto
```

### Domain Management Access
- **Registrar Login:** [TO BE PROVIDED]
- **Account Email:** [TO BE PROVIDED]
- **Renewal Date:** [TO BE PROVIDED]
- **Auto-Renewal:** [ENABLED/DISABLED]

**Important:** Ensure domain auto-renewal is enabled to prevent expiration.

---

## 5. Database Access

**Provider:** Supabase  
**Database Type:** PostgreSQL 15  
**Project Name:** Decompress Production

### Supabase Account Details
- **Account Email:** [TO BE PROVIDED BY CLIENT]
- **Project URL:** https://swgkmjfcrlxztvvzngwa.supabase.co
- **Dashboard:** https://supabase.com/dashboard/project/swgkmjfcrlxztvvzngwa

### Database Credentials
```
Host: db.swgkmjfcrlxztvvzngwa.supabase.co
Port: 5432
Database: postgres
User: postgres
Password: [REDACTED - See Supabase Dashboard → Settings → Database]
```

### Connection String
```
postgresql://postgres:[REDACTED]@db.swgkmjfcrlxztvvzngwa.supabase.co:5432/postgres
```

### Database Tables
- **venues** - Venue listings (20 venues seeded)
- **bookings** - Customer bookings (RLS disabled)
- **payments** - Payment transactions
- **users** - User accounts and profiles
- **reviews** - Verified customer reviews
- **faq_topics** / **faq_items** - FAQ content
- **site_settings** - Platform configuration
- **admin_members** - Admin access control
- **event_planning_requests** - Event planning inquiries
- **support_enquiries** - Customer support tickets
- **email_logs** - Transactional email audit trail

### Supabase Features Used
- **Authentication:** Email/Password + Google OAuth
- **Storage:** `venue-images` bucket for venue photos
- **Row Level Security (RLS):** Enabled on most tables (disabled on bookings)
- **Database Functions:** `admin_moderate_review`, `update_venue_rating_aggregate`, etc.

### Direct Database Access
You can connect using:
- **Supabase Dashboard SQL Editor** (recommended for migrations)
- **psql CLI:** `psql postgresql://postgres:[password]@db.swgkmjfcrlxztvvzngwa.supabase.co:5432/postgres`
- **DBeaver / pgAdmin:** Use credentials above

---

## 6. Super Admin Credentials

### Admin Access Control
Admins are defined in code via email whitelist:

**File:** `src/lib/supabase/auth.ts` (or similar constants file)
```typescript
// Super Admin Email Whitelist
export const SUPER_ADMIN_EMAILS = new Set([
  'admin@decompresshub.com',    // Primary admin
  'stephen@dreamily.tech',       // Developer access
  // Add additional admin emails here
]);
```

### Admin Sign-In
1. Go to https://www.decompresshub.com/login
2. Sign in with an email listed in `SUPER_ADMIN_EMAILS`
3. Auto-redirected to `/admin` dashboard

### Admin Capabilities
- **Bookings:** Approve, reject, complete, cancel bookings
- **Payments:** Generate payment links, track settlements
- **Venues:** Add/edit venues, upload images via CMS
- **Reviews:** Approve, reject, feature customer reviews
- **FAQ:** Publish/unpublish FAQ items
- **Site Settings:** Configure wallet, payment mode, auto-approve reviews
- **Support:** Manage customer enquiries

### Adding New Admins
1. Update `SUPER_ADMIN_EMAILS` set in codebase
2. Commit and deploy changes
3. Admin must have a registered account (or create one)
4. Upon next sign-in, they'll have admin access

**Current Admin Accounts:**
- `admin@decompresshub.com` (TO BE CREATED)
- `[ADD OTHER ADMIN EMAILS]`

---

## 7. API and Integration Details

### Supabase (Backend as a Service)
**Purpose:** Database, Authentication, File Storage  
**Documentation:** https://supabase.com/docs  
**Dashboard:** https://supabase.com/dashboard/project/swgkmjfcrlxztvvzngwa

**API Keys:**
- **Public Anon Key:** `[REDACTED - See Supabase Dashboard]`
- **Service Role Key (Secret):** `[REDACTED - See Supabase Dashboard]`

**Usage:**
- Authentication: Google OAuth, Email/Password
- Storage: Venue images stored in `venue-images` bucket
- RPC Functions: Custom database functions for reviews moderation

---

### Paystack (Payment Processing)
**Purpose:** Accept payments from customers  
**Documentation:** https://paystack.com/docs  
**Dashboard:** https://dashboard.paystack.com

**API Keys (Live Mode):**
- **Public Key:** `pk_live_[REDACTED - See Paystack Dashboard]`
- **Secret Key:** `sk_live_[REDACTED - See Paystack Dashboard]`

**Integration:**
- **Payment Flow:** Admin approves booking → Payment link sent → Customer pays via `/pay/[token]`
- **Webhooks:** Not yet configured (optional for auto-verification)
- **Supported Methods:** Cards, Bank Transfer, Mobile Money

**Testing:**
- Use Paystack test keys for development
- Use test card: `4084084084084081` (CVV: 408, Expiry: future date, OTP: 123456)

---

### Resend (Transactional Emails)
**Purpose:** Send booking confirmations, payment links, review requests  
**Documentation:** https://resend.com/docs  
**Dashboard:** https://resend.com/emails

**API Key:**
```
re_[REDACTED - See Resend Dashboard]
```

**Configuration:**
- **From Email:** `notifications@decompresshub.com`
- **From Name:** Decompress Concierge
- **Domain Verification:** Must verify `decompresshub.com` in Resend dashboard

**Email Templates:**
- Booking request received (guest & admin)
- Booking approved (with payment link)
- Payment confirmed (with invoice)
- Booking completed (with review link)
- Review request
- Support enquiry received

**Code Location:** `src/lib/email/templates.tsx`

---

### Google OAuth
**Purpose:** "Sign in with Google" authentication  
**Console:** https://console.cloud.google.com

**OAuth Credentials:**
- **Client ID:** `[REDACTED - See Google Cloud Console]`
- **Client Secret:** `GOCSPX-[REDACTED - See Google Cloud Console]`

**Authorized Domains:**
- `decompresshub.com`
- `www.decompresshub.com`
- `localhost` (for development)

**Redirect URIs:**
- `https://www.decompresshub.com/auth/callback`
- `https://swgkmjfcrlxztvvzngwa.supabase.co/auth/v1/callback`

---

## 8. Environment Variables

All sensitive configuration is stored in environment variables. These must be configured in Vercel for production.

### Production Environment Variables (.env.local)

```bash
# APP URL
APP_URL="https://www.decompresshub.com"

# SUPABASE CONFIGURATION
NEXT_PUBLIC_SUPABASE_URL="https://swgkmjfcrlxztvvzngwa.supabase.co"
NEXT_PUBLIC_SUPABASE_ANON_KEY="[REDACTED - See Supabase Dashboard → Settings → API]"
SUPABASE_SERVICE_ROLE_KEY="[REDACTED - See Supabase Dashboard → Settings → API]"
SUPABASE_DB_PASSWORD="[REDACTED - See Supabase Dashboard → Settings → Database]"

# GOOGLE OAUTH
GOOGLE_CLIENT_ID="[REDACTED - See Google Cloud Console]"
GOOGLE_CLIENT_SECRET="[REDACTED - See Google Cloud Console]"

# PAYSTACK PAYMENT INTEGRATION
NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY="pk_live_[REDACTED]"
PAYSTACK_SECRET_KEY="sk_live_[REDACTED]"

# PLATFORM DEFAULTS
DEFAULT_CURRENCY="NGN"
DEFAULT_TIMEZONE="Africa/Lagos"
GUEST_PAYMENT_MODE="guest_checkout"
WALLET_ENABLED="true"
PAYMENT_PROVIDER="paystack"
ALLOW_SANDBOX_SIGNING="false"

# TRANSACTIONAL EMAIL
RESEND_API_KEY="re_[REDACTED]"
RESEND_FROM_EMAIL="notifications@decompresshub.com"
RESEND_FROM_NAME="Decompress Concierge"
```

**⚠️ IMPORTANT SECURITY NOTICE:**

The actual credentials have been redacted from this GitHub document for security. The complete document with all API keys, passwords, and credentials is stored separately in a secure location.

**To access full credentials:**
1. Check your secure password manager
2. See `.env.local` file (not committed to Git)
3. Contact the development team for handover package

### Setting Environment Variables in Vercel

1. Go to Vercel Project Dashboard
2. Navigate to **Settings → Environment Variables**
3. Add each variable listed above
4. Set **Environment:** Production, Preview, Development (as needed)
5. Click **Save**
6. Redeploy the application

**⚠️ Security Notes:**
- Never commit `.env.local` to Git
- Variables prefixed with `NEXT_PUBLIC_` are exposed to the browser
- Keep `SERVICE_ROLE_KEY`, `SECRET_KEY`, `CLIENT_SECRET` private
- Rotate keys immediately if compromised

---

## 9. Technical Documentation

### Architecture Overview

**Frontend:**
- Next.js 15 App Router (Server Components + Client Components)
- TypeScript for type safety
- Tailwind CSS v4 for styling
- React Context for global state management
- Motion library for animations

**Backend:**
- Supabase PostgreSQL database
- Supabase Auth for user management
- Supabase Storage for file uploads
- Server Actions for form submissions
- Edge Functions (optional, not currently used)

**Payment Flow:**
1. Guest/User submits booking request
2. Admin reviews and approves booking
3. System generates unique payment token
4. Payment link emailed to customer: `/pay/[token]`
5. Customer completes payment via Paystack
6. Payment status updated in database
7. Confirmation email sent with PDF invoice

**Review Flow:**
1. Admin marks booking as "completed"
2. System generates unique review token
3. Review link emailed: `/review/[token]`
4. Customer submits review (no login required)
5. Review status: auto-approved or pending (based on settings)
6. Admin can approve/reject/feature reviews
7. Venue ratings auto-recalculate via database triggers

### Key Concepts

**Booking Statuses:**
- `pending` - Awaiting admin approval
- `approved` - Approved, payment link sent
- `paid` - Customer has paid
- `confirmed` - Payment verified, booking confirmed
- `completed` - Service delivered, review requested
- `cancelled` - Booking cancelled

**Payment Modes:**
- `guest_checkout` - Guest gets payment link (default)
- `wallet_only` - Members must use wallet

**Review Moderation:**
- `pending` - Awaiting admin approval
- `approved` - Visible to public
- `rejected` - Hidden from public

### Database Schema

See `supabase/migrations/` for complete schema definitions.

**Key Relationships:**
- `bookings.venue_id` → `venues.id`
- `bookings.user_id` → `users.id` (nullable for guest bookings)
- `payments.booking_id` → `bookings.id`
- `reviews.booking_id` → `bookings.id`
- `faq_items.topic_id` → `faq_topics.id`

### API Routes

**Client-side data fetching:**
- Handled via `src/lib/supabase/data.ts` using Supabase client
- No custom Next.js API routes for most operations

**Server Actions:**
- Form submissions use Server Actions (not yet implemented, using client-side)

---

## 10. Deployment Instructions

### Automatic Deployment (Recommended)

Vercel automatically deploys on every push to `main` branch:

1. Make changes locally
2. Test thoroughly: `npm run dev`
3. Commit and push to GitHub:
   ```bash
   git add .
   git commit -m "feat: your change description"
   git push origin main
   ```
4. Vercel automatically builds and deploys
5. Check deployment status at https://vercel.com/[team]/decompress/deployments
6. Live site updates in ~2-5 minutes

### Manual Deployment via Vercel CLI

```bash
# Install Vercel CLI
npm install -g vercel

# Login to Vercel
vercel login

# Deploy to production
vercel --prod

# Deploy to preview (staging)
vercel
```

### Build Locally (Testing)

```bash
# Clean previous builds
npm run clean

# Run production build
npm run build

# Test production build locally
npm start
```

**Important:** Always test builds locally before deploying to catch build errors early.

### Pre-Deployment Checklist

- [ ] All environment variables set in Vercel
- [ ] Database migrations run in Supabase Dashboard
- [ ] Code builds without errors: `npm run build`
- [ ] TypeScript type checks pass
- [ ] No console errors in browser dev tools
- [ ] Critical user flows tested:
  - [ ] Venue browsing and search
  - [ ] Guest booking submission
  - [ ] Admin booking approval
  - [ ] Payment link works
  - [ ] Review submission
  - [ ] Admin dashboard accessible

### Rollback Procedure

If a deployment breaks production:

1. Go to Vercel Deployments page
2. Find the last working deployment
3. Click **"Promote to Production"**
4. Site reverts to previous version immediately
5. Fix issues locally and redeploy

---

## 11. Database and Code Backups

### Supabase Database Backups

**Automatic Backups:**
- Supabase automatically backs up your database daily
- Backups retained for 7 days (Free tier) or 30 days (Pro tier)
- Access via: Supabase Dashboard → Database → Backups

**Manual Backup:**
```bash
# Export entire database
pg_dump postgresql://postgres:[password]@db.swgkmjfcrlxztvvzngwa.supabase.co:5432/postgres > backup_$(date +%Y%m%d).sql

# Export specific table
pg_dump -t venues postgresql://postgres:[password]@... > venues_backup.sql

# Restore from backup
psql postgresql://postgres:[password]@... < backup_20241209.sql
```

**Recommended Backup Schedule:**
- **Daily:** Automatic via Supabase
- **Weekly:** Manual export before major changes
- **Before migrations:** Always backup before running migrations

### Code Backups

**Primary Backup:** GitHub repository
- All code history preserved in Git
- Tags for releases: `git tag v1.0.0`
- Branches for features and fixes

**Additional Backups:**
1. Clone repository to secure location:
   ```bash
   git clone https://github.com/stephenmayowa112/Decompress-.git decompress-backup-$(date +%Y%m%d)
   ```

2. Download from GitHub:
   - Go to repository
   - Click **Code → Download ZIP**
   - Store in secure cloud storage (Google Drive, Dropbox)

**Backup Vercel Deployment:**
- Vercel keeps all deployment artifacts
- Access via: Deployments → [specific deployment] → Source

### Recovery Procedures

**Database Recovery:**
1. Download backup SQL file
2. Run in Supabase SQL Editor or via psql
3. Verify data integrity

**Code Recovery:**
1. Clone from GitHub or restore from backup
2. Run `npm install`
3. Configure `.env.local`
4. Test locally: `npm run dev`
5. Deploy to Vercel

---

## 12. Design Assets

### Brand Colors

```css
/* Brand Palette (Tailwind config: tailwind.config.ts) */
--brand-navy: #123B60;        /* Primary dark blue */
--brand-teal: #00A99D;         /* Primary teal/turquoise */
--brand-teal-text: #008077;    /* Darker teal for text */
--brand-yellow: #FFD166;       /* Accent yellow */
--brand-coral: #EF476F;        /* Alert/error coral */
--surface: #F8FAFB;           /* Light background */
--surface-teal: #E8F7F5;      /* Light teal surface */
```

### Typography

**Fonts:**
- **Primary:** System font stack (`ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`)
- **Headings:** Bold (600-700 weight)
- **Body:** Regular (400 weight)

### Logos and Icons

**Location:** `public/`
- `logo.svg` - Main Decompress logo
- `favicon.ico` - Browser favicon
- `apple-touch-icon.png` - iOS home screen icon
- `manifest.json` - PWA manifest

**Icon Library:** Lucide React
- Usage: `import { IconName } from 'lucide-react'`
- Documentation: https://lucide.dev

### Images

**Venue Images:**
- Stored in Supabase Storage bucket: `venue-images`
- Format: WebP (preferred), JPEG, PNG
- Recommended size: 1200x800px
- Max file size: 5MB

**Stock Images:**
- Located in `public/images/`
- Hero images, category icons, placeholders

### Design Files

**Editable Assets:**
- [TO BE PROVIDED - Figma link or design files]
- Logo source files (.svg, .ai, .sketch)
- Brand guidelines document

---

## 13. Software Licenses Information

### Open Source Dependencies

All project dependencies are open source and listed in `package.json`:

**Key Libraries:**
- **Next.js** - MIT License
- **React** - MIT License
- **Tailwind CSS** - MIT License
- **Lucide Icons** - ISC License
- **Motion (Framer Motion)** - MIT License

**Full dependency list:** See `package.json`

**License Compliance:**
- All dependencies use permissive licenses (MIT, ISC, Apache 2.0)
- No GPL or restrictive licenses
- Commercial use permitted

### Third-Party Services (SaaS)

**Supabase:**
- Free tier: Limited to 500MB database, 1GB storage
- Pro tier: $25/month (recommended for production)
- Pricing: https://supabase.com/pricing

**Vercel:**
- Free tier: Unlimited deployments, 100GB bandwidth
- Pro tier: $20/month per member
- Pricing: https://vercel.com/pricing

**Paystack:**
- Transaction fees: 1.5% + ₦100 (capped at ₦2,000)
- No monthly fees
- Pricing: https://paystack.com/pricing

**Resend:**
- Free tier: 100 emails/day, 3,000 emails/month
- Growth tier: $20/month for 50,000 emails/month
- Pricing: https://resend.com/pricing

### Paid Assets

**None currently used.**

If using paid themes, templates, fonts, or stock media in the future:
- Document license purchase details
- Keep receipts and license keys
- Note usage restrictions (e.g., single site vs. multi-site)

---

## 14. Maintenance Documentation

### Regular Maintenance Tasks

**Daily:**
- [ ] Monitor Vercel deployment status
- [ ] Check error logs in Vercel dashboard
- [ ] Review customer support enquiries in `/admin`

**Weekly:**
- [ ] Review pending bookings and approve/reject
- [ ] Moderate pending reviews
- [ ] Check Supabase database usage (approaching limits?)
- [ ] Review Paystack transaction reports

**Monthly:**
- [ ] Update dependencies: `npm outdated` → `npm update`
- [ ] Review and renew SSL certificates (auto-renewed by Vercel)
- [ ] Check Supabase storage usage
- [ ] Review and optimize database indexes
- [ ] Backup database manually
- [ ] Review Google OAuth consent screen (if changes)

**Quarterly:**
- [ ] Update Next.js to latest stable version
- [ ] Review and update FAQs
- [ ] Review venue listings (add/remove as needed)
- [ ] Security audit: check for vulnerabilities (`npm audit`)

**Annually:**
- [ ] Renew domain registration (decompresshub.com)
- [ ] Review and update Terms of Service / Privacy Policy
- [ ] Review SaaS subscriptions (Supabase, Resend, etc.)
- [ ] Rotate API keys and secrets (best practice)
- [ ] Performance audit and optimization

### Monitoring and Alerts

**Vercel Alerts:**
- Failed deployments → Email notification
- Build errors → Email notification

**Supabase Monitoring:**
- Database usage → Dashboard metrics
- Storage usage → Dashboard metrics
- API requests → Usage statistics

**Paystack:**
- Transaction failures → Dashboard alerts
- Chargeback notifications → Email

**Recommended Setup:**
- Configure Vercel integrations for Slack/Discord alerts
- Set up Supabase email alerts for quota limits
- Monitor Paystack dashboard for payment issues

### Updating Dependencies

```bash
# Check outdated packages
npm outdated

# Update to latest compatible versions
npm update

# Update Next.js specifically
npm install next@latest react@latest react-dom@latest

# Update all packages to latest (careful!)
npx npm-check-updates -u
npm install

# Test after updates
npm run dev
npm run build
```

**Important:** Always test locally after updates before deploying.

### Database Maintenance

**Run Migrations:**
1. Create new migration file: `supabase/migrations/YYYYMMDDHHMMSS_description.sql`
2. Test locally (if using local Supabase instance)
3. Run in production via Supabase Dashboard SQL Editor
4. Verify tables/columns created correctly

**Optimize Queries:**
- Use `EXPLAIN ANALYZE` in SQL Editor to check slow queries
- Add indexes for frequently queried columns
- Avoid N+1 queries (fetch related data in single query)

**Clean Up:**
- Archive old bookings/payments (if needed in future)
- Delete test data before production launch

---

## 15. Known Bugs and Limitations

### Known Issues

**1. Bookings Table RLS Disabled**
- **Issue:** Row Level Security is currently disabled on the `bookings` table
- **Reason:** RLS policies were blocking admin operations during testing
- **Impact:** All authenticated users can technically read all bookings
- **Workaround:** Admin-only access enforced in application layer via `isAdminUser` check
- **Fix Required:** Implement proper RLS policies for `bookings` table in future update
- **Priority:** Medium (application-level security in place, but database-level preferred)

**2. FAQ and Review Updates Local-Only**
- **Issue:** FAQ publish/unpublish and old review hide/unhide functions update local state only, not persisted to Supabase
- **Reason:** Database CRUD functions not yet implemented for these operations
- **Impact:** Changes lost on page refresh
- **Workaround:** New reviews moderation system (approved/rejected) is fully persisted
- **Fix Required:** Add `updateFAQItem()` and `updateReview()` functions in `data.ts`
- **Priority:** Low (new moderation system works correctly)

**3. Email Sending Not Fully Tested**
- **Issue:** Resend email sending works but not extensively tested in production
- **Testing Done:** Basic email templates render correctly
- **Remaining:** Webhook delivery confirmation, email bounce handling
- **Fix Required:** Test all email flows thoroughly post-launch
- **Priority:** High (critical for user communication)

**4. Payment Webhook Not Configured**
- **Issue:** Paystack webhooks not set up for automatic payment verification
- **Impact:** Manual payment confirmation required (admin checks dashboard)
- **Workaround:** Admin manually verifies payments and updates bookings
- **Fix Required:** Set up webhook endpoint `/api/payments/webhook` in Paystack dashboard
- **Priority:** Medium (manual process works but not ideal)

**5. No Automated Testing**
- **Issue:** Limited test coverage, no CI/CD tests
- **Reason:** Time constraints during development
- **Impact:** Manual testing required before each deployment
- **Fix Required:** Add Jest/Vitest unit tests, Playwright E2E tests
- **Priority:** Medium (manual QA in place)

### Limitations

**1. Single Currency (NGN)**
- Platform currently supports Nigerian Naira only
- Multi-currency support requires Paystack multi-currency account + code changes

**2. Single Language (English)**
- No internationalization (i18n) support
- Adding other languages requires i18n library integration

**3. No Real-Time Updates**
- Booking status changes not reflected in real-time
- Users must refresh page to see updates
- Future: Consider Supabase Realtime subscriptions

**4. Limited Analytics**
- No built-in analytics dashboard for admins
- Future: Add booking metrics, revenue reports, user insights

**5. No Mobile App**
- Web-only platform (mobile-responsive)
- Native iOS/Android apps not planned currently

**6. Guest Booking Limitations**
- Guest bookings not automatically linked if user creates account later
- Manual linking required via "Sync Guest Bookings" in account dashboard

**7. PDF Invoices Not Implemented**
- Invoice generation planned but not yet built
- Workaround: Email confirmation serves as receipt

**8. No Refund Processing**
- Paystack refunds must be processed manually via dashboard
- No automated refund workflow in platform

### Future Enhancements

**Short Term (1-3 months):**
- Fix RLS policies on bookings table
- Complete email testing and webhook setup
- Add automated testing suite
- Implement PDF invoice generation

**Medium Term (3-6 months):**
- Real-time booking updates (Supabase Realtime)
- Admin analytics dashboard
- Automated refund processing
- Enhanced search with filters

**Long Term (6-12 months):**
- Multi-currency support
- Multi-language support (i18n)
- Native mobile apps (React Native)
- Advanced reporting and insights

---

## Appendix A: Quick Reference Commands

```bash
# Development
npm run dev                    # Start dev server (localhost:3000)
npm run build                  # Production build
npm start                      # Run production build locally
npm run lint                   # Check code quality
npm run clean                  # Clean build cache

# Git
git status                     # Check changes
git add .                      # Stage all changes
git commit -m "message"        # Commit changes
git push origin main           # Push to GitHub
git pull origin main           # Pull latest changes

# Database
psql [connection-string]       # Connect to database
pg_dump [options] > backup.sql # Backup database

# Deployment
vercel                         # Deploy to preview
vercel --prod                  # Deploy to production
vercel logs                    # View deployment logs
```

---

## Appendix B: Support Contacts

**Development Team:**
- Developer: [TO BE PROVIDED]
- Email: [TO BE PROVIDED]
- Support Hours: [TO BE PROVIDED]

**Service Providers:**
- **Vercel Support:** https://vercel.com/support
- **Supabase Support:** https://supabase.com/support
- **Paystack Support:** support@paystack.com
- **Resend Support:** support@resend.com

**Emergency Contacts:**
- Domain Registrar: [TO BE PROVIDED]
- Hosting Support: Vercel Support (above)
- Database Issues: Supabase Support (above)

---

## Appendix C: Glossary

- **RLS (Row Level Security):** Database feature that restricts data access at row level based on user identity
- **OAuth:** Authentication protocol for "Sign in with Google"
- **Webhook:** HTTP callback for real-time event notifications
- **Migration:** SQL script to modify database schema
- **Environment Variable:** Configuration value stored outside code (secrets, URLs, etc.)
- **Edge Function:** Serverless function running at network edge (not currently used)
- **SSR (Server-Side Rendering):** Next.js rendering pages on server before sending to client
- **CSR (Client-Side Rendering):** Rendering pages in browser using JavaScript
- **API Key:** Secret token for authenticating with external services

---

**Document Version:** 1.0  
**Last Updated:** December 9, 2024  
**Prepared By:** Development Team  

**Review and update this document whenever:**
- Major features are added
- API keys are rotated
- Deployment processes change
- New services are integrated
- Issues are discovered or fixed

---

**END OF TECHNICAL HANDOVER DOCUMENT**
