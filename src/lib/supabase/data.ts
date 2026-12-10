/**
 * Supabase Data Layer
 * Query helpers for all Decompress data operations
 */

import { createClient } from './client';
import { createAdminClient } from './admin';
import { toDatabase, fromDatabase, fromDatabaseArray, prepareForInsert } from './transforms';
import type {
  UserProfile,
  Venue,
  Booking,
  Payment,
  Invoice,
  WalletTransaction,
  Wallet,
  EventPlanningRequest,
  Review,
  SupportEnquiry,
  AddOn,
  Category,
  Location,
  Facility,
  ExperienceTag,
  FAQTopic,
  FAQItem,
  SiteSettings,
} from '@/src/types/domain';

// ============================================================================
// USER PROFILES
// ============================================================================

/**
 * Get user profile (public data)
 */
export async function getUserProfile(userId: string): Promise<UserProfile | null> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('users')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    console.error('Error fetching user profile:', error);
    return null;
  }

  return fromDatabase<UserProfile>(data);
}

/**
 * Update user profile
 */
export async function updateUserProfile(userId: string, updates: Partial<UserProfile>) {
  const supabase = createClient();
  
  // Transform camelCase to snake_case for Supabase
  const dbUpdates = toDatabase(updates);
  
  const { error } = await supabase
    .from('users')
    .update(dbUpdates)
    .eq('id', userId);

  if (error) throw error;
}

// ============================================================================
// FAVOURITES
// ============================================================================

/**
 * Get user's favourite venue IDs
 */
export async function getFavouriteVenueIds(userId: string): Promise<string[]> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('favourites')
    .select('venue_id')
    .eq('user_id', userId);

  if (error) {
    console.error('Error fetching favourites:', error);
    return [];
  }

  return data.map((f) => f.venue_id);
}

/**
 * Add venue to favourites
 */
export async function addFavourite(userId: string, venueId: string) {
  const supabase = createClient();
  
  const { error } = await supabase
    .from('favourites')
    .insert({
      user_id: userId,
      venue_id: venueId,
    });

  if (error) throw error;
}

/**
 * Remove venue from favourites
 */
export async function removeFavourite(userId: string, venueId: string) {
  const supabase = createClient();
  
  const { error } = await supabase
    .from('favourites')
    .delete()
    .eq('user_id', userId)
    .eq('venue_id', venueId);

  if (error) throw error;
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function isUuid(value?: string | null): value is string {
  return Boolean(value && UUID_REGEX.test(value));
}

// ============================================================================
// WALLETS & TRANSACTIONS
// ============================================================================

/**
 * Get user's primary wallet
 */
export async function getWallet(userId: string): Promise<Wallet | null> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from('wallets')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    console.error('Error fetching wallet:', error);
    return null;
  }

  return fromDatabase<Wallet>(data);
}

/**
 * Create or update wallet
 */
export async function upsertWallet(wallet: Wallet): Promise<Wallet | null> {
  const supabase = createClient();

  const { id, updatedAtUtc, ...walletData } = wallet;
  const dbWallet = toDatabase(walletData);
  dbWallet.updated_at = updatedAtUtc || new Date().toISOString();
  if (isUuid(id)) {
    dbWallet.id = id;
  }

  const { data, error } = await supabase
    .from('wallets')
    .upsert(dbWallet, { onConflict: 'user_id' })
    .select()
    .single();

  if (error) throw error;
  return fromDatabase<Wallet>(data);
}

/**
 * Get wallet transactions for a user
 */
export async function getWalletTransactions(userId: string): Promise<WalletTransaction[]> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from('wallet_transactions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching wallet transactions:', error);
    return [];
  }

  return fromDatabaseArray<WalletTransaction>(data);
}

/**
 * Create a wallet transaction
 */
export async function createWalletTransaction(
  transaction: Partial<WalletTransaction>
): Promise<WalletTransaction | null> {
  const supabase = createClient();

  const { id, createdAtUtc, ...txData } = transaction;
  const dbTransaction = toDatabase(txData);
  if (isUuid(id)) {
    dbTransaction.id = id;
  }

  const { data, error } = await supabase
    .from('wallet_transactions')
    .insert(dbTransaction)
    .select()
    .single();

  if (error) throw error;
  return fromDatabase<WalletTransaction>(data);
}

// ============================================================================
// BOOKINGS
// ============================================================================

/**
 * Get bookings (filtered by RLS for regular users, all for admin)
 */
