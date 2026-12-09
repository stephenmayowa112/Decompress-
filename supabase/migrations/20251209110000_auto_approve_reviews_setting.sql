-- Add auto_approve_verified_reviews setting to site_settings table

DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_name = 'site_settings' 
        AND column_name = 'auto_approve_verified_reviews'
    ) THEN
        ALTER TABLE public.site_settings 
        ADD COLUMN auto_approve_verified_reviews BOOLEAN DEFAULT TRUE;
        
        COMMENT ON COLUMN public.site_settings.auto_approve_verified_reviews IS 
        'When enabled, reviews from verified bookings are automatically approved. Admins can still manually reject any review.';
    END IF;
END $$;

-- Set default value for existing row if exists
UPDATE public.site_settings 
SET auto_approve_verified_reviews = TRUE 
WHERE auto_approve_verified_reviews IS NULL;
