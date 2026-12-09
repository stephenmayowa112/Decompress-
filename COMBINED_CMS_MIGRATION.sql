-- ============================================================================
-- DECOMPRESS CMS MIGRATION - COMPLETE SETUP
-- Run this once in Supabase Dashboard > SQL Editor
-- ============================================================================

-- ===================
-- 1. ADMIN MEMBERS TABLE
-- ===================

CREATE TABLE IF NOT EXISTS public.admin_members (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.admin_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can view admin members" ON public.admin_members;
CREATE POLICY "Admins can view admin members"
  ON public.admin_members FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR EXISTS (
    SELECT 1 FROM public.admin_members WHERE id = auth.uid()
  ));

COMMENT ON TABLE public.admin_members IS 'CMS administrators with full venue management access';

-- ===================
-- 2. VENUE IMAGES STORAGE
-- ===================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'venue-images',
  'venue-images',
  TRUE,
  8388608,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ===================
-- 3. ADMIN CHECK FUNCTION
-- ===================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_members
    WHERE id = auth.uid()
  )
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- ===================
-- 4. STORAGE POLICIES
-- ===================

DROP POLICY IF EXISTS "Public can view venue images" ON storage.objects;
CREATE POLICY "Public can view venue images"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'venue-images');

DROP POLICY IF EXISTS "Admins can upload venue images" ON storage.objects;
CREATE POLICY "Admins can upload venue images"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'venue-images' AND public.is_admin());

DROP POLICY IF EXISTS "Admins can update venue images" ON storage.objects;
CREATE POLICY "Admins can update venue images"
  ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'venue-images' AND public.is_admin())
  WITH CHECK (bucket_id = 'venue-images' AND public.is_admin());

DROP POLICY IF EXISTS "Admins can delete venue images" ON storage.objects;
CREATE POLICY "Admins can delete venue images"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'venue-images' AND public.is_admin());

-- ===================
-- 5. LOCATION SAVE FUNCTION
-- ===================

CREATE OR REPLACE FUNCTION public.admin_save_location(
  p_location_id UUID,
  p_city VARCHAR,
  p_area VARCHAR,
  p_neighbourhood VARCHAR
)
RETURNS SETOF public.locations
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_location public.locations%ROWTYPE;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access required';
  END IF;

  IF BTRIM(COALESCE(p_city, '')) = ''
     OR BTRIM(COALESCE(p_area, '')) = ''
     OR BTRIM(COALESCE(p_neighbourhood, '')) = '' THEN
    RAISE EXCEPTION 'City, area, and neighbourhood are required';
  END IF;

  IF p_location_id IS NOT NULL THEN
    UPDATE public.locations
    SET city = BTRIM(p_city),
        area = BTRIM(p_area),
        neighbourhood = BTRIM(p_neighbourhood)
    WHERE id = p_location_id
    RETURNING * INTO v_location;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Location not found';
    END IF;
  ELSE
    INSERT INTO public.locations (city, area, neighbourhood)
    VALUES (BTRIM(p_city), BTRIM(p_area), BTRIM(p_neighbourhood))
    ON CONFLICT (city, area, neighbourhood) DO UPDATE
      SET city = EXCLUDED.city
    RETURNING * INTO v_location;
  END IF;

  UPDATE public.venues
  SET city = v_location.city,
      area = v_location.area,
      neighbourhood = v_location.neighbourhood,
      updated_at = NOW()
  WHERE location_id = v_location.id;

  RETURN NEXT v_location;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_save_location(UUID, VARCHAR, VARCHAR, VARCHAR) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_save_location(UUID, VARCHAR, VARCHAR, VARCHAR) TO authenticated;

-- ===================
-- 6. ADD YOUR ADMIN USER
-- ===================
-- Replace 'your-admin-email@domain.com' with your actual admin email
-- Then uncomment and run:

-- INSERT INTO public.admin_members (id, email, name)
-- SELECT id, email, raw_user_meta_data->>'name'
-- FROM auth.users
-- WHERE email = 'your-admin-email@domain.com'
-- ON CONFLICT (email) DO NOTHING;

-- ============================================================================
-- MIGRATION COMPLETE!
-- ============================================================================
