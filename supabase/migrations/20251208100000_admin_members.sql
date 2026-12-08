-- Admin members table for CMS access control
CREATE TABLE IF NOT EXISTS public.admin_members (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE public.admin_members ENABLE ROW LEVEL SECURITY;

-- Only admins can view admin_members
CREATE POLICY "Admins can view admin members"
  ON public.admin_members FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR EXISTS (
    SELECT 1 FROM public.admin_members WHERE id = auth.uid()
  ));

-- Seed with current super admin emails from SUPER_ADMIN_EMAILS constant
-- You'll need to get the actual UUID from auth.users for each admin
-- For now, this is a placeholder - run this manually with actual UUIDs:
--
-- INSERT INTO public.admin_members (id, email, name)
-- SELECT id, email, raw_user_meta_data->>'name'
-- FROM auth.users
-- WHERE email IN ('stephen@decompresshub.com', 'admin@decompresshub.com')
-- ON CONFLICT (email) DO NOTHING;

COMMENT ON TABLE public.admin_members IS 'CMS administrators with full venue management access';
