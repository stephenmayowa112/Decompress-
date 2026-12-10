-- Row Level Security (RLS) Policies for Decompress
-- MANUAL APPLICATION VERSION (use this in Supabase SQL Editor)
-- Fixed for direct execution without CLI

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

CREATE OR REPLACE FUNCTION public.link_guest_bookings_to_current_user()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  current_user_id uuid := auth.uid();
  verified_email text;
  linked_count integer;
BEGIN
  IF current_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required to link guest bookings.';
  END IF;

  SELECT lower(btrim(auth_user.email))
  INTO verified_email
  FROM auth.users AS auth_user
  WHERE auth_user.id = current_user_id
    AND COALESCE(auth_user.email_confirmed_at, auth_user.confirmed_at) IS NOT NULL
    AND NULLIF(btrim(auth_user.email), '') IS NOT NULL;

  IF verified_email IS NULL THEN
    RAISE EXCEPTION 'A verified email address is required to link guest bookings.';
  END IF;

  UPDATE public.bookings AS booking
  SET user_id = current_user_id
  WHERE booking.user_id IS NULL
    AND lower(btrim(booking.guest_email)) = verified_email;

  GET DIAGNOSTICS linked_count = ROW_COUNT;
  RETURN linked_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.link_guest_bookings_to_current_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.link_guest_bookings_to_current_user() TO authenticated;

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
