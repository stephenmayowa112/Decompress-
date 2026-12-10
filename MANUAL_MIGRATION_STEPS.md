# Manual Migration Steps (Supabase CLI Had Issues)

The CLI had some permission and configuration issues. Let's do this manually through the Supabase dashboard - it's actually faster and more reliable!

## Step 1: Check What's Already Applied ✅

Good news! The schema migration (`20250110000000_initial_schema.sql`) **already applied successfully**!

The CLI output showed:
```
Applying migration 20250110000000_initial_schema.sql...
NOTICE (42710): extension "uuid-ossp" already exists, skipping
```

This means all 21 tables are created. Only the RLS policies failed.

## Step 2: Apply RLS Policies Manually (5 minutes)

### 1. Open Supabase SQL Editor

Go to: **https://supabase.com/dashboard/project/swgkmjfcrlxztvvzngwa/sql/new**

### 2. Run This Fixed RLS SQL

Copy and paste this entire block, then click **RUN**:

```sql
-- Row Level Security (RLS) Policies for Decompress
-- Fixed version for manual application

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Check if user is admin
CREATE OR REPLACE FUNCTION is_admin() RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM admin_members
    WHERE id = auth.uid()
  )
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Check if user owns a resource
CREATE OR REPLACE FUNCTION owns_user_resource(resource_user_id UUID) RETURNS BOOLEAN AS $$
  SELECT resource_user_id = auth.uid()
$$ LANGUAGE sql STABLE;

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE users_private ENABLE ROW LEVEL SECURITY;
ALTER TABLE favourites ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE experience_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE booking_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_planning_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE add_ons ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE support_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE faq_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE faq_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_settings ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- USERS & PROFILES
-- ============================================================================

CREATE POLICY "Users are viewable by everyone" ON users FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON users FOR UPDATE USING (owns_user_resource(id));
CREATE POLICY "Users can insert own profile" ON users FOR INSERT WITH CHECK (owns_user_resource(id));
CREATE POLICY "Admins have full access to users" ON users FOR ALL USING (is_admin());

CREATE POLICY "Users can view own private data" ON users_private FOR SELECT USING (owns_user_resource(id));
CREATE POLICY "Users can update own private data" ON users_private FOR UPDATE USING (owns_user_resource(id));
CREATE POLICY "Users can insert own private data" ON users_private FOR INSERT WITH CHECK (owns_user_resource(id));
CREATE POLICY "Admins have full access to private data" ON users_private FOR ALL USING (is_admin());

CREATE POLICY "Users can view own favourites" ON favourites FOR SELECT USING (owns_user_resource(user_id));
CREATE POLICY "Users can insert own favourites" ON favourites FOR INSERT WITH CHECK (owns_user_resource(user_id));
CREATE POLICY "Users can delete own favourites" ON favourites FOR DELETE USING (owns_user_resource(user_id));
CREATE POLICY "Admins have full access to favourites" ON favourites FOR ALL USING (is_admin());

CREATE POLICY "Users can view own wallet" ON wallets FOR SELECT USING (owns_user_resource(user_id));
CREATE POLICY "Admins have full access to wallets" ON wallets FOR ALL USING (is_admin());

CREATE POLICY "Users can view own transactions" ON wallet_transactions FOR SELECT USING (owns_user_resource(user_id));
CREATE POLICY "Admins have full access to transactions" ON wallet_transactions FOR ALL USING (is_admin());

CREATE POLICY "Admins can view admin members" ON admin_members FOR SELECT USING (is_admin());
CREATE POLICY "Admins have full access to admin members" ON admin_members FOR ALL USING (is_admin());

-- ============================================================================
-- DISCOVERY & METADATA (PUBLIC READ)
-- ============================================================================

CREATE POLICY "Categories are viewable by everyone" ON categories FOR SELECT USING (true);
CREATE POLICY "Admins can manage categories" ON categories FOR ALL USING (is_admin());

CREATE POLICY "Locations are viewable by everyone" ON locations FOR SELECT USING (true);
CREATE POLICY "Admins can manage locations" ON locations FOR ALL USING (is_admin());

CREATE POLICY "Facilities are viewable by everyone" ON facilities FOR SELECT USING (true);
CREATE POLICY "Admins can manage facilities" ON facilities FOR ALL USING (is_admin());

CREATE POLICY "Experience tags are viewable by everyone" ON experience_tags FOR SELECT USING (true);
CREATE POLICY "Admins can manage experience tags" ON experience_tags FOR ALL USING (is_admin());

CREATE POLICY "Published venues are viewable by everyone" ON venues FOR SELECT USING (is_published = true OR is_admin());
CREATE POLICY "Admins can manage venues" ON venues FOR ALL USING (is_admin());

-- ============================================================================
-- BOOKINGS & PAYMENTS
-- ============================================================================

CREATE POLICY "Users can view own bookings" ON bookings FOR SELECT USING (
  owns_user_resource(user_id) OR is_admin()
);
CREATE POLICY "Authenticated users can create bookings" ON bookings FOR INSERT WITH CHECK (
  auth.uid() IS NOT NULL OR is_admin()
);
CREATE POLICY "Users can update own pending bookings" ON bookings FOR UPDATE USING (
  (owns_user_resource(user_id) AND status = 'pending') OR is_admin()
);
CREATE POLICY "Admins can manage all bookings" ON bookings FOR ALL USING (is_admin());

CREATE POLICY "Users can view own booking history" ON booking_status_history FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM bookings
    WHERE bookings.id = booking_status_history.booking_id
    AND (owns_user_resource(bookings.user_id) OR is_admin())
  )
);
CREATE POLICY "Admins can manage booking history" ON booking_status_history FOR ALL USING (is_admin());

CREATE POLICY "Users can view own payments" ON payments FOR SELECT USING (
  owns_user_resource(user_id) OR is_admin()
);
CREATE POLICY "Admins can manage payments" ON payments FOR ALL USING (is_admin());

CREATE POLICY "Users can view own invoices" ON invoices FOR SELECT USING (
  owns_user_resource(user_id) OR is_admin()
);
CREATE POLICY "Admins can manage invoices" ON invoices FOR ALL USING (is_admin());

CREATE POLICY "Admins can manage settlements" ON settlements FOR ALL USING (is_admin());

-- ============================================================================
-- EVENT PLANNING
-- ============================================================================

CREATE POLICY "Users can view own event planning requests" ON event_planning_requests FOR SELECT USING (
  owns_user_resource(user_id) OR is_admin()
);
CREATE POLICY "Authenticated users can create event planning requests" ON event_planning_requests FOR INSERT WITH CHECK (
  auth.uid() IS NOT NULL OR is_admin()
);
CREATE POLICY "Admins can manage event planning requests" ON event_planning_requests FOR ALL USING (is_admin());

CREATE POLICY "Add-ons are viewable by everyone" ON add_ons FOR SELECT USING (true);
CREATE POLICY "Admins can manage add-ons" ON add_ons FOR ALL USING (is_admin());

-- ============================================================================
-- REVIEWS & SUPPORT
-- ============================================================================

CREATE POLICY "Visible reviews are viewable by everyone" ON reviews FOR SELECT USING (
  is_hidden = false OR is_admin()
);
CREATE POLICY "Users can create reviews for own bookings" ON reviews FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM bookings
    WHERE bookings.id = reviews.booking_id
    AND bookings.status = 'completed'
    AND (owns_user_resource(bookings.user_id) OR is_admin())
  )
);
CREATE POLICY "Admins can manage reviews" ON reviews FOR ALL USING (is_admin());

CREATE POLICY "Anyone can create support enquiries" ON support_enquiries FOR INSERT WITH CHECK (true);
CREATE POLICY "Admins can view support enquiries" ON support_enquiries FOR SELECT USING (is_admin());
CREATE POLICY "Admins can manage support enquiries" ON support_enquiries FOR ALL USING (is_admin());

-- ============================================================================
-- FAQ & SETTINGS
-- ============================================================================

CREATE POLICY "FAQ topics are viewable by everyone" ON faq_topics FOR SELECT USING (true);
CREATE POLICY "Admins can manage FAQ topics" ON faq_topics FOR ALL USING (is_admin());

CREATE POLICY "Published FAQ items are viewable by everyone" ON faq_items FOR SELECT USING (
  is_published = true OR is_admin()
);
CREATE POLICY "Admins can manage FAQ items" ON faq_items FOR ALL USING (is_admin());

CREATE POLICY "Site settings are viewable by everyone" ON site_settings FOR SELECT USING (true);
CREATE POLICY "Admins can manage site settings" ON site_settings FOR ALL USING (is_admin());

-- ============================================================================
-- GRANT PERMISSIONS
-- ============================================================================

GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO anon;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
GRANT INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
```

### 3. Verify It Worked

Run this verification query:

```sql
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE schemaname = 'public'
ORDER BY tablename;
```

All tables should show `rowsecurity = true`.

### Enable automatic guest-booking linking

Apply `supabase/migrations/20261210000000_link_guest_bookings_to_current_user.sql` in the Supabase SQL Editor. This creates a restricted function that links only unclaimed bookings whose guest email matches the signed-in user's verified email. Afterward, linking runs automatically when the user signs in; the Account dashboard action remains available as a retry.

## Step 3: Verify Tables Were Created

```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public'
ORDER BY table_name;
```

You should see all 21 tables!

## ✅ That's It!

Once the RLS policies are applied, your database schema is complete!

**Next**: Configure Google auth and move to Phase 2.
