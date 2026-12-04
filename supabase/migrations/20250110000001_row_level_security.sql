-- Row Level Security (RLS) Policies for Decompress
-- Equivalent to Firestore Security Rules
-- Controls who can read/write each table based on authentication state

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Check if user is authenticated (uses auth.uid() built-in function)
-- No need to create custom function, auth.uid() is already available

-- Check if user is admin
CREATE OR REPLACE FUNCTION public.public.is_admin() RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM admin_members
    WHERE id = auth.uid()
  )
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Check if user owns a resource
CREATE OR REPLACE FUNCTION public.public.owns_user_resource(resource_user_id UUID) RETURNS BOOLEAN AS $$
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

-- Users: anyone can view, only owner can update, admins have full access
CREATE POLICY "Users are viewable by everyone" ON users FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON users FOR UPDATE USING (public.public.owns_user_resource(id));
CREATE POLICY "Users can insert own profile" ON users FOR INSERT WITH CHECK (public.public.owns_user_resource(id));
CREATE POLICY "Admins have full access to users" ON users FOR ALL USING (public.public.is_admin());

-- Users private: only owner and admins can access
CREATE POLICY "Users can view own private data" ON users_private FOR SELECT USING (public.public.owns_user_resource(id));
CREATE POLICY "Users can update own private data" ON users_private FOR UPDATE USING (public.public.owns_user_resource(id));
CREATE POLICY "Users can insert own private data" ON users_private FOR INSERT WITH CHECK (public.public.owns_user_resource(id));
CREATE POLICY "Admins have full access to private data" ON users_private FOR ALL USING (public.public.is_admin());

-- Favourites: owner and admins only
CREATE POLICY "Users can view own favourites" ON favourites FOR SELECT USING (public.public.owns_user_resource(user_id));
CREATE POLICY "Users can insert own favourites" ON favourites FOR INSERT WITH CHECK (public.public.owns_user_resource(user_id));
CREATE POLICY "Users can delete own favourites" ON favourites FOR DELETE USING (public.public.owns_user_resource(user_id));
CREATE POLICY "Admins have full access to favourites" ON favourites FOR ALL USING (public.public.is_admin());

-- Wallets: owner and admins only (read-only for users, admins can modify)
CREATE POLICY "Users can view own wallet" ON wallets FOR SELECT USING (public.public.owns_user_resource(user_id));
CREATE POLICY "Admins have full access to wallets" ON wallets FOR ALL USING (public.public.is_admin());

-- Wallet transactions: owner can view, only admins can modify
CREATE POLICY "Users can view own transactions" ON wallet_transactions FOR SELECT USING (public.public.owns_user_resource(user_id));
CREATE POLICY "Admins have full access to transactions" ON wallet_transactions FOR ALL USING (public.public.is_admin());

-- Admin members: only admins can access
CREATE POLICY "Admins can view admin members" ON admin_members FOR SELECT USING (public.public.is_admin());
CREATE POLICY "Admins have full access to admin members" ON admin_members FOR ALL USING (public.public.is_admin());

-- ============================================================================
-- DISCOVERY & METADATA (PUBLIC READ)
-- ============================================================================

-- Categories: public read, admin write
CREATE POLICY "Categories are viewable by everyone" ON categories FOR SELECT USING (true);
CREATE POLICY "Admins can manage categories" ON categories FOR ALL USING (public.is_admin());

-- Locations: public read, admin write
CREATE POLICY "Locations are viewable by everyone" ON locations FOR SELECT USING (true);
CREATE POLICY "Admins can manage locations" ON locations FOR ALL USING (public.is_admin());

-- Facilities: public read, admin write
CREATE POLICY "Facilities are viewable by everyone" ON facilities FOR SELECT USING (true);
CREATE POLICY "Admins can manage facilities" ON facilities FOR ALL USING (public.is_admin());

-- Experience tags: public read, admin write
CREATE POLICY "Experience tags are viewable by everyone" ON experience_tags FOR SELECT USING (true);
CREATE POLICY "Admins can manage experience tags" ON experience_tags FOR ALL USING (public.is_admin());

-- Venues: public can view published only, admins see all
CREATE POLICY "Published venues are viewable by everyone" ON venues FOR SELECT USING (is_published = true OR public.is_admin());
CREATE POLICY "Admins can manage venues" ON venues FOR ALL USING (public.is_admin());

-- ============================================================================
-- BOOKINGS & PAYMENTS
-- ============================================================================

-- Bookings: users see own, admins see all, guest bookings need guest email match
CREATE POLICY "Users can view own bookings" ON bookings FOR SELECT USING (
  public.owns_user_resource(user_id) OR public.is_admin()
);
CREATE POLICY "Authenticated users can create bookings" ON bookings FOR INSERT WITH CHECK (
  auth.user_id() IS NOT NULL OR public.is_admin()
);
CREATE POLICY "Users can update own pending bookings" ON bookings FOR UPDATE USING (
  (public.owns_user_resource(user_id) AND status = 'pending') OR public.is_admin()
);
CREATE POLICY "Admins can manage all bookings" ON bookings FOR ALL USING (public.is_admin());

