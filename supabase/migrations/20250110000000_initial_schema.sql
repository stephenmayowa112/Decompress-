-- Decompress V1 Database Schema Migration
-- Generated from firebase-blueprint.json
-- PostgreSQL optimized schema with proper indexes, constraints, and triggers

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Enable pg_trgm for fuzzy text search
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ============================================================================
-- USER MANAGEMENT
-- ============================================================================

-- Users table (public profile data)
CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name VARCHAR(120) NOT NULL,
  account_type VARCHAR(20) NOT NULL CHECK (account_type IN ('personal', 'corporate')),
  company_name VARCHAR(160),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT valid_corporate_account CHECK (
    (account_type = 'corporate' AND company_name IS NOT NULL AND company_name != '') OR
    (account_type = 'personal')
  )
);

-- Users private data (PII and preferences)
CREATE TABLE users_private (
  id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  email VARCHAR(160) NOT NULL UNIQUE,
  phone VARCHAR(40),
  google_linked BOOLEAN NOT NULL DEFAULT FALSE,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  promotional_emails_opt_in BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Favourites (saved venues)
CREATE TABLE favourites (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  venue_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, venue_id)
);

-- Wallet (fintech-backed balance mirror)
CREATE TABLE wallets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  balance_minor BIGINT NOT NULL DEFAULT 0 CHECK (balance_minor >= 0),
  currency VARCHAR(10) NOT NULL DEFAULT 'NGN',
  provider_account_ref VARCHAR(120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Wallet transactions
CREATE TABLE wallet_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  wallet_id UUID NOT NULL REFERENCES wallets(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(30) NOT NULL CHECK (type IN ('funding', 'booking_payment', 'refund', 'reversal')),
  amount_minor BIGINT NOT NULL,
  currency VARCHAR(10) NOT NULL DEFAULT 'NGN',
  status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded', 'reversed')),
  provider_reference VARCHAR(120),
  booking_reference VARCHAR(20),
  description VARCHAR(300) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Admin members
CREATE TABLE admin_members (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email VARCHAR(160) NOT NULL UNIQUE,
  staff_group VARCHAR(50) NOT NULL CHECK (staff_group IN ('Operations', 'Finance', 'Content & Support', 'Superuser')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- VENUE DISCOVERY & METADATA
-- ============================================================================

-- Categories
CREATE TABLE categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(100) NOT NULL UNIQUE,
  slug VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(500) NOT NULL,
  icon_name VARCHAR(50),
  display_order INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Locations
CREATE TABLE locations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  city VARCHAR(80) NOT NULL,
  area VARCHAR(80) NOT NULL,
  neighbourhood VARCHAR(100) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(city, area, neighbourhood)
);

-- Facilities
CREATE TABLE facilities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(80) NOT NULL UNIQUE,
  slug VARCHAR(80) NOT NULL UNIQUE,
  applicable_category_slugs TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Experience tags
CREATE TABLE experience_tags (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(80) NOT NULL UNIQUE,
  slug VARCHAR(80) NOT NULL UNIQUE,
  category_slugs TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Venues
CREATE TABLE venues (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(160) NOT NULL,
  slug VARCHAR(160) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  address VARCHAR(300) NOT NULL,
  location_id UUID NOT NULL REFERENCES locations(id),
  city VARCHAR(80) NOT NULL,
  area VARCHAR(80) NOT NULL,
  neighbourhood VARCHAR(100) NOT NULL,
  setting VARCHAR(20) NOT NULL CHECK (setting IN ('indoor', 'outdoor', 'rooftop', 'beachfront')),
  capacity INTEGER NOT NULL CHECK (capacity > 0),
  opening_hours VARCHAR(300),
  budget_min_minor BIGINT NOT NULL CHECK (budget_min_minor >= 0),
  budget_max_minor BIGINT NOT NULL CHECK (budget_max_minor >= budget_min_minor),
  currency VARCHAR(10) NOT NULL DEFAULT 'NGN',
  budget_basis VARCHAR(20) NOT NULL CHECK (budget_basis IN ('per_person', 'per_table', 'total')),
  category_slugs TEXT[] NOT NULL DEFAULT '{}',
  experience_tags TEXT[] NOT NULL DEFAULT '{}',
  facility_slugs TEXT[] NOT NULL DEFAULT '{}',
  occasions TEXT[] NOT NULL DEFAULT '{}',
  booking_types TEXT[] NOT NULL DEFAULT '{}',
  hero_image_url VARCHAR(4000),
  gallery_images TEXT[] NOT NULL DEFAULT '{}',
  confirmed_offer_text VARCHAR(400),
  rating_average DECIMAL(2,1) DEFAULT 0.0 CHECK (rating_average >= 0 AND rating_average <= 5.0),
  review_count INTEGER DEFAULT 0 CHECK (review_count >= 0),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  search_vector tsvector
);

-- Full-text search index on venues
CREATE INDEX venues_search_idx ON venues USING GIN (search_vector);
CREATE INDEX venues_location_id_idx ON venues(location_id);
CREATE INDEX venues_is_published_idx ON venues(is_published) WHERE is_published = TRUE;
CREATE INDEX venues_is_featured_idx ON venues(is_featured) WHERE is_featured = TRUE;
CREATE INDEX venues_rating_idx ON venues(rating_average DESC);

-- ============================================================================
-- BOOKING & PAYMENTS
-- ============================================================================

-- Bookings
CREATE TABLE bookings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reference VARCHAR(20) NOT NULL UNIQUE,
  status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'approved', 'unavailable', 'confirmed', 'completed', 'cancelled')),
  venue_id UUID NOT NULL REFERENCES venues(id),
  venue_name VARCHAR(160) NOT NULL,
  venue_slug VARCHAR(160) NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  guest_name VARCHAR(120) NOT NULL,
  guest_email VARCHAR(160) NOT NULL,
  guest_phone VARCHAR(40) NOT NULL,
  event_date DATE NOT NULL,
  preferred_time VARCHAR(20) NOT NULL,
  guest_count INTEGER NOT NULL CHECK (guest_count > 0),
  occasion VARCHAR(120) NOT NULL,
  booking_type VARCHAR(20) NOT NULL CHECK (booking_type IN ('table', 'group', 'private_hire')),
  special_requests TEXT,
  event_service_level VARCHAR(80),
  selected_add_on_ids TEXT[] NOT NULL DEFAULT '{}',
  amount_due_minor BIGINT,
  currency VARCHAR(10) NOT NULL DEFAULT 'NGN',
  cancellation_reason VARCHAR(500),
  review_token VARCHAR(80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX bookings_reference_idx ON bookings(reference);
CREATE INDEX bookings_user_id_idx ON bookings(user_id);
CREATE INDEX bookings_guest_email_idx ON bookings(guest_email);
CREATE INDEX bookings_status_idx ON bookings(status);
CREATE INDEX bookings_venue_id_idx ON bookings(venue_id);
CREATE INDEX bookings_event_date_idx ON bookings(event_date);

-- Booking status history (audit trail)
CREATE TABLE booking_status_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  from_status VARCHAR(30),
  to_status VARCHAR(30) NOT NULL,
  actor VARCHAR(160) NOT NULL,
  note VARCHAR(500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX booking_status_history_booking_id_idx ON booking_status_history(booking_id);

-- Payments
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  booking_reference VARCHAR(20) NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  provider VARCHAR(60) NOT NULL,
  provider_reference VARCHAR(120) NOT NULL UNIQUE,
  amount_minor BIGINT NOT NULL CHECK (amount_minor > 0),
  currency VARCHAR(10) NOT NULL DEFAULT 'NGN',
  status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'succeeded', 'failed', 'refunded', 'reversed')),
  method VARCHAR(30) NOT NULL CHECK (method IN ('guest_checkout_link', 'wallet', 'card_sandbox')),
  guest_pay_token VARCHAR(80),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX payments_booking_id_idx ON payments(booking_id);
CREATE INDEX payments_provider_reference_idx ON payments(provider_reference);
CREATE INDEX payments_guest_pay_token_idx ON payments(guest_pay_token) WHERE guest_pay_token IS NOT NULL;

-- Invoices
CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id UUID NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  booking_reference VARCHAR(20) NOT NULL,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  invoice_number VARCHAR(40) NOT NULL UNIQUE,
  venue_name VARCHAR(160) NOT NULL,
  event_date DATE NOT NULL,
  customer_name VARCHAR(120) NOT NULL,
  customer_email VARCHAR(160) NOT NULL,
  company_name VARCHAR(160),
  line_items JSONB NOT NULL DEFAULT '[]',
  discount_or_fee_minor BIGINT DEFAULT 0,
  amount_paid_minor BIGINT NOT NULL CHECK (amount_paid_minor > 0),
  currency VARCHAR(10) NOT NULL DEFAULT 'NGN',
  status VARCHAR(20) NOT NULL CHECK (status IN ('paid', 'refunded')),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX invoices_booking_id_idx ON invoices(booking_id);
CREATE INDEX invoices_invoice_number_idx ON invoices(invoice_number);

-- Settlements (admin-only commercial reconciliation)
CREATE TABLE settlements (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id UUID NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  booking_reference VARCHAR(20) NOT NULL,
  customer_amount_received_minor BIGINT NOT NULL DEFAULT 0,
  venue_bill_amount_minor BIGINT NOT NULL DEFAULT 0,
  venue_bill_file_name VARCHAR(200),
  agreed_discount_minor BIGINT NOT NULL DEFAULT 0,
  decompress_share_minor BIGINT NOT NULL DEFAULT 0,
  amount_payable_to_venue_minor BIGINT NOT NULL DEFAULT 0,
  amount_retained_minor BIGINT NOT NULL DEFAULT 0,
  currency VARCHAR(10) NOT NULL DEFAULT 'NGN',
  settlement_status VARCHAR(20) NOT NULL DEFAULT 'unreconciled' CHECK (settlement_status IN ('unreconciled', 'pending_payout', 'settled', 'disputed')),
  settled_at TIMESTAMPTZ,
  updated_by VARCHAR(160) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX settlements_booking_id_idx ON settlements(booking_id);
CREATE INDEX settlements_status_idx ON settlements(settlement_status);

-- ============================================================================
-- EVENT PLANNING & ADD-ONS
-- ============================================================================

-- Event planning requests
CREATE TABLE event_planning_requests (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reference VARCHAR(20) NOT NULL UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  guest_name VARCHAR(120) NOT NULL,
  guest_email VARCHAR(160) NOT NULL,
  guest_phone VARCHAR(40) NOT NULL,
  service_level VARCHAR(80) NOT NULL CHECK (service_level IN ('event_planning_assistance', 'on_the_day_coordination', 'full_planning_and_coordination')),
  occasion VARCHAR(120) NOT NULL,
  event_date DATE NOT NULL,
  location VARCHAR(160) NOT NULL,
  guest_count INTEGER NOT NULL CHECK (guest_count > 0),
  budget_minor BIGINT NOT NULL CHECK (budget_minor >= 0),
  currency VARCHAR(10) NOT NULL DEFAULT 'NGN',
  assistance_needed TEXT NOT NULL,
  selected_add_on_ids TEXT[] NOT NULL DEFAULT '{}',
  status VARCHAR(20) NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_discussion', 'quoted', 'accepted', 'in_progress', 'completed', 'declined')),
  quoted_amount_minor BIGINT,
  notes TEXT,
  linked_booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX event_planning_requests_reference_idx ON event_planning_requests(reference);
CREATE INDEX event_planning_requests_user_id_idx ON event_planning_requests(user_id);
CREATE INDEX event_planning_requests_status_idx ON event_planning_requests(status);

-- Add-ons
CREATE TABLE add_ons (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  type VARCHAR(100) NOT NULL,
  name VARCHAR(120) NOT NULL UNIQUE,
  description VARCHAR(500) NOT NULL,
  fixed_price_minor BIGINT,
  currency VARCHAR(10) NOT NULL DEFAULT 'NGN',
  is_optional_fixed_price BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- REVIEWS & SUPPORT
-- ============================================================================

-- Reviews (verified, tied to completed bookings)
CREATE TABLE reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id UUID NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  booking_reference VARCHAR(20) NOT NULL,
  venue_id UUID NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  venue_name VARCHAR(160) NOT NULL,
  reviewer_name VARCHAR(120) NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  venue_feedback TEXT,
  experience_feedback TEXT,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX reviews_venue_id_idx ON reviews(venue_id);
CREATE INDEX reviews_booking_id_idx ON reviews(booking_id);
CREATE INDEX reviews_is_hidden_idx ON reviews(is_hidden) WHERE is_hidden = FALSE;

-- Support enquiries
CREATE TABLE support_enquiries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL,
  phone VARCHAR(40),
  booking_reference VARCHAR(30),
  message TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX support_enquiries_status_idx ON support_enquiries(status);
CREATE INDEX support_enquiries_booking_reference_idx ON support_enquiries(booking_reference) WHERE booking_reference IS NOT NULL;

-- ============================================================================
-- FAQ & SETTINGS
-- ============================================================================

-- FAQ topics
CREATE TABLE faq_topics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title VARCHAR(120) NOT NULL UNIQUE,
  slug VARCHAR(120) NOT NULL UNIQUE,
  display_order INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- FAQ items
CREATE TABLE faq_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  topic_id UUID NOT NULL REFERENCES faq_topics(id) ON DELETE CASCADE,
  topic_slug VARCHAR(120) NOT NULL,
  question VARCHAR(300) NOT NULL,
  answer TEXT NOT NULL,
  display_order INTEGER NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  requires_policy_confirmation BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX faq_items_topic_id_idx ON faq_items(topic_id);
CREATE INDEX faq_items_is_published_idx ON faq_items(is_published) WHERE is_published = TRUE;

-- Site settings (singleton table)
CREATE TABLE site_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  support_email VARCHAR(160) NOT NULL,
  support_phone VARCHAR(60) NOT NULL,
  support_hours VARCHAR(160) NOT NULL,
  guest_payment_mode VARCHAR(20) NOT NULL DEFAULT 'guest_checkout' CHECK (guest_payment_mode IN ('guest_checkout', 'wallet_only')),
  wallet_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  default_currency VARCHAR(10) NOT NULL DEFAULT 'NGN',
  default_timezone VARCHAR(64) NOT NULL DEFAULT 'Africa/Lagos',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT only_one_site_settings CHECK (id = uuid_generate_v4())
);

-- ============================================================================
-- TRIGGERS & FUNCTIONS
-- ============================================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at trigger to relevant tables
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_users_private_updated_at BEFORE UPDATE ON users_private FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_wallets_updated_at BEFORE UPDATE ON wallets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_venues_updated_at BEFORE UPDATE ON venues FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_bookings_updated_at BEFORE UPDATE ON bookings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_payments_updated_at BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_event_planning_requests_updated_at BEFORE UPDATE ON event_planning_requests FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_support_enquiries_updated_at BEFORE UPDATE ON support_enquiries FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_faq_items_updated_at BEFORE UPDATE ON faq_items FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_site_settings_updated_at BEFORE UPDATE ON site_settings FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_settlements_updated_at BEFORE UPDATE ON settlements FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to update venue search vector
CREATE OR REPLACE FUNCTION update_venue_search_vector()
RETURNS TRIGGER AS $$
BEGIN
  NEW.search_vector := 
    setweight(to_tsvector('english', COALESCE(NEW.name, '')), 'A') ||
    setweight(to_tsvector('english', COALESCE(NEW.description, '')), 'B') ||
    setweight(to_tsvector('english', COALESCE(array_to_string(NEW.experience_tags, ' '), '')), 'C') ||
    setweight(to_tsvector('english', COALESCE(array_to_string(NEW.category_slugs, ' '), '')), 'D');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_venue_search_vector_trigger
BEFORE INSERT OR UPDATE ON venues
FOR EACH ROW EXECUTE FUNCTION update_venue_search_vector();

-- Function to log booking status changes
CREATE OR REPLACE FUNCTION log_booking_status_change()
RETURNS TRIGGER AS $$
BEGIN
  IF (TG_OP = 'UPDATE' AND OLD.status IS DISTINCT FROM NEW.status) THEN
    INSERT INTO booking_status_history (booking_id, from_status, to_status, actor, note, created_at)
    VALUES (
      NEW.id,
      OLD.status,
      NEW.status,
      COALESCE(current_setting('app.current_user_email', TRUE), 'system'),
      'Status changed',
      NOW()
    );
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER log_booking_status_change_trigger
AFTER UPDATE ON bookings
FOR EACH ROW EXECUTE FUNCTION log_booking_status_change();

-- Function to update venue rating when review is added/updated/deleted
CREATE OR REPLACE FUNCTION update_venue_rating()
RETURNS TRIGGER AS $$
DECLARE
  v_venue_id UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_venue_id := OLD.venue_id;
  ELSE
    v_venue_id := NEW.venue_id;
  END IF;

  UPDATE venues
  SET 
    rating_average = COALESCE((
      SELECT ROUND(AVG(rating)::numeric, 1)
      FROM reviews
      WHERE venue_id = v_venue_id AND is_hidden = FALSE
    ), 0),
    review_count = (
      SELECT COUNT(*)
      FROM reviews
      WHERE venue_id = v_venue_id AND is_hidden = FALSE
    )
  WHERE id = v_venue_id;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_venue_rating_trigger
AFTER INSERT OR UPDATE OR DELETE ON reviews
FOR EACH ROW EXECUTE FUNCTION update_venue_rating();

-- ============================================================================
-- INDEXES FOR PERFORMANCE
-- ============================================================================

-- Additional performance indexes
CREATE INDEX users_created_at_idx ON users(created_at DESC);
CREATE INDEX bookings_created_at_idx ON bookings(created_at DESC);
CREATE INDEX payments_created_at_idx ON payments(created_at DESC);
CREATE INDEX wallet_transactions_wallet_id_idx ON wallet_transactions(wallet_id);
CREATE INDEX wallet_transactions_created_at_idx ON wallet_transactions(created_at DESC);
CREATE INDEX favourites_user_id_idx ON favourites(user_id);
CREATE INDEX favourites_venue_id_idx ON favourites(venue_id);

COMMENT ON TABLE users IS 'Public user profiles (personal and corporate accounts)';
COMMENT ON TABLE users_private IS 'Private PII and notification preferences';
COMMENT ON TABLE venues IS 'Social experience venues with Budget Ranges and facilities';
COMMENT ON TABLE bookings IS 'Concierge booking requests (guest and member)';
COMMENT ON TABLE reviews IS 'Verified reviews tied to completed bookings';
COMMENT ON TABLE site_settings IS 'Global platform configuration (singleton)';
