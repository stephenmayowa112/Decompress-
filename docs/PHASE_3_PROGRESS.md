# Phase 3: Data Operations Migration - Progress

## Status: 🟡 IN PROGRESS

**Started:** Dec 4, 2026  
**Workflow ID:** wf_ec87c01abaea54fe  
**Branch:** data-migration-supabase

## Objective
Migrate all Firebase Firestore data operations to Supabase PostgreSQL while maintaining full functionality.

## Completed Steps

### ✅ Preparation
1. Created comprehensive migration plan (`docs/PHASE_3_PLAN.md`)
2. Built complete Supabase data layer (`src/lib/supabase/data.ts`)
   - 20+ query helper functions
   - Full CRUD operations for all entities
   - RLS-aware queries (admin vs user access)
3. Launched automated workflow for context migration

## Data Layer Functions Created

### User & Profile
- `getUserProfile(userId)` - Get public profile data
- `updateUserProfile(userId, updates)` - Update profile

### Favourites
- `getFavouriteVenueIds(userId)` - Get user's favourite venues
- `addFavourite(userId, venueId)` - Add to favourites
- `removeFavourite(userId, venueId)` - Remove from favourites

### Wallets & Transactions
- `getWallet(userId)` - Get primary wallet
- `upsertWallet(wallet)` - Create/update wallet
- `getWalletTransactions(userId)` - Get transaction history
- `createWalletTransaction(data)` - Record transaction

### Bookings
- `getBookings()` - Get bookings (RLS filtered)
- `getBooking(id)` - Get single booking
- `createBooking(data)` - Create new booking
- `updateBooking(id, updates)` - Update booking
- `linkGuestBookingsByEmail(email, userId)` - Link guest bookings

### Payments
- `getPayments()` - Get payments (RLS filtered)
- `createPayment(data)` - Record payment
- `updatePayment(id, updates)` - Update payment

### Invoices
- `getInvoices()` - Get invoices (RLS filtered)
- `createInvoice(data)` - Generate invoice

### Event Planning
- `getEventPlanningRequests()` - Get requests (RLS filtered)
- `createEventPlanningRequest(data)` - Submit request
- `updateEventPlanningRequest(id, updates)` - Update status

### Reviews
- `getReviews()` - Get reviews (RLS filtered)
- `createReview(data)` - Submit review

### Support
- `getSupportEnquiries()` - Get enquiries (RLS filtered)
- `createSupportEnquiry(data)` - Submit enquiry

### Static Data (Read-only)
- `getVenues()` - All active venues
- `getVenue(id)` - Single venue
- `getCategories()` - All categories
- `getLocations()` - All locations
- `getFacilities()` - All facilities
- `getExperienceTags()` - All experience tags
- `getAddOns()` - All active add-ons
- `getFAQTopics()` - FAQ topics
- `getFAQItems()` - FAQ items
- `getSiteSettings()` - Site configuration

## In Progress

### 🟡 Context Migration (Automated Workflow)
**File:** `src/context/DecompressContext.tsx` (2200+ lines)

**Operations Being Migrated:**
1. Favourites (subcollection → table with foreign keys)
2. Wallets & Transactions (subcollection → table)
3. Bookings (collection with manual filtering → RLS-filtered queries)
4. Payments (collection → RLS-filtered)
5. Invoices (collection → RLS-filtered)
6. Event Planning Requests (collection → RLS-filtered)
7. Reviews (collection → RLS-filtered)
8. Support Enquiries (collection → RLS-filtered)

**Key Changes:**
- Remove all Firestore imports (`firebase/firestore`)
- Import Supabase data helpers
- Replace `getDocs`, `getDoc`, `setDoc`, `updateDoc`, `deleteDoc` with Supabase queries
- Remove manual `where('userId', '==', userId)` filtering (RLS handles it)
- Keep local storage fallback logic intact
- Preserve all business logic (booking state machine, etc.)

## Pending Steps

