# Supabase Migration Guide

## 🎯 Current Status

✅ **Phase 1 Complete: Foundation & Schema**
- Supabase client configuration created
- Database schema generated (21 tables)
- Row Level Security policies defined
- Environment variables configured

## 📋 Next Step: Apply Database Schema

You have **two options** to apply the schema to your Supabase database:

---

## Option A: Using Supabase CLI (Recommended)

### 1. Install Supabase CLI

```bash
npm install -g supabase
```

### 2. Run the Migration Script

```powershell
cd "c:\Users\USER\OneDrive\Desktop\decompress\Decompress-"
.\scripts\run-supabase-migration.ps1
```

The script will:
- Link to your Supabase project
- Apply all migrations
- Set up the complete database schema

---

## Option B: Manual Migration via Supabase Dashboard

If you prefer not to install the CLI, you can run the migrations manually:

### 1. Open Supabase SQL Editor

Go to: https://supabase.com/dashboard/project/swgkmjfcrlxztvvzngwa/sql/new

### 2. Run Schema Migration

Copy the entire contents of:
```
supabase/migrations/20250110000000_initial_schema.sql
```

Paste into the SQL editor and click **Run**.

### 3. Run RLS Policies

Copy the entire contents of:
```
supabase/migrations/20250110000001_row_level_security.sql
```

Paste into the SQL editor and click **Run**.

### 4. Verify

Check that tables were created:
```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public'
ORDER BY table_name;
```

You should see 21 tables.

---

## 🔐 Enable Google Authentication in Supabase

### 1. Go to Authentication Settings

https://supabase.com/dashboard/project/swgkmjfcrlxztvvzngwa/auth/providers

### 2. Enable Google Provider

- Find **Google** in the providers list
- Toggle it **ON**
- You'll need:
  - **Client ID**: Get from Google Cloud Console
  - **Client Secret**: Get from Google Cloud Console

### 3. Get Google OAuth Credentials

1. Go to: https://console.cloud.google.com/apis/credentials
2. Find your OAuth 2.0 Client (or create a new one)
3. Add this to **Authorized redirect URIs**:
   ```
   https://swgkmjfcrlxztvvzngwa.supabase.co/auth/v1/callback
   ```
4. Copy **Client ID** and **Client Secret**
5. Paste them into Supabase Google provider settings

### 4. Configure Site URL

In Supabase dashboard → Authentication → URL Configuration:
- **Site URL**: `http://localhost:3000`
- **Redirect URLs**: 
  - `http://localhost:3000/**`
  - `http://localhost:3000/auth/callback`

---

## 📊 Database Schema Overview

### Core Tables Created:

**Users & Auth:**
- `users` - Public user profiles
- `users_private` - Private PII data
- `favourites` - Saved venues
- `wallets` - User wallet balances
- `wallet_transactions` - Transaction history
- `admin_members` - Staff access control

**Discovery:**
- `categories` - 7 venue categories
- `locations` - Lagos locations
- `facilities` - Venue facilities
- `experience_tags` - Activity tags
- `venues` - Venue listings

**Bookings:**
- `bookings` - Booking requests
- `booking_status_history` - Status audit trail
- `payments` - Payment records
- `invoices` - Issued invoices
- `settlements` - Admin commercial reconciliation

**Events:**
- `event_planning_requests` - Event planning
- `add_ons` - Optional add-ons

**Community:**
- `reviews` - Verified reviews
- `support_enquiries` - Customer support
- `faq_topics` - FAQ groupings
- `faq_items` - FAQ entries
- `site_settings` - Global config

### Key Features:

✅ **Full-text search** on venues (PostgreSQL)
✅ **Foreign key constraints** for data integrity
✅ **Automatic timestamps** (created_at, updated_at)
✅ **Triggers** for:
- Search vector updates
- Booking status logging
- Venue rating calculations
✅ **Indexes** for performance
✅ **Row Level Security** for access control

---

## 🧪 Testing the Migration

### 1. Check Tables

```sql
SELECT COUNT(*) FROM information_schema.tables 
WHERE table_schema = 'public';
-- Should return 21
```

### 2. Test RLS Policies

```sql
-- Check RLS is enabled
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public';
-- All tables should have rowsecurity = true
```

### 3. Test Triggers

```sql
-- Insert a test venue and check search_vector is populated
INSERT INTO venues (name, slug, description, address, location_id, city, area, neighbourhood, setting, capacity, budget_min_minor, budget_max_minor, is_published)
VALUES ('Test Venue', 'test-venue', 'A test description', '123 Test St', (SELECT id FROM locations LIMIT 1), 'Lagos', 'Test Area', 'Test Hood', 'indoor', 100, 1000000, 2000000, false);

SELECT search_vector FROM venues WHERE slug = 'test-venue';
-- Should return a tsvector (not null)

-- Clean up
DELETE FROM venues WHERE slug = 'test-venue';
```

---

## 🚨 Common Issues

### Issue: "relation does not exist"
**Solution**: Migration didn't run. Go back and run the SQL files in order.

### Issue: "RLS policies not working"
**Solution**: Make sure you ran `20250110000001_row_level_security.sql`

### Issue: "Cannot insert into table"
**Solution**: Check RLS policies. Admins need to be in `admin_members` table.

---

## 📦 What's Next

After the migration succeeds:

1. ✅ **Migration complete** - Database schema is live
2. ⏭️ **Next phase**: Migrate authentication code
3. ⏭️ **Then**: Migrate data operations (CRUD)
4. ⏭️ **Finally**: Update context provider and UI

---

## 🆘 Need Help?

If you encounter any issues:

1. Check the Supabase logs: https://supabase.com/dashboard/project/swgkmjfcrlxztvvzngwa/logs/explorer
2. Verify environment variables in `.env.local`
3. Make sure your database password is correct
4. Try running migrations again (they're idempotent)

---

## ✅ Migration Checklist

- [ ] Supabase CLI installed (Option A) OR
- [ ] SQL files run manually (Option B)
- [ ] Schema migration (21 tables created)
- [ ] RLS policies enabled
- [ ] Google OAuth configured
- [ ] Site URL set in Supabase
- [ ] Database tested with sample queries

Once all checked, we proceed to **Phase 2: Authentication Migration**! 🚀
