-- Add admin users to admin_members table
-- This allows them to bypass RLS policies and access all data
-- Run this in your Supabase SQL Editor: https://supabase.com/dashboard/project/YOUR_PROJECT/sql

-- Insert admin members (will only insert if the user exists in auth.users)
-- If the user hasn't signed up yet, this will fail - they need to sign up first

INSERT INTO admin_members (id, email, staff_group)
SELECT 
  au.id,
  au.email,
  'Superuser'::VARCHAR(50)
FROM auth.users au
WHERE au.email IN (
  'stephenmayowa112@gmail.com',
  'onwukavivian9@gmail.com',
  'decompresshub@gmail.com'
)
ON CONFLICT (email) DO NOTHING;

-- Verify the admins were added
SELECT * FROM admin_members;
