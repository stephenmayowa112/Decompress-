-- Public venue imagery, managed by authenticated administrators.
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
