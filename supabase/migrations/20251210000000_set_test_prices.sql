-- Set all venue prices to ₦1 for live payment testing
-- This updates all 20 existing venues to have minimum and maximum budget of ₦1.00

UPDATE public.venues
SET 
  budget_range_min_minor = 100,  -- ₦1.00 in kobo (minor units)
  budget_range_max_minor = 100,  -- ₦1.00 in kobo (minor units)
  updated_at = NOW()
WHERE 
  budget_range_min_minor IS NOT NULL;

-- Verify the update
SELECT 
  name, 
  budget_range_min_minor, 
  budget_range_max_minor,
  CONCAT('₦', CAST(budget_range_min_minor / 100.0 AS DECIMAL(10,2)), ' - ₦', CAST(budget_range_max_minor / 100.0 AS DECIMAL(10,2))) as display_range
FROM public.venues
ORDER BY name
LIMIT 5;

COMMENT ON TABLE public.venues IS 'All venues updated to ₦1 budget range for live payment testing';