export async function getBookings(userId?: string): Promise<Booking[]> {
  const supabase = createClient();
  
  let query = supabase
    .from('bookings')
    .select('*')
    .order('created_at', { ascending: false });

  // RLS will handle filtering for non-admin users
  // If we want explicit filtering, add: .eq('user_id', userId)
  
  const { data, error } = await query;

  if (error) {
    console.error('Error fetching bookings:', JSON.stringify(error, null, 2));
    console.error('Query context - userId:', userId);
    return [];
  }

  console.log(`[getBookings] Fetched ${data?.length || 0} bookings for userId: ${userId || 'ALL (admin)'}`);
  return fromDatabaseArray<Booking>(data);
}

/**
 * Get a single booking by ID
 */
export async function getBooking(bookingId: string): Promise<Booking | null> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('bookings')
    .select('*')
    .eq('id', bookingId)
    .single();

  if (error) {
    console.error('Error fetching booking:', error);
    return null;
  }

  return fromDatabase<Booking>(data);
}

function buildInsertPayload<T extends { id?: string }>(record: T): Record<string, any> {
  const dbRecord = toDatabase(prepareForInsert(record as Record<string, any>));
  // Remove the id field to let Supabase auto-generate a proper UUID
  // Custom IDs like "id_xxx" are not valid UUIDs
  delete dbRecord.id;
  return dbRecord;
}

/**
 * Create a new booking
 */
export async function createBooking(booking: Partial<Booking>) {
  const supabase = createClient();
  const dbBooking = buildInsertPayload(booking);
  
  const { data, error } = await supabase
    .from('bookings')
    .insert(dbBooking)
    .select()
    .single();

  if (error) {
    console.error('Error creating booking:', JSON.stringify(error, null, 2));
    console.error('Booking data attempted:', JSON.stringify(dbBooking, null, 2));
    throw error;
  }
  const persistedBooking = fromDatabase<Booking>(data);
  if (!persistedBooking) throw new Error('Booking was created without a returned record.');
  return persistedBooking;
}

/**
 * Update a booking
 */
export async function updateBooking(
  bookingId: string,
  updates: Partial<Booking>,
  requireMatch = false
) {
  const supabase = createClient();
  
  // Transform camelCase to snake_case for Supabase
  const dbUpdates = toDatabase(updates);
  
  const query = supabase
    .from('bookings')
    .update(dbUpdates)
    .eq('id', bookingId);

  if (requireMatch) {
    const { data, error } = await query.select('id').maybeSingle();
    if (error) throw error;
    if (!data) {
      throw new Error('Booking was not updated. It may not exist or you may not have permission.');
    }
    return;
  }

  const { error } = await query;
  if (error) throw error;
}

/**
 * Link guest bookings to user account (by email)
 */
export async function linkGuestBookingsByEmail(email: string, userId: string): Promise<number> {
  const supabase = createClient();
  
  // Find unlinked bookings with matching guest email
  // Use .is('user_id', null) for NULL values instead of empty string
  const { data: unlinkedBookings, error: fetchError } = await supabase
    .from('bookings')
    .select('id')
    .is('user_id', null)
    .eq('guest_email', email);

  if (fetchError) {
    console.error('Error finding guest bookings:', JSON.stringify(fetchError, null, 2));
    return 0;
  }

  if (!unlinkedBookings || unlinkedBookings.length === 0) return 0;

  // Update all matching bookings
  const { error: updateError } = await supabase
    .from('bookings')
    .update({ user_id: userId })
    .in('id', unlinkedBookings.map((b) => b.id));

  if (updateError) {
    console.error('Error linking guest bookings:', JSON.stringify(updateError, null, 2));
    return 0;
  }

  return unlinkedBookings.length;
}

// ============================================================================
// PAYMENTS
// ============================================================================

/**
 * Get payments (filtered by RLS)
 */
export async function getPayments(): Promise<Payment[]> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('payments')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching payments:', error);
    return [];
  }

  return fromDatabaseArray<Payment>(data);
}

/**
 * Get a payment by guest pay token
 */
export async function getPaymentByToken(guestPayToken: string): Promise<Payment | null> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('payments')
    .select('*')
    .eq('guest_pay_token', guestPayToken)
    .single();

  if (error) {
    if (error.code === 'PGRST116') {
      // Not found
      return null;
    }
    console.error('Error fetching payment by token:', error);
    throw error;
  }

  return fromDatabase<Payment>(data);
}

/**
 * Create a payment
 */
export async function createPayment(payment: Partial<Payment>) {
  const supabase = createClient();
  const dbPayment = buildInsertPayload(payment);
  
  const { data, error } = await supabase
    .from('payments')
    .insert(dbPayment)
    .select()
    .single();

  if (error) throw error;
  return fromDatabase<Payment>(data);
}

/**
 * Update a payment
 */
