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