-- Booking status history: users can view own, admins see all
CREATE POLICY "Users can view own booking history" ON booking_status_history FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM bookings
    WHERE bookings.id = booking_status_history.booking_id
    AND (public.owns_user_resource(bookings.user_id) OR public.is_admin())
  )
);
CREATE POLICY "Admins can manage booking history" ON booking_status_history FOR ALL USING (public.is_admin());

-- Payments: users see own, admins see all
CREATE POLICY "Users can view own payments" ON payments FOR SELECT USING (
  public.owns_user_resource(user_id) OR public.is_admin()
);
CREATE POLICY "Admins can manage payments" ON payments FOR ALL USING (public.is_admin());

-- Invoices: users see own, admins see all
CREATE POLICY "Users can view own invoices" ON invoices FOR SELECT USING (
  public.owns_user_resource(user_id) OR public.is_admin()
);
CREATE POLICY "Admins can manage invoices" ON invoices FOR ALL USING (public.is_admin());

-- Settlements: admins only (internal commercial data)
CREATE POLICY "Admins can manage settlements" ON settlements FOR ALL USING (public.is_admin());

-- ============================================================================
-- EVENT PLANNING
-- ============================================================================

-- Event planning requests: users see own, admins see all
CREATE POLICY "Users can view own event planning requests" ON event_planning_requests FOR SELECT USING (
  public.owns_user_resource(user_id) OR public.is_admin()
);
CREATE POLICY "Authenticated users can create event planning requests" ON event_planning_requests FOR INSERT WITH CHECK (
  auth.user_id() IS NOT NULL OR public.is_admin()
);
CREATE POLICY "Admins can manage event planning requests" ON event_planning_requests FOR ALL USING (public.is_admin());

-- Add-ons: public read, admin write
CREATE POLICY "Add-ons are viewable by everyone" ON add_ons FOR SELECT USING (true);
CREATE POLICY "Admins can manage add-ons" ON add_ons FOR ALL USING (public.is_admin());

-- ============================================================================
-- REVIEWS & SUPPORT
-- ============================================================================

-- Reviews: public can see visible reviews, only owner/admin can create/modify
CREATE POLICY "Visible reviews are viewable by everyone" ON reviews FOR SELECT USING (
  is_hidden = false OR public.is_admin()
);
CREATE POLICY "Users can create reviews for own bookings" ON reviews FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM bookings
    WHERE bookings.id = reviews.booking_id
    AND bookings.status = 'completed'
    AND (public.owns_user_resource(bookings.user_id) OR public.is_admin())
  )
);
CREATE POLICY "Admins can manage reviews" ON reviews FOR ALL USING (public.is_admin());

-- Support enquiries: anyone can create, admins can view/manage
CREATE POLICY "Anyone can create support enquiries" ON support_enquiries FOR INSERT WITH CHECK (true);
CREATE POLICY "Admins can view support enquiries" ON support_enquiries FOR SELECT USING (public.is_admin());
CREATE POLICY "Admins can manage support enquiries" ON support_enquiries FOR ALL USING (public.is_admin());

-- ============================================================================
-- FAQ & SETTINGS
-- ============================================================================

-- FAQ topics: public read, admin write
CREATE POLICY "FAQ topics are viewable by everyone" ON faq_topics FOR SELECT USING (true);
CREATE POLICY "Admins can manage FAQ topics" ON faq_topics FOR ALL USING (public.is_admin());

-- FAQ items: public can see published only, admins see all
CREATE POLICY "Published FAQ items are viewable by everyone" ON faq_items FOR SELECT USING (
  is_published = true OR public.is_admin()
);
CREATE POLICY "Admins can manage FAQ items" ON faq_items FOR ALL USING (public.is_admin());

-- Site settings: public read, admin write
CREATE POLICY "Site settings are viewable by everyone" ON site_settings FOR SELECT USING (true);
CREATE POLICY "Admins can manage site settings" ON site_settings FOR ALL USING (public.is_admin());

-- ============================================================================
-- GRANT PERMISSIONS TO AUTHENTICATED USERS
-- ============================================================================

-- Grant usage on all sequences
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO anon;

-- Grant select/insert/update/delete on appropriate tables
GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon;
GRANT INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;

COMMENT ON POLICY "Users are viewable by everyone" ON users IS 'Public profiles are visible to all users';
COMMENT ON POLICY "Published venues are viewable by everyone" ON venues IS 'Only published venues are visible to non-admins';
COMMENT ON POLICY "Admins can manage settlements" ON settlements IS 'Settlements contain internal commercial data, admins only';