export async function updatePayment(paymentId: string, updates: Partial<Payment>) {
  const supabase = createClient();
  
  // Transform camelCase to snake_case for Supabase
  const dbUpdates = toDatabase(updates);
  
  const { error } = await supabase
    .from('payments')
    .update(dbUpdates)
    .eq('id', paymentId);

  if (error) throw error;
}

// ============================================================================
// INVOICES
// ============================================================================

/**
 * Get invoices (filtered by RLS)
 */
export async function getInvoices(): Promise<Invoice[]> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('invoices')
    .select('*')
    .order('issued_at', { ascending: false });

  if (error) {
    console.error('Error fetching invoices:', JSON.stringify(error, null, 2));
    return [];
  }

  return fromDatabaseArray<Invoice>(data);
}

/**
 * Create an invoice
 */
export async function createInvoice(invoice: Partial<Invoice>) {
  const supabase = createClient();
  const dbInvoice = buildInsertPayload(invoice);
  
  const { data, error } = await supabase
    .from('invoices')
    .insert(dbInvoice)
    .select()
    .single();

  if (error) throw error;
  return fromDatabase<Invoice>(data);
}

// ============================================================================
// EVENT PLANNING REQUESTS
// ============================================================================

/**
 * Get event planning requests (filtered by RLS)
 */
export async function getEventPlanningRequests(): Promise<EventPlanningRequest[]> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('event_planning_requests')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching event planning requests:', error);
    return [];
  }

  return fromDatabaseArray<EventPlanningRequest>(data);
}

/**
 * Create an event planning request
 */
export async function createEventPlanningRequest(request: Partial<EventPlanningRequest>) {
  const supabase = createClient();
  const dbRequest = buildInsertPayload(request);
  
  const { data, error } = await supabase
    .from('event_planning_requests')
    .insert(dbRequest)
    .select()
    .single();

  if (error) throw error;
  return fromDatabase<EventPlanningRequest>(data);
}

/**
 * Update event planning request status
 */
export async function updateEventPlanningRequest(
  requestId: string,
  updates: Partial<EventPlanningRequest>
) {
  const supabase = createClient();
  
  // Transform camelCase to snake_case for Supabase
  const dbUpdates = toDatabase(updates);
  
  const { error } = await supabase
    .from('event_planning_requests')
    .update(dbUpdates)
    .eq('id', requestId);

  if (error) throw error;
}

// ============================================================================
// REVIEWS
// ============================================================================

/**
 * Get reviews (filtered by RLS)
 */
export async function getReviews(): Promise<Review[]> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('reviews')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching reviews:', {
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
    });
    return [];
  }

  return fromDatabaseArray<Review>(data);
}

/**
 * Create a review
 */
export async function createReview(review: Partial<Review>) {
  const supabase = createClient();
  const dbReview = buildInsertPayload(review);
  
  const { data, error } = await supabase
    .from('reviews')
    .insert(dbReview)
    .select()
    .single();

  if (error) throw error;
  return fromDatabase<Review>(data);
}

/**
 * Admin: Moderate a review (approve/reject/pending) and optionally feature it
 */
export async function adminModerateReview(
  reviewId: string,
  moderationStatus: 'pending' | 'approved' | 'rejected',
  isFeatured?: boolean
) {
  const supabase = createClient();
  
  const { data, error } = await supabase.rpc('admin_moderate_review', {
    p_review_id: reviewId,
    p_moderation_status: moderationStatus,
    p_is_featured: isFeatured ?? null,
  });

  if (error) throw error;
  return fromDatabaseArray<Review>(data);
}

// ============================================================================
// SUPPORT ENQUIRIES
// ============================================================================

/**
 * Get support enquiries (filtered by RLS)
 */
export async function getSupportEnquiries(): Promise<SupportEnquiry[]> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('support_enquiries')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching support enquiries:', error);
    return [];
  }

  return fromDatabaseArray<SupportEnquiry>(data);
}

/**
 * Create a support enquiry
 */
export async function createSupportEnquiry(
  enquiry: Partial<SupportEnquiry>
) {
  const supabase = createClient();
  const dbEnquiry = buildInsertPayload(enquiry);
  
  const { data, error } = await supabase
    .from('support_enquiries')
    .insert(dbEnquiry)
    .select()
    .single();

  if (error) throw error;
  return fromDatabase<SupportEnquiry>(data);
}

// ============================================================================
// VENUES & STATIC DATA (Read-only for most users)
// ============================================================================

/**
 * Get all venues
 */
export async function getVenues(includeUnpublished = false): Promise<Venue[]> {
  const supabase = createClient();
  
  let query = supabase
    .from('venues')
    .select('*')
    .order('name');

  if (!includeUnpublished) query = query.eq('is_published', true);

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching venues:', `${error.code}: ${error.message}`);
    return [];
  }

  return fromDatabaseArray<Venue>(data);
}

