# Production Database Seed Instructions

## 🚨 URGENT: Fix Guest Booking UUID Error

Your production database is empty. Guest bookings fail because venues don't exist in Supabase.

---

## Step 1: Run SQL Seed Script

1. **Go to Supabase SQL Editor:**
   - https://supabase.com/dashboard/project/swgkmjfcrlxztvvzngwa/sql/new

2. **Copy the seed script:**
   - Open: `Decompress-/supabase/seed_production_data.sql`
   - Copy ALL contents (793 lines)

3. **Paste and RUN in Supabase SQL Editor**
   - Click the green **RUN** button

4. **Verify the data was inserted:**
   ```sql
   -- Run this query to check counts
   SELECT 'categories' as table_name, COUNT(*) as count FROM categories
   UNION ALL
   SELECT 'locations', COUNT(*) FROM locations
   UNION ALL
   SELECT 'facilities', COUNT(*) FROM facilities
   UNION ALL
   SELECT 'experience_tags', COUNT(*) FROM experience_tags
   UNION ALL
   SELECT 'venues', COUNT(*) FROM venues
   UNION ALL
   SELECT 'add_ons', COUNT(*) FROM add_ons;
   ```

   **Expected Results:**
   - categories: 7
   - locations: 8
   - facilities: 10
   - experience_tags: 14
   - venues: 20
   - add_ons: 4

---

## Step 2: Get Venue UUIDs

After seeding, run this query to see the actual venue IDs generated:

```sql
SELECT id, slug, name 
FROM venues 
ORDER BY name;
```

**Example Output:**
```
id                                   | slug                                      | name
-------------------------------------|-------------------------------------------|--------------------------------
a1b2c3d4-e5f6-7890-abcd-ef1234567890 | casa-marina-kitchen-salsa-social          | Casa Marina Kitchen & Salsa Social
b2c3d4e5-f6a7-8901-bcde-f12345678901 | zobo-and-ember-contemporary-grill         | Zobo & Ember Contemporary Grill
...
```

**Save these UUIDs!** You'll need to map them to your frontend.

---

## Step 3: Fix Frontend to Use Real UUIDs

You have **two options**:

### Option A: Dynamic Venue Loading (RECOMMENDED)
Update your booking form to fetch venues from Supabase dynamically instead of using hardcoded IDs.

**Benefits:**
- Always uses correct UUIDs
- No manual mapping needed
- Works automatically in dev/staging/prod

### Option B: Manual UUID Mapping
Create a mapping file that maps old custom IDs to new Supabase UUIDs.

**Example:**
```typescript
// venue-id-map.ts
export const VENUE_ID_MAP: Record<string, string> = {
  'ven_casa_marina_salsa': 'a1b2c3d4-e5f6-7890-abcd-ef1234567890',
  'ven_zobo_ember_grill': 'b2c3d4e5-f6a7-8901-bcde-f12345678901',
  // ... map all 20 venues
};
```

---

## Step 4: Test Guest Booking

After seeding and updating frontend:

1. Go to: https://decompresshub.com
2. Browse venues (should now load from database)
3. Create a test guest booking
4. Check console - should see:
   - ✅ `[submitBookingRequest] Booking created successfully in Supabase`
   - ✅ `Booking created: { id: "...", reference: "DCP-..." }`

5. Check admin dashboard:
   - Sign in as admin: `decompresshub@gmail.com`
   - Should see the test booking in the list

---

## What This Fixes

✅ **Venues table populated** - 20 Lagos venues with valid UUIDs
✅ **Categories, locations, facilities** - All discovery/filtering data
✅ **Guest bookings save to database** - No more UUID errors
✅ **Admin dashboard shows all bookings** - From Supabase, not local storage
✅ **Production ready** - Real users can book venues

---

## Troubleshooting

### If seed script fails:
- Check error message for specific table/constraint
- Tables might already have data - check with `SELECT COUNT(*) FROM venues;`
- If tables have data, skip to Step 2

### If bookings still fail:
- Check console for exact error
- Verify venue UUIDs exist: `SELECT id FROM venues WHERE slug = 'zobo-and-ember-contemporary-grill';`
- Check if frontend is sending the correct venue UUID

### If admin dashboard empty:
- Check if bookings exist: `SELECT COUNT(*) FROM bookings;`
- Check if admin can query bookings (RLS policy): `SELECT * FROM bookings LIMIT 5;`

---

## Next Steps After Seeding

1. Test guest booking flow end-to-end
2. Update QC checklist document
3. Continue production testing
4. Consider adding more venues/data as needed

---

**Need help?** Check the error logs in:
- Browser console (F12)
- Supabase Logs: https://supabase.com/dashboard/project/swgkmjfcrlxztvvzngwa/logs/explorer
