# Phase 3 Migration Review: DecompressContext.tsx Firestore → Supabase

## Overview
Review of the migration from Firebase Firestore to Supabase PostgreSQL for `src/context/DecompressContext.tsx`.

## Critical Blockers

### 1. **Snake_case / camelCase Schema Mismatch**
**Location:** All data operations in `src/lib/supabase/data.ts` and `src/context/DecompressContext.tsx`

**Issue:** The PostgreSQL database schema uses snake_case column names (`user_id`, `created_at`, `venue_id`, `guest_name`, etc.), but the TypeScript domain types use camelCase (`userId`, `createdAtUtc`, `venueId`, `guestName`, etc.). The Supabase data layer does not perform any case transformation.

**Evidence:**
- Database schema (line 2 in migration SQL):
  ```sql
  CREATE TABLE bookings (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id),
    venue_id UUID NOT NULL,
    venue_name VARCHAR(160),
    guest_email VARCHAR(160),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ...
  ```

- TypeScript interface (`src/types/domain.ts`):
  ```typescript
  export interface Booking {
    id: string;
    userId?: string | null;
    venueId: string;
    venueName: string;
    guestEmail: string;
    createdAtUtc: string;
    ...
  ```

- Data layer returns without transformation (`src/lib/supabase/data.ts:244`):
  ```typescript
  return data as Booking;
  ```

**Consequence:** 
- **Insert operations will fail**: When creating bookings, payments, invoices, etc., the database will reject camelCase field names like `userId`, `venueId`, `createdAtUtc` because they don't match the schema's `user_id`, `venue_id`, `created_at`.
- **Read operations will return mismatched data**: Data fetched from Supabase will have snake_case keys that don't match TypeScript interface properties, causing undefined values when accessed.
- **Example failure path:** Line 1349 in DecompressContext.tsx calls `SupabaseData.createBooking(booking)` where `booking` has `userId`, but the database expects `user_id`.

**Correction Required:** 
Add case transformation layer in the Supabase data helpers. Options:
1. Transform camelCase → snake_case before inserts/updates
2. Transform snake_case → camelCase after selects
3. Use a library like `humps` for automatic transformation
4. Update database schema to use camelCase (not recommended for PostgreSQL)

### 2. **Type Safety Violation in Create Operations**
**Location:** Multiple locations in `src/context/DecompressContext.tsx`

**Issue:** Objects with `id`, `createdAtUtc`, and other fields are passed to data layer functions expecting `Omit<T, 'id' | 'created_at' | 'updated_at'>`, using type assertions to bypass TypeScript's type checking.

**Evidence:**
- Line 1349: `await SupabaseData.createBooking(stripUndefined({ ...booking }) as Omit<Booking, 'id' | 'created_at' | 'updated_at'>);`
  - `booking` object includes `id: bookingId` and `createdAtUtc: nowIso` (line 1309-1337)
  - The type assertion claims these fields are omitted, but they're still present at runtime

- Similar patterns at lines:
  - 1380 (createEventPlanningRequest)
  - 1491 (createPayment)
  - 1702 (createInvoice)
  - 1778 (createEventPlanningRequest)
  - 1896, 1957 (createWalletTransaction)
  - 2028 (createReview)
  - 2100 (createSupportEnquiry)

**Consequence:** 
- The runtime object contains fields that the type system claims are absent
- If database schema expects auto-generated IDs, passing explicit IDs could conflict
- Supabase may accept or reject the extra fields depending on configuration
- Type safety is compromised, making future refactoring error-prone

**Correction Required:**
Either:
1. Remove `id` and timestamp fields from objects before passing to create functions:
   ```typescript
   const { id, createdAtUtc, ...bookingData } = booking;
   await SupabaseData.createBooking(bookingData);
   ```
2. Update data layer signatures to accept full objects with optional `id`:
   ```typescript
   export async function createBooking(booking: Omit<Booking, 'created_at' | 'updated_at'> & { id?: string })
   ```