### After Context Migration Completes:
1. ✅ Review migrated code
2. ✅ Test TypeScript compilation
3. ✅ Merge to main branch
4. 🔄 Test data operations:
   - User can view their bookings
   - User can create bookings
   - Admin sees all bookings
   - Favourites work correctly
   - Wallet operations function
   - Event requests submit successfully
   - Reviews can be created
   - Support enquiries work

### Phase 4 - Cleanup (After Phase 3 Complete):
1. Remove Firebase config (`src/lib/firebase.ts`)
2. Uninstall Firebase packages
3. Remove Firebase imports from any remaining files
4. Update documentation
5. Final testing

## Technical Notes

### Firebase → Supabase Mapping

| Concept | Firebase | Supabase |
|---------|----------|----------|
| **Structure** | Collections & Subcollections | Tables with Foreign Keys |
| **Queries** | `getDocs(query(...))` | `supabase.from('table').select()` |
| **Single Doc** | `getDoc(doc(...))` | `.select().eq('id', x).single()` |
| **Insert** | `setDoc(doc(...), data)` | `.insert(data)` or `.upsert(data)` |
| **Update** | `updateDoc(doc(...), data)` | `.update(data).eq('id', x)` |
| **Delete** | `deleteDoc(doc(...))` | `.delete().eq('id', x)` |
| **Filtering** | `where('field', '==', value)` | `.eq('field', value)` |
| **Access Control** | Manual filtering in queries | RLS policies (automatic) |
| **Timestamps** | `serverTimestamp()` | Triggers (automatic) |
| **IDs** | Auto-generated strings | UUIDs (auto-generated) |

### RLS (Row Level Security)
- **Regular users:** Automatically see only their own data
- **Admin users:** Automatically see all data (via `is_admin()` helper)
- **No code changes needed** - RLS policies handle filtering

### Subcollections → Foreign Keys
Firebase subcollections like `users/{userId}/favourites/{id}` become:
```sql
favourites table:
  - id (UUID, PK)
  - user_id (UUID, FK to users)
  - venue_id (UUID, FK to venues)
```

## Success Metrics

Phase 3 will be complete when:
- ✅ All Firestore operations replaced with Supabase queries
- ✅ TypeScript compiles without errors
- ✅ No Firestore imports in production code (except firebase.ts)
- ✅ Manual testing confirms data operations work
- ✅ Both user and admin access work correctly
- ✅ Local storage fallback still functions

## Known Challenges & Solutions

### Challenge 1: Subcollections
**Firebase:** `users/{userId}/favourites/{id}`  
**Supabase:** `favourites` table with `user_id` column  
**Solution:** Data layer handles the structural difference

### Challenge 2: Admin Queries
**Firebase:** Manual `query()` without userId filter  
**Supabase:** Same query, but RLS uses `is_admin()` to allow access  
**Solution:** No special handling needed - RLS handles it

### Challenge 3: Field Naming
**Firebase/TypeScript:** camelCase (`userId`, `venueId`)  
**Supabase Schema:** snake_case (`user_id`, `venue_id`)  
**Solution:** Data layer converts between conventions

### Challenge 4: Real-time Updates
**Firebase:** Native `.onSnapshot()` listeners  
**Supabase:** Requires `.on('postgres_changes')` subscriptions  
**Current:** App uses polling, not real-time  
**Solution:** Keep polling approach (no changes needed)

## Timeline

- **Phase 3 Start:** Dec 4, 2026
- **Context Migration:** In progress (workflow running)
- **Testing:** After workflow completes
- **Phase 3 Complete:** Estimated 1-2 hours after workflow finishes
- **Phase 4 Start:** Immediately after Phase 3 verification

## Next Actions

1. **Monitor workflow progress** (notifications will arrive)
2. **Review migrated code** when workflow completes
3. **Test data operations** with both user and admin accounts
4. **Fix any issues** found during testing
5. **Move to Phase 4** once all tests pass
