# Phase 3: Data Operations Migration Plan

## Overview
Migrate all Firestore data operations to Supabase PostgreSQL queries while maintaining functionality.

## Current State
- ✅ Phase 1: Database schema (21 tables) + RLS policies deployed
- ✅ Phase 2: Authentication migrated to Supabase Auth
- ⏳ Phase 3: Data operations still using Firebase Firestore
- ⏳ Phase 4: Testing and cleanup

## Firebase Collections Currently in Use

### User Data (Subcollections - needs restructuring)
1. **favourites** (`users/{userId}/favourites`)
   - Operations: getDocs with where clause
   - Migration: Query `favourites` table with userId filter

2. **wallet** (`users/{userId}/wallet/primary`)
   - Operations: getDoc, setDoc
   - Migration: Query `wallets` table, upsert for primary wallet

3. **walletTransactions** (`users/{userId}/walletTransactions`)
   - Operations: getDocs with where clause
   - Migration: Query `wallet_transactions` table with userId filter

### Main Collections
4. **bookings**
   - Operations: getDocs (all for admin, filtered by userId for users), updateDoc
   - Migration: Query `bookings` table with RLS policies handling access

5. **payments**
   - Operations: getDocs (all for admin, filtered by userId for users)
   - Migration: Query `payments` table with RLS

6. **invoices**
   - Operations: getDocs (all for admin, filtered by userId for users)
   - Migration: Query `invoices` table with RLS

7. **eventPlanningRequests**
   - Operations: getDocs (all for admin, filtered by userId for users)
   - Migration: Query `event_planning_requests` table with RLS

8. **reviews**
   - Operations: getDocs (all for admin, filtered by userId for users)
   - Migration: Query `reviews` table with RLS

9. **supportEnquiries**
   - Operations: getDocs (likely admin only)
   - Migration: Query `support_enquiries` table with RLS

### Write Operations Needed
- Create booking
- Update booking status
- Create payment
- Create invoice
- Create wallet transaction
- Add/remove favourites
- Create event planning request
- Create support enquiry
- Create review

## Migration Strategy

### Approach: Create Supabase Data Layer
1. Create `src/lib/supabase/data.ts` with query helpers
2. Update `DecompressContext.tsx` to use Supabase queries
3. Keep Firebase imports temporarily for gradual migration
4. Test each data operation before removing Firebase code
5. Remove Firebase dependencies in Phase 4

### Key Differences: Firebase vs Supabase

| Firebase Firestore | Supabase PostgreSQL |
|-------------------|---------------------|
| Subcollections (`users/{id}/favourites`) | Foreign key relations (`favourites.user_id`) |
| `getDocs(query(...))` | `supabase.from('table').select()` |
| `getDoc(doc(...))` | `supabase.from('table').select().eq('id', x).single()` |
| `setDoc(doc(...), data)` | `supabase.from('table').upsert(data)` |
| `updateDoc(doc(...), data)` | `supabase.from('table').update(data).eq('id', x)` |
| `deleteDoc(doc(...))` | `supabase.from('table').delete().eq('id', x)` |
| `where('field', '==', value)` | `.eq('field', value)` |
| Auto-merge with client cache | Explicit state updates |
| RLS via Security Rules | RLS via PostgreSQL policies (already deployed) |

### Admin vs User Access
- Firebase: Manual `where('userId', '==', userId)` filtering
- Supabase: RLS policies automatically filter based on `auth.uid()`
- Admin queries: Call with service role client OR use `is_admin()` RLS helper

## Implementation Steps

### Step 1: Create Supabase Data Helpers
Create `src/lib/supabase/data.ts` with CRUD operations for:
- Favourites
- Wallets & Transactions
- Bookings
- Payments
- Invoices
- Event Planning Requests
- Reviews
- Support Enquiries

### Step 2: Update DecompressContext.tsx
Replace Firebase operations with Supabase queries in:
- `syncRemoteProfile()` - Load user data
- `addToFavourites()` / `removeFromFavourites()`
- `createBookingRequest()`
- `createEventPlanningRequest()`
- `submitReview()`
- `submitSupportEnquiry()`
- Wallet operations

### Step 3: Testing
- Test as regular user (RLS filtering)
- Test as admin user (full access)
- Verify data consistency
- Test offline behavior (if needed)

### Step 4: Phase 4 Prep
- Remove Firebase imports
- Remove Firebase config
- Uninstall Firebase packages
- Update documentation

## Technical Considerations

### 1. ID Generation
- Firebase: Auto-generated document IDs
- Supabase: UUID primary keys (default)
- Solution: Use `gen_random_uuid()` or let Postgres generate

### 2. Timestamps
- Firebase: `serverTimestamp()`
- Supabase: `NOW()` via triggers (already set up in schema)
- Solution: Don't set `created_at`/`updated_at`, let DB handle it

### 3. Transactions
- Firebase: `runTransaction()`
- Supabase: Use PostgreSQL transactions or RPC functions
- Current usage: Minimal, mostly single-operation writes

### 4. Real-time Updates
- Firebase: `.onSnapshot()` listeners
- Supabase: `.on('postgres_changes')` subscriptions
- Current usage: None in codebase, all polling-based
- Decision: Keep polling approach for Phase 3, add real-time later if needed

### 5. Offline Support
- Firebase: Automatic offline persistence
- Supabase: No built-in offline support
- Current approach: Local storage fallback already implemented
- Decision: Keep existing local storage strategy

## Migration Order (Safest to Riskiest)

1. **Favourites** (simple, non-critical)
2. **Wallets & Transactions** (read-heavy, low write volume)
3. **Support Enquiries** (low traffic)
4. **Reviews** (low frequency)
5. **Event Planning Requests** (moderate complexity)
6. **Invoices** (linked to payments/bookings)
7. **Payments** (critical, linked to bookings)
8. **Bookings** (most critical, complex state machine)

## Rollback Strategy
- Keep Firebase code commented out initially
- Test each migration independently
- If issues arise, revert to Firebase code path
- Full rollback: Restore Firebase imports and logic

## Success Criteria
- ✅ All read operations return correct data
- ✅ All write operations persist correctly
- ✅ RLS policies enforce proper access control
- ✅ Admin users see all data
- ✅ Regular users see only their data
- ✅ No Firebase imports remain in production code
- ✅ Build succeeds with no Firebase dependencies

## Estimated Effort
- Data helper functions: 2-3 hours
- Context migration: 3-4 hours
- Testing: 2-3 hours
- Bug fixes & refinement: 2-3 hours
- **Total: 9-13 hours** (can be done incrementally)

## Next Steps
1. Create `src/lib/supabase/data.ts` with query helpers
2. Launch workflow to migrate DecompressContext.tsx
3. Test each data operation
4. Remove Firebase dependencies (Phase 4)
