-- ============================================================================
-- REVIEWS & RATINGS SYSTEM
-- Automatic aggregation, moderation, and display
-- ============================================================================

-- ===================
-- 1. ADD REVIEW MODERATION FIELDS
-- ===================

-- Add moderation status to reviews table
DO $$ 
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'reviews' AND column_name = 'moderation_status') THEN
        ALTER TABLE public.reviews 
        ADD COLUMN moderation_status TEXT DEFAULT 'pending' CHECK (moderation_status IN ('pending', 'approved', 'rejected'));
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'reviews' AND column_name = 'moderated_by') THEN
        ALTER TABLE public.reviews 
        ADD COLUMN moderated_by UUID REFERENCES auth.users(id);
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'reviews' AND column_name = 'moderated_at') THEN
        ALTER TABLE public.reviews 
        ADD COLUMN moderated_at TIMESTAMPTZ;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'reviews' AND column_name = 'is_featured') THEN
        ALTER TABLE public.reviews 
        ADD COLUMN is_featured BOOLEAN DEFAULT FALSE;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                   WHERE table_name = 'reviews' AND column_name = 'helpful_count') THEN
        ALTER TABLE public.reviews 
        ADD COLUMN helpful_count INTEGER DEFAULT 0;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_reviews_moderation_status ON public.reviews(moderation_status);
CREATE INDEX IF NOT EXISTS idx_reviews_venue_id_approved ON public.reviews(venue_id, moderation_status) 
    WHERE moderation_status = 'approved';

COMMENT ON COLUMN public.reviews.moderation_status IS 'pending: awaiting review, approved: visible to public, rejected: hidden';
COMMENT ON COLUMN public.reviews.is_featured IS 'Featured reviews shown prominently on venue pages';

-- ===================
-- 2. AUTOMATIC RATING AGGREGATION FUNCTION
-- ===================

CREATE OR REPLACE FUNCTION public.update_venue_rating_aggregate()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Recalculate rating average and count for the venue
  -- Only count approved reviews
  UPDATE public.venues
  SET 
    rating_average = COALESCE(
      (SELECT ROUND(AVG(rating)::numeric, 1)
       FROM public.reviews
       WHERE venue_id = COALESCE(NEW.venue_id, OLD.venue_id)
       AND moderation_status = 'approved'),
      0
    ),
    review_count = COALESCE(
      (SELECT COUNT(*)
       FROM public.reviews
       WHERE venue_id = COALESCE(NEW.venue_id, OLD.venue_id)
       AND moderation_status = 'approved'),
      0
    ),
    updated_at = NOW()
  WHERE id = COALESCE(NEW.venue_id, OLD.venue_id);
  
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- ===================
-- 3. TRIGGERS FOR AUTOMATIC AGGREGATION
-- ===================

DROP TRIGGER IF EXISTS trigger_review_insert_update_venue_rating ON public.reviews;
CREATE TRIGGER trigger_review_insert_update_venue_rating
  AFTER INSERT ON public.reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.update_venue_rating_aggregate();

DROP TRIGGER IF EXISTS trigger_review_update_update_venue_rating ON public.reviews;
CREATE TRIGGER trigger_review_update_update_venue_rating
  AFTER UPDATE OF rating, moderation_status ON public.reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.update_venue_rating_aggregate();

DROP TRIGGER IF EXISTS trigger_review_delete_update_venue_rating ON public.reviews;
CREATE TRIGGER trigger_review_delete_update_venue_rating
  AFTER DELETE ON public.reviews
  FOR EACH ROW
  EXECUTE FUNCTION public.update_venue_rating_aggregate();

-- ===================
-- 4. ADMIN MODERATION RPC FUNCTION
-- ===================

CREATE OR REPLACE FUNCTION public.admin_moderate_review(
  p_review_id UUID,
  p_moderation_status TEXT,
  p_is_featured BOOLEAN DEFAULT NULL
)
RETURNS SETOF public.reviews
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_review public.reviews%ROWTYPE;
BEGIN
  -- Check admin access
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access required';
  END IF;

  -- Validate moderation status
  IF p_moderation_status NOT IN ('pending', 'approved', 'rejected') THEN
    RAISE EXCEPTION 'Invalid moderation status. Must be: pending, approved, or rejected';
  END IF;

  -- Update review
  UPDATE public.reviews
  SET 
    moderation_status = p_moderation_status,
    moderated_by = auth.uid(),
    moderated_at = NOW(),
    is_featured = COALESCE(p_is_featured, is_featured)
  WHERE id = p_review_id
  RETURNING * INTO v_review;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Review not found';
  END IF;

  RETURN NEXT v_review;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_moderate_review(UUID, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_moderate_review(UUID, TEXT, BOOLEAN) TO authenticated;

-- ===================
-- 5. PUBLIC REVIEWS VIEW (ONLY APPROVED)
-- ===================

CREATE OR REPLACE VIEW public.approved_reviews AS
SELECT 
  r.id,
  r.venue_id,
  r.booking_id,
  r.booking_reference,
  r.reviewer_name,
  r.rating,
  r.venue_feedback,
  r.experience_feedback,
  r.is_verified,
  r.is_featured,
  r.helpful_count,
  r.created_at,
  v.name AS venue_name,
  v.slug AS venue_slug
FROM public.reviews r
LEFT JOIN public.venues v ON r.venue_id = v.id
WHERE r.moderation_status = 'approved'
ORDER BY r.is_featured DESC, r.created_at DESC;

-- Grant public read access to approved reviews
GRANT SELECT ON public.approved_reviews TO anon, authenticated;

-- ===================
-- 6. RLS POLICIES FOR REVIEWS
-- ===================

-- Public can view approved reviews
DROP POLICY IF EXISTS "Public can view approved reviews" ON public.reviews;
CREATE POLICY "Public can view approved reviews"
  ON public.reviews FOR SELECT
  USING (moderation_status = 'approved');

-- Admins can view all reviews
DROP POLICY IF EXISTS "Admins can view all reviews" ON public.reviews;
CREATE POLICY "Admins can view all reviews"
  ON public.reviews FOR SELECT
  TO authenticated
  USING (public.is_admin());

-- Admins can update reviews (for moderation)
DROP POLICY IF EXISTS "Admins can update reviews" ON public.reviews;
CREATE POLICY "Admins can update reviews"
  ON public.reviews FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ===================
-- 7. RECALCULATE ALL VENUE RATINGS (ONE-TIME)
-- ===================

DO $$
DECLARE
  v_venue RECORD;
BEGIN
  FOR v_venue IN SELECT id FROM public.venues
  LOOP
    UPDATE public.venues
    SET 
      rating_average = COALESCE(
        (SELECT ROUND(AVG(rating)::numeric, 1)
         FROM public.reviews
         WHERE venue_id = v_venue.id
         AND moderation_status = 'approved'),
        0
      ),
      review_count = COALESCE(
        (SELECT COUNT(*)
         FROM public.reviews
         WHERE venue_id = v_venue.id
         AND moderation_status = 'approved'),
        0
      )
    WHERE id = v_venue.id;
  END LOOP;
END $$;

-- ============================================================================
-- MIGRATION COMPLETE!
-- All existing reviews will be set to 'pending' by default
-- Admins can moderate them via the admin dashboard
-- ============================================================================
