-- Verify admin access for all three admin accounts
-- Run this in Supabase SQL Editor to diagnose the admin access issue

-- Check which admins are in the admin_members table
SELECT 
  am.id,
  am.email,
  am.staff_group,
  au.email_confirmed_at,
  au.last_sign_in_at
FROM admin_members am
LEFT JOIN auth.users au ON au.id = am.id
ORDER BY am.email;

-- Expected: 3 rows showing all three admin emails

-- Check if the is_admin() function works for current user
-- (Run this AFTER signing in as each admin)
SELECT public.is_admin() as am_i_admin;

-- Expected: true when signed in as admin, false otherwise

-- Check bookings visibility for admins
-- This should return ALL bookings if you're signed in as admin
SELECT 
  id,
  reference,
  guest_name,
  guest_email,
  status,
  created_at
FROM bookings
ORDER BY created_at DESC
LIMIT 10;

-- If you see bookings here but not in the app, the issue is in the frontend
-- If you see NO bookings here, the RLS policy is blocking you

-- Debug: Check RLS policies on bookings table
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'bookings';

-- This shows all RLS policies on the bookings table