/**
 * Get a single venue by ID
 */
export async function getVenue(venueId: string): Promise<Venue | null> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('venues')
    .select('*')
    .eq('id', venueId)
    .single();

  if (error) {
    console.error('Error fetching venue:', error);
    return null;
  }

  return fromDatabase<Venue>(data);
}

/**
 * Get all categories
 */
export async function getCategories(): Promise<Category[]> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('name');

  if (error) {
    console.error('Error fetching categories:', error);
    return [];
  }

  return fromDatabaseArray<Category>(data);
}

/**
 * Get all locations
 */
export async function getLocations(): Promise<Location[]> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('locations')
    .select('*')
    .order('city')
    .order('area')
    .order('neighbourhood');

  if (error) {
    console.error('Error fetching locations:', `${error.code}: ${error.message}`);
    return [];
  }

  return fromDatabaseArray<Location>(data);
}

/**
 * Insert a venue or update an existing database venue.
 */
export async function saveVenue(venue: Venue): Promise<Venue> {
  const supabase = createClient();
  const payload = buildInsertPayload(venue);
  const query = isUuid(venue.id)
    ? supabase.from('venues').update(payload).eq('id', venue.id)
    : supabase.from('venues').insert(payload);

  const { data, error } = await query.select('*').single();
  if (error) throw error;
  return fromDatabase<Venue>(data)!;
}

/**
 * Save a location and keep the denormalized location fields on venues in sync.
 */
export async function saveLocation(location: Location): Promise<Location> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc('admin_save_location', {
    p_location_id: isUuid(location.id) ? location.id : null,
    p_city: location.city,
    p_area: location.area,
    p_neighbourhood: location.neighbourhood,
  });

  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error('The saved location was not returned by the database.');
  return fromDatabase<Location>(row)!;
}

/**
 * Upload a venue image to the public venue-images bucket.
 */
export async function uploadVenueImage(file: File): Promise<string> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
  const maxBytes = 8 * 1024 * 1024;
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Choose a JPG, PNG, WebP, or AVIF image.');
  }
  if (file.size > maxBytes) {
    throw new Error('Venue images must be 8 MB or smaller.');
  }

  const extension = file.name.split('.').pop()?.toLowerCase() || 'img';
  const path = `${crypto.randomUUID()}.${extension.replace(/[^a-z0-9]/g, '')}`;
  const supabase = createClient();
  const { error } = await supabase.storage
    .from('venue-images')
    .upload(path, file, { cacheControl: '3600', contentType: file.type, upsert: false });

  if (error) throw error;
  return supabase.storage.from('venue-images').getPublicUrl(path).data.publicUrl;
}

/**
 * Get all facilities
 */
export async function getFacilities(): Promise<Facility[]> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('facilities')
    .select('*')
    .order('name');

  if (error) {
    console.error('Error fetching facilities:', error);
    return [];
  }

  return fromDatabaseArray<Facility>(data);
}

/**
 * Get all experience tags
 */
export async function getExperienceTags(): Promise<ExperienceTag[]> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('experience_tags')
    .select('*')
    .order('name');

  if (error) {
    console.error('Error fetching experience tags:', error);
    return [];
  }

  return fromDatabaseArray<ExperienceTag>(data);
}

/**
 * Get all add-ons
 */
export async function getAddOns(): Promise<AddOn[]> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('add_ons')
    .select('*')
    .eq('is_active', true)
    .order('name');

  if (error) {
    console.error('Error fetching add-ons:', error);
    return [];
  }

  return fromDatabaseArray<AddOn>(data);
}

/**
 * Get FAQ topics with items
 */
export async function getFAQTopics(): Promise<FAQTopic[]> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('faq_topics')
    .select('*')
    .order('display_order');

  if (error) {
    console.error('Error fetching FAQ topics:', error);
    return [];
  }

  return fromDatabaseArray<FAQTopic>(data);
}

/**
 * Get FAQ items
 */
export async function getFAQItems(): Promise<FAQItem[]> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('faq_items')
    .select('*')
    .order('display_order');

  if (error) {
    console.error('Error fetching FAQ items:', error);
    return [];
  }

  return fromDatabaseArray<FAQItem>(data);
}

/**
 * Get site settings
 */
export async function getSiteSettings(): Promise<SiteSettings | null> {
  const supabase = createClient();
  
  const { data, error } = await supabase
    .from('site_settings')
    .select('*')
    .maybeSingle();

  if (error) {
    console.error('Error fetching site settings:', `${error.code}: ${error.message}`);
    return null;
  }

  return fromDatabase<SiteSettings>(data);
}