### 3. **Missing Field Name Mapping for Date Column**
**Location:** `src/context/DecompressContext.tsx` booking creation (line 1319)

**Issue:** The Booking interface uses `date: string` but the database schema has `event_date DATE NOT NULL`.

**Evidence:**
- TypeScript: `date: input.date` (line 1319)
- Database: `event_date DATE NOT NULL`

**Consequence:** Insert will fail because field name `date` doesn't exist in bookings table.

**Correction Required:** Transform `date` ↔ `event_date` in the data layer, or update the domain type to match.

## Non-Blocking Issues

### 4. **Incomplete Migration - Missing Update Functions**
**Location:** Lines 1734, 2048, 2062, 2074, 2118, 2140

**Issue:** Several operations note that update functions aren't yet in the data layer:
- Settlements (line 1734: "TODO: Add settlements table support")
- Review toggle hidden (line 2048: "TODO: Add updateReview helper")
- FAQ CRUD (lines 2062, 2074: "TODO: Add FAQ update/create helpers")
- Support enquiry status update (line 2118: "TODO: Add updateSupportEnquiry helper")
- Site settings update (line 2140: "TODO: Add updateSiteSettings helper")
- Venue save (line 2140: "TODO: Add venue update/create helpers")

**Consequence:** These operations remain local-only and won't persist to Supabase. Admin functions for settlements, FAQ management, and venue management are non-functional for data persistence.

**Correction Required:** Complete the data layer by adding:
- `createSettlement`, `updateSettlement`
- `updateReview`
- `createFAQItem`, `updateFAQItem`
- `updateSupportEnquiry`
- `updateSiteSettings`
- `createVenue`, `updateVenue`

### 5. **Booking History Not Migrated**
**Location:** Lines 1343-1344, removed booking history persistence

**Issue:** Booking status history entries are created locally but not persisted to Supabase. The old Firestore code saved to subcollection `bookings/{id}/history/{historyId}`.

**Evidence:** 
- Line 1343 creates `historyEntry` but no Supabase call to persist it
- Comment at line 1744: "Note: Settlements table not yet added" suggests history table also not ready

**Consequence:** Booking status change audit trail is lost on page refresh. Compliance and debugging capabilities are degraded.

**Correction Required:** Add `booking_history` table and `createBookingHistory` function to persist audit trail.

### 6. **Email Logs Not Migrated**
**Location:** Line 806-807 (removed emailLogs hydration)

**Issue:** The admin-only email logs collection is no longer loaded from Supabase.

**Evidence:** Firestore code loaded `emailLogs` collection (removed), no Supabase equivalent added.

**Consequence:** Email notification tracking for admin is unavailable.

**Correction Required:** Add `email_logs` table and query functions if email audit trail is needed.

## Verification Status

✅ All Firestore imports removed  
✅ Supabase data helpers imported  
✅ Favourites operations migrated  
✅ Wallet operations migrated  
✅ Booking operations migrated  
✅ Payment operations migrated  
✅ Invoice operations migrated  
✅ Event planning operations migrated  
✅ Review operations migrated  
✅ Support enquiry operations migrated  
✅ Local storage fallback preserved  
✅ Manual `where('userId', '==')` filters removed (RLS handles it)  
✅ TypeScript compiles without errors  
❌ **Snake_case/camelCase mismatch will cause runtime failures**  
❌ **Type assertions bypass safety checks**  
❌ **Field name mismatch: `date` vs `event_date`**  
⚠️ Incomplete: settlements, FAQ updates, venue updates, booking history

## Recommendation

**CHANGES_REQUESTED** - Three critical blockers must be fixed before the migration can function:

1. **Add case transformation layer** to convert between TypeScript camelCase and PostgreSQL snake_case
2. **Fix type safety violations** by properly excluding ID and timestamp fields or accepting them explicitly
3. **Map `date` field to `event_date`** in bookings table operations

The non-blocking issues (4-6) should be addressed to restore full feature parity, but they don't prevent basic operation since those features remain local-only.
