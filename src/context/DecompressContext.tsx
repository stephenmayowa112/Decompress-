'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
// MIGRATION NOTE: Keeping Firebase/Firestore imports for data operations (Phase 3 will migrate these)
// Only auth operations are being migrated to Supabase in this phase
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '@/src/lib/firebase';
// SUPABASE AUTH: Import Supabase auth helpers and types
import { createClient } from '@/src/lib/supabase/client';
import type { User as SupabaseUser, Session } from '@supabase/supabase-js';
import {
  registerWithEmail as supabaseRegisterWithEmail,
  signInWithEmail as supabaseSignInWithEmail,
  signInWithGoogle as supabaseSignInWithGoogle,
  signOut as supabaseSignOut,
  sendPasswordReset as supabaseSendPasswordReset,
  updatePassword as supabaseUpdatePassword,
  resendVerificationEmail as supabaseResendVerificationEmail,
  mapSupabaseAuthError,
} from '@/src/lib/supabase/auth';
import {
  AccountType,
  AddOn,
  Booking,
  BookingStatus,
  BookingStatusHistory,
  BookingType,
  Category,
  EventPlanningRequest,
  EventRequestStatus,
  EventServiceLevel,
  ExperienceTag,
  Facility,
  FAQItem,
  FAQTopic,
  Invoice,
  Location,
  Payment,
  Review,
  Settlement,
  SettlementStatus,
  SiteSettings,
  SupportEnquiry,
  SupportEnquiryStatus,
  UserProfile,
  Venue,
  Wallet,
  WalletTransaction,
} from '@/src/types/domain';
import {
  SEED_ADD_ONS,
  SEED_CATEGORIES,
  SEED_EXPERIENCE_TAGS,
  SEED_FACILITIES,
  SEED_FAQ_ITEMS,
  SEED_FAQ_TOPICS,
  SEED_LOCATIONS,
  SEED_SITE_SETTINGS,
  SEED_VENUES,
} from '@/src/lib/seed-data';
import { sanitizeProfileFields } from '@/src/lib/auth-helpers';
import { generateBookingReference } from '@/src/lib/format';
import {
  canTransitionBookingStatus,
  formatEventServiceLevelLabel,
  generateEventRequestReference,
  generateInvoiceNumber,
  generateSecureToken,
} from '@/src/lib/booking-machine';
import {
  buildTransactionalEmail,
  EmailNotificationLog,
  EmailTemplateKey,
  EmailTemplatePayload,
} from '@/src/lib/email-templates';
import { MockSandboxProvider } from '@/src/lib/payments';

const LOCAL_OPS_STORAGE_KEY = 'decompress_v1_ops_store_v1';

export interface RegisterEmailPayload {
  name: string;
  email: string;
  password: string;
  phone?: string;
  accountType: AccountType;
  companyName?: string;
}

export interface ProfileSettingsPatch {
  name: string;
  phone?: string;
  accountType: AccountType;
  companyName?: string;
  promotionalEmailsOptIn: boolean;
}

export type FavouriteToggleResult =
  | 'added'
  | 'removed'
  | 'requires_auth'
  | 'requires_verification';

export interface SubmitBookingInput {
  venueId: string;
  date: string;
  preferredTime: string;
  guestCount: number;
  occasion: string;
  bookingType: BookingType;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  specialRequests?: string;
  eventServiceLevel?: EventServiceLevel | null;
  selectedAddOnIds?: string[];
  honeypot?: string;
}

export interface SubmitEventRequestInput {
  serviceLevel: EventServiceLevel;
  occasion: string;
  date: string;
  location: string;
  guestCount: number;
  budgetMinor: number;
  assistanceNeeded: string;
  selectedAddOnIds: string[];
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  linkedBookingId?: string | null;
  honeypot?: string;
}

export interface SubmitReviewInput {
  bookingId?: string;
  reviewToken?: string;
  rating: number;
  venueFeedback?: string;
  experienceFeedback?: string;
}

export interface SubmitSupportEnquiryInput {
  name: string;
  email: string;
  phone?: string;
  bookingReference?: string;
  message: string;
  honeypot?: string;
}

export interface AdminBookingTransitionOptions {
  amountDueMinor?: number;
  note?: string;
  cancellationReason?: string;
}

export interface SettlementPatch {
  customerAmountReceivedMinor: number;
  venueBillAmountMinor: number;
  venueBillFileName?: string;
  agreedDiscountMinor: number;
  decompressShareMinor: number;
  amountPayableToVenueMinor: number;
  amountRetainedMinor: number;
  settlementStatus: SettlementStatus;
}

interface PendingProfileDraft {
  name: string;
  phone?: string;
  accountType: AccountType;
  companyName?: string;
}

interface PersistedOpsState {
  bookings: Booking[];
  bookingHistory: BookingStatusHistory[];
  payments: Payment[];
  invoices: Invoice[];
  wallets: Record<string, Wallet>;
  walletTransactions: WalletTransaction[];
  settlements: Settlement[];
  eventPlanningRequests: EventPlanningRequest[];
  reviews: Review[];
  supportEnquiries: SupportEnquiry[];
  emailLogs: EmailNotificationLog[];
  faqItems: FAQItem[];
  venues?: Venue[];
  siteSettings?: SiteSettings;
}

function readLocalOps(): Partial<PersistedOpsState> | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_OPS_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as Partial<PersistedOpsState>;
  } catch {
    return null;
  }
}

function writeLocalOps(state: PersistedOpsState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_OPS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

// SUPABASE AUTH: Helper to check if user has Google as auth provider
function isGoogleLinkedOnUser(user: SupabaseUser): boolean {
  // Supabase stores identities in user.identities array
  return (user.identities || []).some((identity) => identity.provider === 'google');
}

function mergeById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of secondary) {
    map.set(item.id, item);
  }
  for (const item of primary) {
    map.set(item.id, item);
  }
  return Array.from(map.values());
}

function upgradeLegacyVenueImages(list: Venue[]): Venue[] {
  const seedById = new Map(SEED_VENUES.map((v) => [v.id, v]));
  return list.map((venue) => {
    const seed = seedById.get(venue.id);
    if (!seed) return venue;
    const isLegacyHero = !venue.heroImageUrl || venue.heroImageUrl.startsWith('data:image/svg+xml');
    const hasLegacyGallery = (venue.galleryImages || []).some((img) =>
      img.startsWith('data:image/svg+xml')
    );
    if (!isLegacyHero && !hasLegacyGallery) return venue;
    return {
      ...venue,
      heroImageUrl: isLegacyHero ? seed.heroImageUrl : venue.heroImageUrl,
      galleryImages:
        hasLegacyGallery || (venue.galleryImages || []).length === 0
          ? seed.galleryImages
          : venue.galleryImages,
    };
  });
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined && val !== null) {
      out[key] = val;
    }
  }
  return out;
}

async function runGuestGuard(formType: string, honeypot?: string): Promise<void> {
  const res = await fetch('/api/guest-guard', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ formType, honeypot: honeypot || '' }),
  });
  const data = (await res.json()) as { allowed?: boolean; error?: string };
  if (!res.ok || !data.allowed) {
    throw new Error(data.error || 'Submission could not be verified. Please try again.');
  }
}

interface DecompressContextValue {
  // SUPABASE AUTH: Changed from FirebaseUser to SupabaseUser
  currentUser: SupabaseUser | null;
  userProfile: UserProfile | null;
  profileLoading: boolean;
  authReady: boolean;
  isAdminUser: boolean;
  categories: Category[];
  locations: Location[];
  facilities: Facility[];
  experienceTags: ExperienceTag[];
  venues: Venue[];
  addOns: AddOn[];
  faqTopics: FAQTopic[];
  faqItems: FAQItem[];
  siteSettings: SiteSettings;
  favouriteVenueIds: string[];
  bookings: Booking[];
  userBookings: Booking[];
  bookingHistory: BookingStatusHistory[];
  payments: Payment[];
  invoices: Invoice[];
  wallet: Wallet | null;
  walletTransactions: WalletTransaction[];
  settlements: Settlement[];
  eventPlanningRequests: EventPlanningRequest[];
  reviews: Review[];
  supportEnquiries: SupportEnquiry[];
  emailLogs: EmailNotificationLog[];
  linkedGuestBookingsCount: number;
  isSeedingFirestore: boolean;
  firestoreSeedStatus: string | null;
  registerWithEmail: (payload: RegisterEmailPayload) => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signInWithGoogle: (
    preferredAccountType?: AccountType,
    preferredCompanyName?: string
  ) => Promise<void>;
  linkGoogleAccount: () => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshUserVerification: () => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<void>;
  changeUserPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  updateUserProfileSettings: (patch: ProfileSettingsPatch) => Promise<void>;
  toggleFavouriteVenue: (venueId: string) => Promise<FavouriteToggleResult>;
  syncAndLinkGuestBookings: () => Promise<number>;
  signOutUser: () => Promise<void>;
  syncSeedDataToFirestore: () => Promise<void>;
  // Bookings
  submitBookingRequest: (input: SubmitBookingInput) => Promise<{
    booking: Booking;
    eventRequest?: EventPlanningRequest;
  }>;
  adminTransitionBookingStatus: (
    bookingId: string,
    toStatus: BookingStatus,
    options?: AdminBookingTransitionOptions
  ) => Promise<{ booking: Booking; payment?: Payment }>;
  // Payments, Invoices, Settlements
  completePaymentCheckout: (
    guestPayToken: string,
    method: 'guest_checkout_link' | 'wallet' | 'card_sandbox'
  ) => Promise<{ booking: Booking; payment: Payment; invoice: Invoice; duplicate: boolean }>;
  adminSaveSettlement: (bookingId: string, patch: SettlementPatch) => Promise<Settlement>;
  // Event Planning
  submitEventPlanningRequest: (input: SubmitEventRequestInput) => Promise<EventPlanningRequest>;
  adminUpdateEventRequest: (
    requestId: string,
    patch: { status: EventRequestStatus; quotedAmountMinor?: number | null; notes?: string }
  ) => Promise<EventPlanningRequest>;
  // Wallet
  fundWallet: (amountMinor: number) => Promise<WalletTransaction>;
  payBookingWithWallet: (bookingId: string) => Promise<{ booking: Booking; invoice: Invoice }>;
  // Reviews, FAQ CMS, Support, Admin Venue & SiteSettings
  submitVerifiedReview: (input: SubmitReviewInput) => Promise<Review>;
  adminToggleReviewHidden: (reviewId: string) => Promise<void>;
  adminSaveFaqItem: (item: FAQItem) => Promise<void>;
  adminToggleFaqPublished: (itemId: string) => Promise<void>;
  submitSupportEnquiry: (input: SubmitSupportEnquiryInput) => Promise<SupportEnquiry>;
  adminUpdateSupportEnquiryStatus: (
    enquiryId: string,
    status: SupportEnquiryStatus
  ) => Promise<void>;
  adminSaveVenue: (venue: Venue) => Promise<void>;
  adminUpdateSiteSettings: (settings: SiteSettings) => Promise<void>;
}

const DecompressContext = createContext<DecompressContextValue | undefined>(undefined);

export function DecompressProvider({ children }: { children: React.ReactNode }) {
  // SUPABASE AUTH: Changed from FirebaseUser to SupabaseUser
  const [currentUser, setCurrentUser] = useState<SupabaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  const pendingDraftRef = useRef<PendingProfileDraft | null>(null);
  const opsHydratedRef = useRef(false);

  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [locations, setLocations] = useState<Location[]>(SEED_LOCATIONS);
  const [facilities, setFacilities] = useState<Facility[]>(SEED_FACILITIES);
  const [experienceTags, setExperienceTags] = useState<ExperienceTag[]>(SEED_EXPERIENCE_TAGS);
  const [venues, setVenues] = useState<Venue[]>(SEED_VENUES);
  const [addOns] = useState<AddOn[]>(SEED_ADD_ONS);
  const [faqTopics] = useState<FAQTopic[]>(SEED_FAQ_TOPICS);
  const [faqItems, setFaqItems] = useState<FAQItem[]>(SEED_FAQ_ITEMS);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(SEED_SITE_SETTINGS);

  const [favouriteVenueIds, setFavouriteVenueIds] = useState<string[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingHistory, setBookingHistory] = useState<BookingStatusHistory[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [walletsByUser, setWalletsByUser] = useState<Record<string, Wallet>>({});
  const [walletTransactions, setWalletTransactions] = useState<WalletTransaction[]>([]);
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [eventPlanningRequests, setEventPlanningRequests] = useState<EventPlanningRequest[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [supportEnquiries, setSupportEnquiries] = useState<SupportEnquiry[]>([]);
  const [emailLogs, setEmailLogs] = useState<EmailNotificationLog[]>([]);

  const [linkedGuestBookingsCount, setLinkedGuestBookingsCount] = useState(0);
  const [isSeedingFirestore, setIsSeedingFirestore] = useState(false);
  const [firestoreSeedStatus, setFirestoreSeedStatus] = useState<string | null>(null);

  const SUPER_ADMIN_EMAILS = new Set([
    'stephenmayowa112@gmail.com',
    'onwukavivian9@gmail.com',
  ]);

  // SUPABASE AUTH: Check email verification status from Supabase user
  const isAdminUser = Boolean(
    currentUser && 
    (currentUser.email_confirmed_at || currentUser.confirmed_at) &&
      SUPER_ADMIN_EMAILS.has((currentUser.email || '').trim().toLowerCase())
  );

  // Persist operational state locally so guest checkouts, reviews, and admin sessions stay seamless
  useEffect(() => {
    if (!opsHydratedRef.current) return;
    writeLocalOps({
      bookings,
      bookingHistory,
      payments,
      invoices,
      wallets: walletsByUser,
      walletTransactions,
      settlements,
      eventPlanningRequests,
      reviews,
      supportEnquiries,
      emailLogs,
      faqItems,
      venues,
      siteSettings,
    });
  }, [
    bookings,
    bookingHistory,
    payments,
    invoices,
    walletsByUser,
    walletTransactions,
    settlements,
    eventPlanningRequests,
    reviews,
    supportEnquiries,
    emailLogs,
    faqItems,
    venues,
    siteSettings,
  ]);

  const recordEmail = useCallback(
    (template: EmailTemplateKey, payload: Omit<EmailTemplatePayload, 'supportEmail'>) => {
      const built = buildTransactionalEmail(template, {
        ...payload,
        supportEmail: siteSettings.supportEmail,
      });
      const entry: EmailNotificationLog = {
        ...built,
        id: generateSecureToken('id'),
        sentAtUtc: new Date().toISOString(),
        provider: 'decompress_transactional_sandbox',
      };
      setEmailLogs((prev) => [entry, ...prev].slice(0, 100));
      return entry;
    },
    [siteSettings.supportEmail]
  );

  const recalcVenueRating = useCallback((venueId: string, nextReviews: Review[]) => {
    const visible = nextReviews.filter((r) => r.venueId === venueId && !r.isHidden);
    const count = visible.length;
    const avg =
      count > 0
        ? Math.round((visible.reduce((acc, r) => acc + r.rating, 0) / count) * 10) / 10
        : 0;
    setVenues((prev) =>
      prev.map((v) =>
        v.id === venueId
          ? {
              ...v,
              reviewCount: count > 0 ? count : v.reviewCount,
              ratingAverage: count > 0 ? avg : v.ratingAverage,
            }
          : v
      )
    );
  }, []);

  /**
   * SUPABASE AUTH: Hydrates profile from Supabase users & users_private tables
   * Also syncs favourites, wallet, bookings (bookings still from Firestore in Phase 2)
   */
  const hydrateSignedInUser = useCallback(async (user: SupabaseUser) => {
    setProfileLoading(true);
    const draft = pendingDraftRef.current;
    const googleLinked = isGoogleLinkedOnUser(user);
    const normalizedEmail = (user.email || '').trim().toLowerCase();
    const userIsAdmin =
      (user.email_confirmed_at || user.confirmed_at) &&
      (normalizedEmail === 'stephenmayowa112@gmail.com' ||
        normalizedEmail === 'onwukavivian9@gmail.com');
    
    // SUPABASE AUTH: Check email verification status
    const emailVerified = Boolean(user.email_confirmed_at || user.confirmed_at);

    if (!emailVerified) {
      setUserProfile({
        uid: user.id,
        email: normalizedEmail,
        name:
          draft?.name || 
          user.user_metadata?.name || 
          user.user_metadata?.full_name ||
          normalizedEmail.split('@')[0] || 
          'Decompress Member',
        phone: draft?.phone || user.user_metadata?.phone || '',
        accountType: draft?.accountType || user.user_metadata?.account_type || 'personal',
        companyName: draft?.accountType === 'corporate' ? draft.companyName || '' : undefined,
        googleLinked,
        emailVerified: false,
        promotionalEmailsOptIn: false,
        createdAtUtc: user.created_at || new Date().toISOString(),
      });
      setFavouriteVenueIds([]);
      setLinkedGuestBookingsCount(0);
      setProfileLoading(false);
      return;
    }

    try {
      const supabase = createClient();
      
      // SUPABASE AUTH: Query users table (public profile data)
      const { data: publicData, error: publicError } = await supabase
        .from('users')
        .select('*')
        .eq('id', user.id)
        .single();
      
      // SUPABASE AUTH: Query users_private table (sensitive data)
      const { data: privateData, error: privateError } = await supabase
        .from('users_private')
        .select('*')
        .eq('id', user.id)
        .single();

      // SUPABASE AUTH: Create public profile if it doesn't exist
      if (publicError || !publicData) {
        const clean = sanitizeProfileFields({
          name:
            draft?.name ||
            user.user_metadata?.name ||
            user.user_metadata?.full_name ||
            normalizedEmail.split('@')[0] ||
            'Decompress Member',
          phone: draft?.phone || user.user_metadata?.phone || '',
          accountType: draft?.accountType || user.user_metadata?.account_type || 'personal',
          companyName: draft?.companyName || user.user_metadata?.company_name || '',
        });
        
        const newPublic = {
          id: user.id,
          name: clean.name,
          account_type: clean.accountType,
          company_name: clean.accountType === 'corporate' ? clean.companyName : null,
        };
        
        try {
          await supabase.from('users').insert(newPublic);
        } catch (err) {
          console.error('Failed to create public profile:', err);
        }
      }

      // SUPABASE AUTH: Create private profile if it doesn't exist
      if (privateError || !privateData) {
        const newPrivate = {
          id: user.id,
          email: normalizedEmail,
          phone: draft?.phone || user.user_metadata?.phone || null,
          google_linked: googleLinked,
          email_verified: true,
          promotional_emails_opt_in: false,
        };
        
        try {
          await supabase.from('users_private').insert(newPrivate);
        } catch (err) {
          console.error('Failed to create private profile:', err);
        }
      } else {
        // SUPABASE AUTH: Update google_linked status if changed
        if (privateData.google_linked !== googleLinked) {
          try {
            await supabase
              .from('users_private')
              .update({ google_linked: googleLinked, email_verified: true })
              .eq('id', user.id);
          } catch {
            // Non-fatal sync
          }
        }
      }

      pendingDraftRef.current = null;

      // SUPABASE AUTH: Set user profile from Supabase data
      const finalPublic = publicData || await supabase.from('users').select('*').eq('id', user.id).single().then(r => r.data);
      const finalPrivate = privateData || await supabase.from('users_private').select('*').eq('id', user.id).single().then(r => r.data);

      setUserProfile({
        uid: user.id,
        email: String(finalPrivate?.email || normalizedEmail),
        name: String(finalPublic?.name || user.user_metadata?.name || 'Decompress Member'),
        phone: finalPrivate?.phone ? String(finalPrivate.phone) : '',
        accountType: finalPublic?.account_type === 'corporate' ? 'corporate' : 'personal',
        companyName: finalPublic?.company_name ? String(finalPublic.company_name) : undefined,
        googleLinked: Boolean(finalPrivate?.google_linked ?? googleLinked),
        emailVerified: true,
        promotionalEmailsOptIn: Boolean(finalPrivate?.promotional_emails_opt_in),
        createdAtUtc: user.created_at || new Date().toISOString(),
      });

      // Load saved favourites (still from Firestore - Phase 3 will migrate)
      try {
        const favQuery = query(
          collection(db, 'users', user.id, 'favourites'),
          where('userId', '==', user.id)
        );
        const favSnap = await getDocs(favQuery);
        setFavouriteVenueIds(favSnap.docs.map((d) => String(d.data().venueId || d.id)));
      } catch {
        setFavouriteVenueIds([]);
      }

      // Load or initialize owner-scoped Wallet mirror (still from Firestore - Phase 3 will migrate)
      try {
        const walletRef = doc(db, 'users', user.id, 'wallet', 'primary');
        const walletSnap = await getDoc(walletRef);
        if (walletSnap.exists()) {
          const loadedWallet = walletSnap.data() as Wallet;
          setWalletsByUser((prev) => ({ ...prev, [user.id]: loadedWallet }));
        } else {
          const initialWallet: Wallet = {
            id: 'primary',
            userId: user.id,
            balanceMinor: 0,
            currency: 'NGN',
            providerAccountRef: `WAL-${user.id.slice(0, 8).toUpperCase()}`,
            updatedAtUtc: new Date().toISOString(),
          };
          setWalletsByUser((prev) =>
            prev[user.id] ? prev : { ...prev, [user.id]: initialWallet }
          );
          try {
            await setDoc(walletRef, initialWallet);
          } catch {
            // Keep local mirror if rules/offline block
          }
        }

        const txSnap = await getDocs(
          query(
            collection(db, 'users', user.id, 'walletTransactions'),
            where('userId', '==', user.id)
          )
        );
        if (!txSnap.empty) {
          const remoteTx = txSnap.docs.map((d) => d.data() as WalletTransaction);
          setWalletTransactions((prev) =>
            mergeById(remoteTx, prev).sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc))
          );
        }
      } catch {
        // Keep local wallet state
      }

      // Link earlier guest bookings strictly on verified email match (still Firestore - Phase 3 will migrate)
      let newlyLinked = 0;
      if (normalizedEmail) {
        // 1. Link matching local guest bookings immediately
        setBookings((prev) =>
          prev.map((bk) => {
            if ((!bk.userId || bk.userId === '') && bk.guestEmail.toLowerCase() === normalizedEmail) {
              newlyLinked++;
              return { ...bk, userId: user.id };
            }
            return bk;
          })
        );

        // 2. Link matching Firestore guest bookings
        try {
          const unlinkedQuery = query(
            collection(db, 'bookings'),
            where('userId', '==', ''),
            where('guestEmail', '==', normalizedEmail)
          );
          const unlinkedSnap = await getDocs(unlinkedQuery);
          for (const bookingDoc of unlinkedSnap.docs) {
            await updateDoc(doc(db, 'bookings', bookingDoc.id), { userId: user.id });
            newlyLinked++;
          }
        } catch {
          // Non-fatal
        }
      }
      setLinkedGuestBookingsCount(newlyLinked);

      // Load Firestore bookings, payments, invoices, event requests (still Firestore - Phase 3 will migrate)
      try {
        const bookingQuery = userIsAdmin
          ? collection(db, 'bookings')
          : query(collection(db, 'bookings'), where('userId', '==', user.id));
        const bkSnap = await getDocs(bookingQuery);
        if (!bkSnap.empty) {
          const remoteBookings = bkSnap.docs.map((d) => d.data() as Booking);
          setBookings((prev) =>
            mergeById(remoteBookings, prev).sort((a, b) =>
              (b.createdAtUtc || '').localeCompare(a.createdAtUtc || '')
            )
          );
        }
      } catch {
        // Keep local merged bookings
      }

      try {
        const payQuery = userIsAdmin
          ? collection(db, 'payments')
          : query(collection(db, 'payments'), where('userId', '==', user.id));
        const paySnap = await getDocs(payQuery);
        if (!paySnap.empty) {
          setPayments((prev) => mergeById(paySnap.docs.map((d) => d.data() as Payment), prev));
        }
      } catch {
        // Keep local payments
      }

      try {
        const invQuery = userIsAdmin
          ? collection(db, 'invoices')
          : query(collection(db, 'invoices'), where('userId', '==', user.id));
        const invSnap = await getDocs(invQuery);
        if (!invSnap.empty) {
          setInvoices((prev) => mergeById(invSnap.docs.map((d) => d.data() as Invoice), prev));
        }
      } catch {
        // Keep local invoices
      }

      try {
        const evQuery = userIsAdmin
          ? collection(db, 'eventPlanningRequests')
          : query(collection(db, 'eventPlanningRequests'), where('userId', '==', user.id));
        const evSnap = await getDocs(evQuery);
        if (!evSnap.empty) {
          setEventPlanningRequests((prev) =>
            mergeById(evSnap.docs.map((d) => d.data() as EventPlanningRequest), prev).sort((a, b) =>
              b.createdAtUtc.localeCompare(a.createdAtUtc)
            )
          );
        }
      } catch {
        // Keep local event requests
      }

      // Admin-only full operational queue hydration (still Firestore - Phase 3 will migrate)
      if (userIsAdmin) {
        try {
          const allBookingsSnap = await getDocs(collection(db, 'bookings'));
          if (!allBookingsSnap.empty) {
            setBookings(
              allBookingsSnap.docs
                .map((d) => d.data() as Booking)
                .sort((a, b) => (b.createdAtUtc || '').localeCompare(a.createdAtUtc || ''))
            );
          }
        } catch {
          // Keep existing
        }

        try {
          const allHistorySnap = await getDocs(collection(db, 'bookingHistory'));
          if (!allHistorySnap.empty) {
            setBookingHistory(
              allHistorySnap.docs
                .map((d) => d.data() as BookingStatusHistory)
                .sort((a, b) => b.timestampUtc.localeCompare(a.timestampUtc))
            );
          }
        } catch {
          // Keep existing
        }

        try {
          const allPaymentsSnap = await getDocs(collection(db, 'payments'));
          if (!allPaymentsSnap.empty) {
            setPayments(allPaymentsSnap.docs.map((d) => d.data() as Payment));
          }
        } catch {
          // Keep existing
        }

        try {
          const allInvoicesSnap = await getDocs(collection(db, 'invoices'));
          if (!allInvoicesSnap.empty) {
            setInvoices(allInvoicesSnap.docs.map((d) => d.data() as Invoice));
          }
        } catch {
          // Keep existing
        }

        try {
          const allSettlementsSnap = await getDocs(collection(db, 'settlements'));
          if (!allSettlementsSnap.empty) {
            setSettlements(
              allSettlementsSnap.docs
                .map((d) => d.data() as Settlement)
                // Settlement may not have createdAtUtc - use updatedAtUtc as fallback
                .sort((a, b) => {
                  const aTime = (a as any).createdAtUtc || (a as any).updatedAtUtc || '';
                  const bTime = (b as any).createdAtUtc || (b as any).updatedAtUtc || '';
                  return bTime.localeCompare(aTime);
                })
            );
          }
        } catch {
          // Keep existing
        }

        try {
          const allEventsSnap = await getDocs(collection(db, 'eventPlanningRequests'));
          if (!allEventsSnap.empty) {
            setEventPlanningRequests(
              allEventsSnap.docs
                .map((d) => d.data() as EventPlanningRequest)
                .sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc))
            );
          }
        } catch {
          // Keep existing
        }

        try {
          const allReviewsSnap = await getDocs(collection(db, 'reviews'));
          if (!allReviewsSnap.empty) {
            setReviews(allReviewsSnap.docs.map((d) => d.data() as Review));
          }
        } catch {
          // Keep existing
        }

        try {
          const allSupSnap = await getDocs(collection(db, 'supportEnquiries'));
          if (!allSupSnap.empty) {
            setSupportEnquiries(
              allSupSnap.docs
                .map((d) => d.data() as SupportEnquiry)
                .sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc))
            );
          }
        } catch {
          // Keep existing
        }

        try {
          const allEmailSnap = await getDocs(collection(db, 'emailLogs'));
          if (!allEmailSnap.empty) {
            setEmailLogs(
              allEmailSnap.docs
                .map((d) => d.data() as EmailNotificationLog)
                .sort((a, b) => b.sentAtUtc.localeCompare(a.sentAtUtc))
                .slice(0, 100)
            );
          }
        } catch {
          // Keep existing
        }

        try {
          const allFaqSnap = await getDocs(collection(db, 'faqItems'));
          if (!allFaqSnap.empty) {
            setFaqItems(
              allFaqSnap.docs
                .map((d) => d.data() as FAQItem)
                .sort((a, b) => a.order - b.order)
            );
          }
        } catch {
          // Keep existing
        }
      }
    } catch (error) {
      console.error('Error hydrating user:', error);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    testFirestoreConnection();
    
    // SUPABASE AUTH: Replace Firebase onAuthStateChanged with Supabase onAuthStateChange
    const supabase = createClient();
    
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setCurrentUser(session?.user ?? null);
      setAuthReady(true);
      if (session?.user) {
        void hydrateSignedInUser(session.user);
      } else {
        setUserProfile(null);
        setFavouriteVenueIds([]);
        setLinkedGuestBookingsCount(0);
        setProfileLoading(false);
      }
    });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setCurrentUser(session?.user ?? null);
      setAuthReady(true);
      if (session?.user) {
        void hydrateSignedInUser(session.user);
      } else {
        setUserProfile(null);
        setFavouriteVenueIds([]);
        setLinkedGuestBookingsCount(0);
        setProfileLoading(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [hydrateSignedInUser]);

  // Hydrate local operational store & public Firestore collections asynchronously
  useEffect(() => {
    let active = true;
    async function loadPublicCollections() {
      const local = readLocalOps();
      if (active && local) {
        if (Array.isArray(local.bookings)) setBookings(local.bookings);
        if (Array.isArray(local.bookingHistory)) setBookingHistory(local.bookingHistory);
        if (Array.isArray(local.payments)) setPayments(local.payments);
        if (Array.isArray(local.invoices)) setInvoices(local.invoices);
        if (local.wallets) setWalletsByUser(local.wallets);
        if (Array.isArray(local.walletTransactions)) setWalletTransactions(local.walletTransactions);
        if (Array.isArray(local.settlements)) setSettlements(local.settlements);
        if (Array.isArray(local.eventPlanningRequests))
          setEventPlanningRequests(local.eventPlanningRequests);
        if (Array.isArray(local.reviews)) setReviews(local.reviews);
        if (Array.isArray(local.supportEnquiries)) setSupportEnquiries(local.supportEnquiries);
        if (Array.isArray(local.emailLogs)) setEmailLogs(local.emailLogs);
        if (Array.isArray(local.faqItems) && local.faqItems.length > 0) setFaqItems(local.faqItems);
        if (Array.isArray(local.venues) && local.venues.length > 0) {
          setVenues(upgradeLegacyVenueImages(local.venues));
        }
        if (local.siteSettings) {
          setSiteSettings({
            ...local.siteSettings,
            supportPhone:
              local.siteSettings.supportPhone === '+234 800 332 6677'
                ? SEED_SITE_SETTINGS.supportPhone
                : local.siteSettings.supportPhone,
            supportHours:
              local.siteSettings.supportHours === 'Monday – Saturday, 9:00 AM – 8:00 PM WAT'
                ? SEED_SITE_SETTINGS.supportHours
                : local.siteSettings.supportHours,
          });
        }
      }
      opsHydratedRef.current = true;

      try {
        const venuesQuery = query(collection(db, 'venues'), where('isPublished', '==', true));
        const venueSnap = await getDocs(venuesQuery);
        if (active && !venueSnap.empty) {
          setVenues(upgradeLegacyVenueImages(venueSnap.docs.map((d) => d.data() as Venue)));
        }

        const settingsSnap = await getDoc(doc(db, 'siteSettings', 'global'));
        if (active && settingsSnap.exists()) {
          setSiteSettings(settingsSnap.data() as SiteSettings);
        }

        const catSnap = await getDocs(
          query(collection(db, 'categories'), where('order', '>=', 0))
        );
        if (active && !catSnap.empty) {
          setCategories(
            catSnap.docs.map((d) => d.data() as Category).sort((a, b) => a.order - b.order)
          );
        }

        const locSnap = await getDocs(
          query(collection(db, 'locations'), where('city', '>=', ''))
        );
        if (active && !locSnap.empty) {
          setLocations(locSnap.docs.map((d) => d.data() as Location));
        }

        const facSnap = await getDocs(
          query(collection(db, 'facilities'), where('name', '>=', ''))
        );
        if (active && !facSnap.empty) {
          setFacilities(facSnap.docs.map((d) => d.data() as Facility));
        }

        const tagSnap = await getDocs(
          query(collection(db, 'experienceTags'), where('name', '>=', ''))
        );
        if (active && !tagSnap.empty) {
          setExperienceTags(tagSnap.docs.map((d) => d.data() as ExperienceTag));
        }

        const revSnap = await getDocs(
          query(collection(db, 'reviews'), where('isHidden', '==', false))
        );
        if (active && !revSnap.empty) {
          setReviews((prev) => mergeById(revSnap.docs.map((d) => d.data() as Review), prev));
        }

        const pubFaqSnap = await getDocs(
          query(collection(db, 'faqItems'), where('isPublished', '==', true))
        );
        if (active && !pubFaqSnap.empty) {
          const remotePublished = pubFaqSnap.docs.map((d) => d.data() as FAQItem);
          setFaqItems((prev) => mergeById(remotePublished, prev).sort((a, b) => a.order - b.order));
        }
      } catch {
        // Keep deterministic seed & local operational store if Firestore is empty or offline
      }
    }
    void loadPublicCollections();
    return () => {
      active = false;
    };
  }, []);

  // Derived user-scoped bookings & active wallet
  // SUPABASE AUTH: Changed from currentUser.id to currentUser.id
  const userBookings = currentUser
    ? bookings.filter((b) => b.userId === currentUser.id)
    : [];

  const wallet: Wallet | null = currentUser
    ? walletsByUser[currentUser.id] || {
        id: 'primary',
        userId: currentUser.id,
        balanceMinor: 0,
        currency: siteSettings.defaultCurrency,
        providerAccountRef: `WAL-${currentUser.id.slice(0, 8).toUpperCase()}`,
        updatedAtUtc: new Date().toISOString(),
      }
    : null;

  // --- Auth actions (SUPABASE) ---
  
  /**
   * SUPABASE AUTH: Register new user with email/password
   * Creates user in Supabase Auth + profiles in users & users_private tables
   */
  const registerWithEmail = useCallback(async (payload: RegisterEmailPayload) => {
    const clean = sanitizeProfileFields({
      name: payload.name,
      phone: payload.phone,
      accountType: payload.accountType,
      companyName: payload.companyName,
    });
    
    // Store draft for hydration after verification
    pendingDraftRef.current = {
      name: clean.name,
      phone: clean.phone,
      accountType: clean.accountType,
      companyName: clean.companyName,
    };

    try {
      // SUPABASE AUTH: Use helper function which handles signup + metadata
      await supabaseRegisterWithEmail({
        name: clean.name,
        email: payload.email,
        password: payload.password,
        phone: clean.phone,
        accountType: clean.accountType,
        companyName: clean.companyName,
      });
      
      // Note: Supabase sends verification email automatically
      // The user will be in auth.users but email_confirmed_at will be null until verified
    } catch (error: any) {
      // Map Supabase errors to user-friendly messages
      const friendlyMessage = mapSupabaseAuthError(error);
      throw new Error(friendlyMessage);
    }
  }, []);

  /**
   * SUPABASE AUTH: Sign in with email/password
   */
  const signInWithEmail = useCallback(async (email: string, password: string) => {
    try {
      await supabaseSignInWithEmail(email, password);
    } catch (error: any) {
      const friendlyMessage = mapSupabaseAuthError(error);
      throw new Error(friendlyMessage);
    }
  }, []);

  /**
   * SUPABASE AUTH: Sign in with Google OAuth
   * Redirects to Google OAuth flow, then returns to /auth/callback
   */
  const signInWithGoogle = useCallback(
    async (preferredAccountType?: AccountType, preferredCompanyName?: string) => {
      if (preferredAccountType) {
        pendingDraftRef.current = {
          name: '',
          accountType: preferredAccountType,
          companyName: preferredAccountType === 'corporate' ? preferredCompanyName || '' : '',
        };
      }
      
      try {
        // SUPABASE AUTH: Initiates OAuth redirect flow
        await supabaseSignInWithGoogle(preferredAccountType, preferredCompanyName);
        // User will be redirected to Google, then back to /auth/callback
      } catch (error: any) {
        const friendlyMessage = mapSupabaseAuthError(error);
        throw new Error(friendlyMessage);
      }
    },
    []
  );

  /**
   * SUPABASE AUTH: Link Google account (currently not implemented - would need re-authentication flow)
   * TODO: Implement account linking flow with Supabase
   */
  const linkGoogleAccount = useCallback(async () => {
    throw new Error('Account linking is not yet supported. Please contact support.');
    // Note: Supabase account linking requires a different approach than Firebase
    // Would need to use supabase.auth.linkIdentity() but this requires the user to
    // go through the OAuth flow again while signed in
  }, [hydrateSignedInUser]);

  /**
   * SUPABASE AUTH: Resend verification email
   */
  const resendVerificationEmail = useCallback(async () => {
    try {
      await supabaseResendVerificationEmail();
    } catch (error: any) {
      const friendlyMessage = mapSupabaseAuthError(error);
      throw new Error(friendlyMessage);
    }
  }, []);

  /**
   * SUPABASE AUTH: Refresh user verification status
   * Checks if email has been verified since last check
   */
  const refreshUserVerification = useCallback(async (): Promise<boolean> => {
    const supabase = createClient();
    const { data: { user }, error } = await supabase.auth.getUser();
    
    if (error || !user) return false;
    
    const emailVerified = Boolean(user.email_confirmed_at || user.confirmed_at);
    
    if (emailVerified) {
      setCurrentUser(user);
      await hydrateSignedInUser(user);
      return true;
    }
    
    return false;
  }, [hydrateSignedInUser]);

  /**
   * SUPABASE AUTH: Send password reset email
   */
  const sendPasswordReset = useCallback(async (email: string) => {
    try {
      await supabaseSendPasswordReset(email);
    } catch (error: any) {
      const friendlyMessage = mapSupabaseAuthError(error);
      throw new Error(friendlyMessage);
    }
  }, []);

  /**
   * SUPABASE AUTH: Change user password (requires current password for re-authentication)
   * Note: Supabase doesn't have a re-authenticate endpoint, so we validate by signing in
   */
  const changeUserPassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user || !user.email) {
      throw new Error('Please sign in with an email/password account to change your password.');
    }

    // Validate current password by attempting to sign in
    try {
      await supabaseSignInWithEmail(user.email, currentPassword);
    } catch (error: any) {
      throw new Error('Current password is incorrect.');
    }

    // Update to new password
    try {
      await supabaseUpdatePassword(newPassword);
    } catch (error: any) {
      const friendlyMessage = mapSupabaseAuthError(error);
      throw new Error(friendlyMessage);
    }
  }, []);

  /**
   * SUPABASE AUTH: Update user profile settings in Supabase users & users_private tables
   */
  const updateUserProfileSettings = useCallback(async (patch: ProfileSettingsPatch) => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) throw new Error('You must be signed in to update settings.');

    const clean = sanitizeProfileFields({
      name: patch.name,
      phone: patch.phone,
      accountType: patch.accountType,
      companyName: patch.companyName,
    });

    if (!clean.name) throw new Error('Full name is required.');
    if (clean.accountType === 'corporate' && !clean.companyName) {
      throw new Error('Company name is required for Corporate accounts.');
    }

    const emailVerified = Boolean(user.email_confirmed_at || user.confirmed_at);

    if (!emailVerified) {
      // For unverified users, store in draft and update local state only
      pendingDraftRef.current = clean;
      setUserProfile((prev) =>
        prev
          ? {
              ...prev,
              name: clean.name,
              phone: clean.phone,
              accountType: clean.accountType,
              companyName: clean.accountType === 'corporate' ? clean.companyName : undefined,
              promotionalEmailsOptIn: patch.promotionalEmailsOptIn,
            }
          : prev
      );
      return;
    }

    // SUPABASE AUTH: Update public profile in users table
    const publicPayload = {
      name: clean.name,
      account_type: clean.accountType,
      company_name: clean.accountType === 'corporate' ? clean.companyName : null,
    };

    try {
      await supabase
        .from('users')
        .update(publicPayload)
        .eq('id', user.id);
    } catch (err) {
      console.error('Failed to update public profile:', err);
      throw new Error('Failed to update profile. Please try again.');
    }

    // SUPABASE AUTH: Update private profile in users_private table
    const privatePayload = {
      phone: clean.phone || null,
      promotional_emails_opt_in: Boolean(patch.promotionalEmailsOptIn),
    };

    try {
      await supabase
        .from('users_private')
        .update(privatePayload)
        .eq('id', user.id);
    } catch (err) {
      console.error('Failed to update private profile:', err);
      throw new Error('Failed to update profile. Please try again.');
    }

    // Update local state
    setUserProfile((prev) => ({
      uid: user.id,
      email: (user.email || '').toLowerCase(),
      name: clean.name,
      phone: clean.phone,
      accountType: clean.accountType,
      companyName: clean.accountType === 'corporate' ? clean.companyName : undefined,
      googleLinked: isGoogleLinkedOnUser(user),
      emailVerified: true,
      promotionalEmailsOptIn: Boolean(patch.promotionalEmailsOptIn),
      createdAtUtc: prev?.createdAtUtc || new Date().toISOString(),
    }));
  }, []);

  /**
   * Toggle venue favourite status (still using Firestore - Phase 3 will migrate)
   * But updated to work with Supabase user
   */
  const toggleFavouriteVenue = useCallback(
    async (venueId: string): Promise<FavouriteToggleResult> => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) return 'requires_auth';
      
      const emailVerified = Boolean(user.email_confirmed_at || user.confirmed_at);
      if (!emailVerified) return 'requires_verification';

      const favRef = doc(db, 'users', user.id, 'favourites', venueId);
      const alreadySaved = favouriteVenueIds.includes(venueId);

      if (alreadySaved) {
        try {
          await deleteDoc(favRef);
          setFavouriteVenueIds((prev) => prev.filter((id) => id !== venueId));
          return 'removed';
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.DELETE,
            `users/${user.id}/favourites/${venueId}`
          );
        }
      } else {
        const payload = {
          id: venueId,
          userId: user.id,
          venueId,
          createdAtUtc: new Date().toISOString(),
        };
        try {
          await setDoc(favRef, payload);
          setFavouriteVenueIds((prev) => (prev.includes(venueId) ? prev : [...prev, venueId]));
          return 'added';
        } catch (err) {
          handleFirestoreError(
            err,
            OperationType.CREATE,
            `users/${user.id}/favourites/${venueId}`
          );
        }
      }
    },
    [favouriteVenueIds]
  );

  /**
   * SUPABASE AUTH: Sync and link guest bookings to authenticated user
   * Links bookings made as guest (by email) to the now-verified user account
   */
  const syncAndLinkGuestBookings = useCallback(async (): Promise<number> => {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    
    if (!user) return 0;
    
    const emailVerified = Boolean(user.email_confirmed_at || user.confirmed_at);
    if (!emailVerified || !user.email) return 0;

    const normalizedEmail = user.email.trim().toLowerCase();
    let newlyLinked = 0;

    setBookings((prev) =>
      prev.map((bk) => {
        if ((!bk.userId || bk.userId === '') && bk.guestEmail.toLowerCase() === normalizedEmail) {
          newlyLinked++;
          return { ...bk, userId: user.id };
        }
        return bk;
      })
    );

    try {
      const unlinkedQuery = query(
        collection(db, 'bookings'),
        where('userId', '==', ''),
        where('guestEmail', '==', normalizedEmail)
      );
      const unlinkedSnap = await getDocs(unlinkedQuery);
      for (const bookingDoc of unlinkedSnap.docs) {
        await updateDoc(doc(db, 'bookings', bookingDoc.id), { userId: user.id });
        newlyLinked++;
      }
    } catch {
      // Non-fatal
    }

    if (newlyLinked > 0) {
      setLinkedGuestBookingsCount((prev) => prev + newlyLinked);
    }
    return newlyLinked;
  }, []);

  /**
   * SUPABASE AUTH: Sign out current user
   */
  const signOutUser = useCallback(async () => {
    pendingDraftRef.current = null;
    try {
      await supabaseSignOut();
    } catch (error: any) {
      const friendlyMessage = mapSupabaseAuthError(error);
      throw new Error(friendlyMessage);
    }
  }, []);

  // --- Booking Request Submission ---
  const submitBookingRequest = useCallback(
    async (input: SubmitBookingInput) => {
      await runGuestGuard('booking_request', input.honeypot);

      const venue = venues.find((v) => v.id === input.venueId);
      if (!venue) throw new Error('Selected venue could not be found.');

      const nowIso = new Date().toISOString();
      const bookingId = generateSecureToken('id');
      const reference = generateBookingReference();
      // SUPABASE AUTH: Use userProfile.emailVerified and currentUser.id
      const verifiedUid = userProfile?.emailVerified && currentUser ? currentUser.id : '';

      const booking: Booking = {
        id: bookingId,
        reference,
        status: 'pending',
        venueId: venue.id,
        venueName: venue.name,
        venueSlug: venue.slug,
        userId: verifiedUid,
        guestName: input.guestName.trim().slice(0, 120),
        guestEmail: input.guestEmail.trim().toLowerCase().slice(0, 160),
        guestPhone: input.guestPhone.trim().slice(0, 40),
        date: input.date,
        preferredTime: input.preferredTime,
        guestCount: Math.max(1, Math.min(50000, Number(input.guestCount) || 1)),
        occasion: input.occasion.trim().slice(0, 120),
        bookingType: input.bookingType,
        specialRequests: input.specialRequests?.trim().slice(0, 1500) || undefined,
        eventServiceLevel: input.eventServiceLevel || undefined,
        selectedAddOnIds:
          input.selectedAddOnIds && input.selectedAddOnIds.length > 0
            ? input.selectedAddOnIds.slice(0, 10)
            : undefined,
        currency: venue.currency || siteSettings.defaultCurrency,
        createdAtUtc: nowIso,
      };

      const historyEntry: BookingStatusHistory = {
        id: generateSecureToken('id'),
        bookingId,
        fromStatus: 'none',
        toStatus: 'pending',
        actor: verifiedUid ? booking.guestEmail : 'guest_visitor',
        note: 'Booking request submitted via Decompress.',
        timestampUtc: nowIso,
      };

      setBookings((prev) => [booking, ...prev]);
      setBookingHistory((prev) => [historyEntry, ...prev]);

      if (verifiedUid) {
        try {
          await setDoc(doc(db, 'bookings', booking.id), stripUndefined({ ...booking }));
          await setDoc(
            doc(db, 'bookings', booking.id, 'history', historyEntry.id),
            historyEntry
          );
        } catch {
          // Persisted locally as fallback
        }
      }

      recordEmail('booking_received', {
        recipientName: booking.guestName,
        recipientEmail: booking.guestEmail,
        reference: booking.reference,
        venueName: booking.venueName,
        eventDate: booking.date,
        preferredTime: booking.preferredTime,
        guestCount: booking.guestCount,
      });

      let linkedEventRequest: EventPlanningRequest | undefined;
      if (input.eventServiceLevel || (input.selectedAddOnIds && input.selectedAddOnIds.length > 0)) {
        const serviceLevel: EventServiceLevel =
          input.eventServiceLevel || 'event_planning_assistance';
        linkedEventRequest = {
          id: generateSecureToken('id'),
          reference: generateEventRequestReference(),
          userId: verifiedUid,
          guestName: booking.guestName,
          guestEmail: booking.guestEmail,
          guestPhone: booking.guestPhone,
          serviceLevel,
          occasion: booking.occasion,
          date: booking.date,
          location: `${venue.name}, ${venue.neighbourhood}`,
          guestCount: booking.guestCount,
          budgetMinor: venue.budgetMinMinor,
          currency: booking.currency,
          assistanceNeeded:
            booking.specialRequests ||
            `Attached to venue booking ${booking.reference} at ${venue.name}.`,
          selectedAddOnIds: input.selectedAddOnIds || [],
          status: 'new',
          linkedBookingId: booking.id,
          createdAtUtc: nowIso,
        };
        setEventPlanningRequests((prev) => [linkedEventRequest!, ...prev]);
        if (verifiedUid) {
          try {
            await setDoc(
              doc(db, 'eventPlanningRequests', linkedEventRequest.id),
              stripUndefined({ ...linkedEventRequest })
            );
          } catch {
            // Non-fatal
          }
        }
        recordEmail('event_request_received', {
          recipientName: linkedEventRequest.guestName,
          recipientEmail: linkedEventRequest.guestEmail,
          reference: linkedEventRequest.reference,
          eventDate: linkedEventRequest.date,
          guestCount: linkedEventRequest.guestCount,
          serviceLevelLabel: formatEventServiceLevelLabel(linkedEventRequest.serviceLevel),
        });
      }

      return { booking, eventRequest: linkedEventRequest };
    },
    [venues, currentUser, siteSettings.defaultCurrency, recordEmail]
  );

  // --- Admin Booking Status Transition ---
  const adminTransitionBookingStatus = useCallback(
    async (
      bookingId: string,
      toStatus: BookingStatus,
      options?: AdminBookingTransitionOptions
    ) => {
      const target = bookings.find((b) => b.id === bookingId);
      if (!target) throw new Error('Booking not found.');

      if (!canTransitionBookingStatus(target.status, toStatus)) {
        throw new Error(
          `Invalid booking transition from "${target.status}" to "${toStatus}".`
        );
      }

      if (toStatus === 'approved') {
        if (typeof options?.amountDueMinor !== 'number' || options.amountDueMinor <= 0) {
          throw new Error('Please enter a confirmed Amount Due greater than zero to approve.');
        }
      }
      if (toStatus === 'cancelled' && !options?.cancellationReason?.trim()) {
        throw new Error('Please provide a cancellation reason.');
      }

      const nowIso = new Date().toISOString();
      const reviewToken =
        toStatus === 'completed' ? generateSecureToken('rev') : target.reviewToken;

      const updated: Booking = {
        ...target,
        status: toStatus,
        amountDueMinor:
          toStatus === 'approved' ? options?.amountDueMinor : target.amountDueMinor,
        cancellationReason:
          toStatus === 'cancelled'
            ? options?.cancellationReason?.trim().slice(0, 500)
            : target.cancellationReason,
        reviewToken,
      };

      const historyEntry: BookingStatusHistory = {
        id: generateSecureToken('id'),
        bookingId: target.id,
        fromStatus: target.status,
        toStatus,
        actor: currentUser?.email || 'decompress_admin',
        note:
          options?.note?.trim() ||
          (toStatus === 'cancelled'
            ? `Cancelled: ${options?.cancellationReason}`
            : `Status updated from ${target.status} to ${toStatus}.`),
        timestampUtc: nowIso,
      };

      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));
      setBookingHistory((prev) => [historyEntry, ...prev]);

      let createdPayment: Payment | undefined;
      if (toStatus === 'approved' && updated.amountDueMinor) {
        createdPayment = MockSandboxProvider.createCheckout({
          bookingId: updated.id,
          bookingReference: updated.reference,
          amountMinor: updated.amountDueMinor,
          currency: updated.currency,
          method:
            siteSettings.guestPaymentMode === 'wallet_only'
              ? 'wallet'
              : 'guest_checkout_link',
          userId: updated.userId,
        });
        setPayments((prev) => [createdPayment!, ...prev]);

        if (isAdminUser) {
          try {
            await setDoc(
              doc(db, 'payments', createdPayment.id),
              stripUndefined({
                ...createdPayment,
                userId: updated.userId || '',
              })
            );
          } catch {
            // Non-fatal
          }
        }

        const payUrl =
          typeof window !== 'undefined'
            ? `${window.location.origin}/pay/${createdPayment.guestPayToken}`
            : `/pay/${createdPayment.guestPayToken}`;

        recordEmail('booking_approved', {
          recipientName: updated.guestName,
          recipientEmail: updated.guestEmail,
          reference: updated.reference,
          venueName: updated.venueName,
          eventDate: updated.date,
          amountMinor: updated.amountDueMinor,
          currency: updated.currency,
          payUrl,
          walletOnlyNotice: siteSettings.guestPaymentMode === 'wallet_only',
        });
      } else if (toStatus === 'unavailable') {
        recordEmail('booking_unavailable', {
          recipientName: updated.guestName,
          recipientEmail: updated.guestEmail,
          reference: updated.reference,
          venueName: updated.venueName,
          eventDate: updated.date,
        });
      } else if (toStatus === 'cancelled') {
        recordEmail('booking_cancelled', {
          recipientName: updated.guestName,
          recipientEmail: updated.guestEmail,
          reference: updated.reference,
          venueName: updated.venueName,
          cancellationReason: updated.cancellationReason,
        });
      } else if (toStatus === 'completed' && reviewToken) {
        const reviewUrl =
          typeof window !== 'undefined'
            ? `${window.location.origin}/review/${reviewToken}`
            : `/review/${reviewToken}`;
        recordEmail('review_request', {
          recipientName: updated.guestName,
          recipientEmail: updated.guestEmail,
          reference: updated.reference,
          venueName: updated.venueName,
          reviewUrl,
        });
      }

      if (isAdminUser) {
        try {
          await setDoc(doc(db, 'bookings', updated.id), stripUndefined({ ...updated }));
          await setDoc(
            doc(db, 'bookings', updated.id, 'history', historyEntry.id),
            historyEntry
          );
        } catch {
          // Local state remains authoritative in sandbox if doc wasn't initially in Firestore
        }
      }

      return { booking: updated, payment: createdPayment };
    },
    [bookings, currentUser, isAdminUser, siteSettings.guestPaymentMode, recordEmail]
  );

  // --- Signature-Verified & Idempotent Checkout Completion ---
  const completePaymentCheckout = useCallback(
    async (
      guestPayToken: string,
      method: 'guest_checkout_link' | 'wallet' | 'card_sandbox'
    ) => {
      const payment = payments.find((p) => p.guestPayToken === guestPayToken);
      if (!payment) throw new Error('Payment link is invalid or has expired.');

      const booking = bookings.find((b) => b.id === payment.bookingId);
      if (!booking) throw new Error('Associated booking could not be found.');

      // Idempotency short-circuit if already confirmed & paid
      const existingInvoice = invoices.find((inv) => inv.bookingId === booking.id);
      if (payment.status === 'succeeded' && booking.status === 'confirmed' && existingInvoice) {
        return { booking, payment, invoice: existingInvoice, duplicate: true };
      }

      if (booking.status !== 'approved') {
        throw new Error(
          `This booking is currently "${booking.status}" and cannot accept payment.`
        );
      }

      const webhookResult = await MockSandboxProvider.verifyWebhook({
        eventId: `evt_${payment.providerReference}`,
        bookingReference: booking.reference,
        providerReference: payment.providerReference,
        amountMinor: payment.amountMinor,
        currency: payment.currency,
      });

      if (!webhookResult.verified) {
        throw new Error(webhookResult.error || 'Payment webhook verification failed.');
      }

      if (webhookResult.duplicate && existingInvoice) {
        return { booking, payment, invoice: existingInvoice, duplicate: true };
      }

      const nowIso = new Date().toISOString();
      const paidPayment: Payment = {
        ...payment,
        status: 'succeeded',
        method,
      };
      const confirmedBooking: Booking = {
        ...booking,
        status: 'confirmed',
      };

      const invoice: Invoice = {
        id: generateSecureToken('id'),
        bookingId: booking.id,
        bookingReference: booking.reference,
        invoiceNumber: generateInvoiceNumber(),
        venueName: booking.venueName,
        eventDate: booking.date,
        customerName: booking.guestName,
        customerEmail: booking.guestEmail,
        companyName:
          currentUser && booking.userId === currentUser.id
            ? userProfile?.companyName
            : undefined,
        lineItems: [
          {
            description: `${booking.venueName} — ${booking.occasion} (${booking.guestCount} guests)`,
            amountMinor: payment.amountMinor,
          },
        ],
        discountOrFeeMinor: 0,
        amountPaidMinor: payment.amountMinor,
        currency: payment.currency,
        status: 'paid',
        issuedAtUtc: nowIso,
      };

      const historyEntry: BookingStatusHistory = {
        id: generateSecureToken('id'),
        bookingId: booking.id,
        fromStatus: 'approved',
        toStatus: 'confirmed',
        actor: `payment_webhook:${payment.provider}`,
        note: `Payment ${payment.providerReference} verified via HMAC webhook. Invoice ${invoice.invoiceNumber} issued.`,
        timestampUtc: nowIso,
      };

      // Initialize Admin-Only Settlement record with zero hard-coded commercial formulas
      const initialSettlement: Settlement = {
        id: booking.id,
        bookingId: booking.id,
        bookingReference: booking.reference,
        customerAmountReceivedMinor: payment.amountMinor,
        venueBillAmountMinor: 0,
        agreedDiscountMinor: 0,
        decompressShareMinor: 0,
        amountPayableToVenueMinor: 0,
        amountRetainedMinor: 0,
        currency: payment.currency,
        settlementStatus: 'unreconciled',
        updatedBy: 'system_on_payment',
        updatedAtUtc: nowIso,
      };

      setPayments((prev) => prev.map((p) => (p.id === paidPayment.id ? paidPayment : p)));
      setBookings((prev) =>
        prev.map((b) => (b.id === confirmedBooking.id ? confirmedBooking : b))
      );
      setInvoices((prev) => [invoice, ...prev]);
      setBookingHistory((prev) => [historyEntry, ...prev]);
      setSettlements((prev) =>
        prev.some((s) => s.bookingId === booking.id) ? prev : [initialSettlement, ...prev]
      );

      recordEmail('booking_confirmed', {
        recipientName: confirmedBooking.guestName,
        recipientEmail: confirmedBooking.guestEmail,
        reference: confirmedBooking.reference,
        venueName: confirmedBooking.venueName,
        eventDate: confirmedBooking.date,
        preferredTime: confirmedBooking.preferredTime,
        invoiceNumber: invoice.invoiceNumber,
        amountMinor: invoice.amountPaidMinor,
        currency: invoice.currency,
      });

      if (userProfile?.emailVerified) {
        try {
          await setDoc(doc(db, 'bookings', confirmedBooking.id), stripUndefined({ ...confirmedBooking }));
          await setDoc(
            doc(db, 'payments', paidPayment.id),
            stripUndefined({ ...paidPayment, userId: confirmedBooking.userId || '' })
          );
          await setDoc(
            doc(db, 'invoices', invoice.id),
            stripUndefined({ ...invoice, userId: confirmedBooking.userId || '' })
          );
          await setDoc(
            doc(db, 'bookings', confirmedBooking.id, 'history', historyEntry.id),
            historyEntry
          );
          if (isAdminUser) {
            await setDoc(
              doc(db, 'settlements', initialSettlement.bookingId),
              stripUndefined({ ...initialSettlement })
            );
          }
        } catch {
          // Non-fatal in guest/sandbox mode
        }
      }

      return { booking: confirmedBooking, payment: paidPayment, invoice, duplicate: false };
    },
    [payments, bookings, invoices, currentUser, userProfile, isAdminUser, recordEmail]
  );

  // --- Admin-Only Settlement Tracking ---
  const adminSaveSettlement = useCallback(
    async (bookingId: string, patch: SettlementPatch) => {
      const booking = bookings.find((b) => b.id === bookingId);
      if (!booking) throw new Error('Booking not found for settlement.');

      const nowIso = new Date().toISOString();
      const updated: Settlement = {
        id: bookingId,
        bookingId,
        bookingReference: booking.reference,
        customerAmountReceivedMinor: Math.max(0, Math.round(patch.customerAmountReceivedMinor)),
        venueBillAmountMinor: Math.max(0, Math.round(patch.venueBillAmountMinor)),
        venueBillFileName: patch.venueBillFileName?.trim() || undefined,
        agreedDiscountMinor: Math.round(patch.agreedDiscountMinor),
        decompressShareMinor: Math.round(patch.decompressShareMinor),
        amountPayableToVenueMinor: Math.round(patch.amountPayableToVenueMinor),
        amountRetainedMinor: Math.round(patch.amountRetainedMinor),
        currency: booking.currency,
        settlementStatus: patch.settlementStatus,
        settledAtUtc: patch.settlementStatus === 'settled' ? nowIso : undefined,
        updatedBy: currentUser?.email || 'decompress_admin',
        updatedAtUtc: nowIso,
      };

      setSettlements((prev) => {
        const exists = prev.some((s) => s.bookingId === bookingId);
        return exists
          ? prev.map((s) => (s.bookingId === bookingId ? updated : s))
          : [updated, ...prev];
      });

      if (isAdminUser) {
        try {
          await setDoc(doc(db, 'settlements', bookingId), stripUndefined({ ...updated }));
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `settlements/${bookingId}`);
        }
      }

      return updated;
    },
    [bookings, currentUser, isAdminUser]
  );

  // --- Event Planning Requests ---
  const submitEventPlanningRequest = useCallback(
    async (input: SubmitEventRequestInput) => {
      await runGuestGuard('event_planning_request', input.honeypot);

      const nowIso = new Date().toISOString();
      // SUPABASE AUTH: Safely get user ID only if verified
      const verifiedUid = userProfile?.emailVerified && currentUser ? currentUser.id : '';
      const request: EventPlanningRequest = {
        id: generateSecureToken('id'),
        reference: generateEventRequestReference(),
        userId: verifiedUid,
        guestName: input.guestName.trim().slice(0, 120),
        guestEmail: input.guestEmail.trim().toLowerCase().slice(0, 160),
        guestPhone: input.guestPhone.trim().slice(0, 40),
        serviceLevel: input.serviceLevel,
        occasion: input.occasion.trim().slice(0, 120),
        date: input.date,
        location: input.location.trim().slice(0, 160),
        guestCount: Math.max(1, Math.min(50000, Number(input.guestCount) || 1)),
        budgetMinor: Math.max(0, Math.round(input.budgetMinor)),
        currency: siteSettings.defaultCurrency,
        assistanceNeeded: input.assistanceNeeded.trim().slice(0, 2000),
        selectedAddOnIds: input.selectedAddOnIds.slice(0, 10),
        status: 'new',
        linkedBookingId: input.linkedBookingId || undefined,
        createdAtUtc: nowIso,
      };

      setEventPlanningRequests((prev) => [request, ...prev]);

      if (verifiedUid) {
        try {
          await setDoc(
            doc(db, 'eventPlanningRequests', request.id),
            stripUndefined({ ...request })
          );
        } catch {
          // Persisted locally
        }
      }

      recordEmail('event_request_received', {
        recipientName: request.guestName,
        recipientEmail: request.guestEmail,
        reference: request.reference,
        eventDate: request.date,
        guestCount: request.guestCount,
        serviceLevelLabel: formatEventServiceLevelLabel(request.serviceLevel),
      });

      return request;
    },
    [currentUser, siteSettings.defaultCurrency, recordEmail]
  );

  const adminUpdateEventRequest = useCallback(
    async (
      requestId: string,
      patch: { status: EventRequestStatus; quotedAmountMinor?: number | null; notes?: string }
    ) => {
      const target = eventPlanningRequests.find((r) => r.id === requestId);
      if (!target) throw new Error('Event planning request not found.');

      const updated: EventPlanningRequest = {
        ...target,
        status: patch.status,
        quotedAmountMinor:
          typeof patch.quotedAmountMinor === 'number'
            ? Math.max(0, Math.round(patch.quotedAmountMinor))
            : target.quotedAmountMinor,
        notes: patch.notes?.trim().slice(0, 1500) || target.notes,
      };

      setEventPlanningRequests((prev) =>
        prev.map((r) => (r.id === requestId ? updated : r))
      );

      if (
        patch.status === 'quoted' &&
        typeof updated.quotedAmountMinor === 'number' &&
        updated.quotedAmountMinor > 0
      ) {
        recordEmail('event_quote_ready', {
          recipientName: updated.guestName,
          recipientEmail: updated.guestEmail,
          reference: updated.reference,
          amountMinor: updated.quotedAmountMinor,
          currency: updated.currency,
          serviceLevelLabel: formatEventServiceLevelLabel(updated.serviceLevel),
        });
      }

      if (isAdminUser) {
        try {
          await setDoc(
            doc(db, 'eventPlanningRequests', requestId),
            stripUndefined({ ...updated })
          );
        } catch {
          // Non-fatal if doc was guest-submitted locally
        }
      }

      return updated;
    },
    [eventPlanningRequests, isAdminUser, recordEmail]
  );

  // --- Provider-Backed Wallet Mirror ---
  const fundWallet = useCallback(
    async (amountMinor: number) => {
      if (!siteSettings.walletEnabled) {
        throw new Error('Wallet is currently disabled in site settings.');
      }
      // SUPABASE AUTH: Check both currentUser and emailVerified from userProfile
      if (!currentUser || !userProfile?.emailVerified) {
        throw new Error('Please sign in and verify your email to fund your wallet.');
      }
      if (!Number.isFinite(amountMinor) || amountMinor <= 0) {
        throw new Error('Please enter a valid funding amount.');
      }

      const cleanAmount = Math.round(amountMinor);
      const nowIso = new Date().toISOString();
      const currentWallet: Wallet = walletsByUser[currentUser.id] || {
        id: 'primary',
        userId: currentUser.id,
        balanceMinor: 0,
        currency: siteSettings.defaultCurrency,
        providerAccountRef: `WAL-${currentUser.id.slice(0, 8).toUpperCase()}`,
        updatedAtUtc: nowIso,
      };

      const nextWallet: Wallet = {
        ...currentWallet,
        balanceMinor: currentWallet.balanceMinor + cleanAmount,
        updatedAtUtc: nowIso,
      };

      const tx: WalletTransaction = {
        id: generateSecureToken('tx'),
        walletId: nextWallet.id,
        userId: currentUser.id,
        type: 'funding',
        amountMinor: cleanAmount,
        currency: nextWallet.currency,
        status: 'succeeded',
        providerReference: `FND-${generateSecureToken('tx').slice(-8).toUpperCase()}`,
        description: 'Wallet funding via fintech provider (Sandbox)',
        createdAtUtc: nowIso,
      };

      setWalletsByUser((prev) => ({ ...prev, [currentUser.id]: nextWallet }));
      setWalletTransactions((prev) => [tx, ...prev]);

      try {
        await setDoc(doc(db, 'users', currentUser.id, 'wallet', 'primary'), nextWallet);
        await setDoc(
          doc(db, 'users', currentUser.id, 'walletTransactions', tx.id),
          stripUndefined({ ...tx })
        );
      } catch {
        // Local wallet mirror kept in sync
      }

      return tx;
    },
    [siteSettings.walletEnabled, siteSettings.defaultCurrency, currentUser, walletsByUser]
  );

  const payBookingWithWallet = useCallback(
    async (bookingId: string) => {
      if (!siteSettings.walletEnabled) {
        throw new Error('Wallet payments are currently disabled.');
      }
      // SUPABASE AUTH: Check both currentUser and emailVerified from userProfile
      if (!currentUser || !userProfile?.emailVerified) {
        throw new Error('Please sign in with a verified email to pay using your wallet.');
      }
      const booking = bookings.find((b) => b.id === bookingId);
      if (!booking || booking.status !== 'approved' || !booking.amountDueMinor) {
        throw new Error('This booking is not eligible for wallet payment.');
      }

      const activeWallet = walletsByUser[currentUser.id];
      if (!activeWallet || activeWallet.balanceMinor < booking.amountDueMinor) {
        throw new Error('Insufficient wallet balance. Please fund your wallet first.');
      }

      const payment = payments.find(
        (p) => p.bookingId === booking.id && p.status === 'pending'
      );
      if (!payment) {
        throw new Error('No pending payment record found for this booking.');
      }

      const result = await completePaymentCheckout(payment.guestPayToken, 'wallet');
      if (!result.duplicate) {
        const nowIso = new Date().toISOString();
        const nextWallet: Wallet = {
          ...activeWallet,
          balanceMinor: activeWallet.balanceMinor - booking.amountDueMinor,
          updatedAtUtc: nowIso,
        };
        const tx: WalletTransaction = {
          id: generateSecureToken('tx'),
          walletId: nextWallet.id,
          userId: currentUser.id,
          type: 'booking_payment',
          amountMinor: booking.amountDueMinor,
          currency: booking.currency,
          status: 'succeeded',
          providerReference: payment.providerReference,
          bookingReference: booking.reference,
          description: `Booking payment for ${booking.venueName} (${booking.reference})`,
          createdAtUtc: nowIso,
        };
        setWalletsByUser((prev) => ({ ...prev, [currentUser.id]: nextWallet }));
        setWalletTransactions((prev) => [tx, ...prev]);

        try {
          await setDoc(doc(db, 'users', currentUser.id, 'wallet', 'primary'), nextWallet);
          await setDoc(
            doc(db, 'users', currentUser.id, 'walletTransactions', tx.id),
            stripUndefined({ ...tx })
          );
        } catch {
          // Non-fatal
        }
      }

      return { booking: result.booking, invoice: result.invoice };
    },
    [
      siteSettings.walletEnabled,
      currentUser,
      bookings,
      walletsByUser,
      payments,
      completePaymentCheckout,
    ]
  );

  // --- Verified Reviews ---
  const submitVerifiedReview = useCallback(
    async (input: SubmitReviewInput) => {
      const rating = Math.round(Number(input.rating));
      if (rating < 1 || rating > 5) {
        throw new Error('Please choose a star rating between 1 and 5.');
      }

      const targetBooking = input.reviewToken
        ? bookings.find((b) => b.reviewToken === input.reviewToken)
        : bookings.find((b) => b.id === input.bookingId);

      if (!targetBooking) {
        throw new Error('This review link is invalid or has already been used.');
      }
      if (targetBooking.status !== 'completed') {
        throw new Error('Verified reviews can only be submitted for completed bookings.');
      }
      if (reviews.some((r) => r.bookingId === targetBooking.id)) {
        throw new Error('A Verified review has already been submitted for this booking.');
      }

      const nowIso = new Date().toISOString();
      const review: Review = {
        id: generateSecureToken('id'),
        bookingId: targetBooking.id,
        bookingReference: targetBooking.reference,
        venueId: targetBooking.venueId,
        venueName: targetBooking.venueName,
        reviewerName: targetBooking.guestName,
        rating,
        venueFeedback: input.venueFeedback?.trim().slice(0, 1500) || undefined,
        experienceFeedback: input.experienceFeedback?.trim().slice(0, 1500) || undefined,
        isVerified: true,
        isHidden: false,
        createdAtUtc: nowIso,
      };

      const nextReviews = [review, ...reviews];
      setReviews(nextReviews);
      recalcVenueRating(targetBooking.venueId, nextReviews);

      // Consume one-time reviewToken on booking
      setBookings((prev) =>
        prev.map((b) =>
          b.id === targetBooking.id ? { ...b, reviewToken: undefined } : b
        )
      );

      if (userProfile?.emailVerified) {
        try {
          await setDoc(doc(db, 'reviews', review.id), stripUndefined({ ...review }));
        } catch {
          // Kept locally for guest/sandbox review token submissions
        }
      }

      return review;
    },
    [bookings, reviews, currentUser, recalcVenueRating]
  );

  const adminToggleReviewHidden = useCallback(
    async (reviewId: string) => {
      const target = reviews.find((r) => r.id === reviewId);
      if (!target) return;
      const updated: Review = { ...target, isHidden: !target.isHidden };
      const nextReviews = reviews.map((r) => (r.id === reviewId ? updated : r));
      setReviews(nextReviews);
      recalcVenueRating(target.venueId, nextReviews);

      if (isAdminUser) {
        try {
          await updateDoc(doc(db, 'reviews', reviewId), { isHidden: updated.isHidden });
        } catch {
          // Non-fatal
        }
      }
    },
    [reviews, isAdminUser, recalcVenueRating]
  );

  // --- Live FAQ CMS ---
  const adminSaveFaqItem = useCallback(
    async (item: FAQItem) => {
      setFaqItems((prev) => {
        const exists = prev.some((f) => f.id === item.id);
        const next = exists ? prev.map((f) => (f.id === item.id ? item : f)) : [...prev, item];
        return next.sort((a, b) => a.order - b.order);
      });
      if (isAdminUser) {
        try {
          await setDoc(doc(db, 'faqItems', item.id), stripUndefined({ ...item }));
        } catch {
          // Non-fatal
        }
      }
    },
    [isAdminUser]
  );

  const adminToggleFaqPublished = useCallback(
    async (itemId: string) => {
      const target = faqItems.find((f) => f.id === itemId);
      if (!target) return;
      const updated: FAQItem = { ...target, isPublished: !target.isPublished };
      setFaqItems((prev) => prev.map((f) => (f.id === itemId ? updated : f)));
      if (isAdminUser) {
        try {
          await setDoc(doc(db, 'faqItems', itemId), stripUndefined({ ...updated }));
        } catch {
          // Non-fatal
        }
      }
    },
    [faqItems, isAdminUser]
  );

  // --- Public Support Enquiries ---
  const submitSupportEnquiry = useCallback(
    async (input: SubmitSupportEnquiryInput) => {
      await runGuestGuard('support_enquiry', input.honeypot);

      const enquiry: SupportEnquiry = {
        id: generateSecureToken('id'),
        name: input.name.trim().slice(0, 120),
        email: input.email.trim().toLowerCase().slice(0, 160),
        phone: input.phone?.trim().slice(0, 40) || undefined,
        bookingReference: input.bookingReference?.trim().toUpperCase().slice(0, 30) || undefined,
        message: input.message.trim().slice(0, 2000),
        status: 'open',
        createdAtUtc: new Date().toISOString(),
      };

      setSupportEnquiries((prev) => [enquiry, ...prev]);

      if (userProfile?.emailVerified) {
        try {
          await setDoc(
            doc(db, 'supportEnquiries', enquiry.id),
            stripUndefined({ ...enquiry })
          );
        } catch {
          // Persisted locally
        }
      }

      return enquiry;
    },
    [currentUser]
  );

  const adminUpdateSupportEnquiryStatus = useCallback(
    async (enquiryId: string, status: SupportEnquiryStatus) => {
      setSupportEnquiries((prev) =>
        prev.map((e) => (e.id === enquiryId ? { ...e, status } : e))
      );
      if (isAdminUser) {
        try {
          await updateDoc(doc(db, 'supportEnquiries', enquiryId), { status });
        } catch {
          // Non-fatal
        }
      }
    },
    [isAdminUser]
  );

  // --- Admin Venue & Site Settings ---
  const adminSaveVenue = useCallback(
    async (venue: Venue) => {
      setVenues((prev) => {
        const exists = prev.some((v) => v.id === venue.id);
        return exists ? prev.map((v) => (v.id === venue.id ? venue : v)) : [venue, ...prev];
      });
      if (isAdminUser) {
        try {
          await setDoc(doc(db, 'venues', venue.id), stripUndefined({ ...venue }));
        } catch {
          // Non-fatal
        }
      }
    },
    [isAdminUser]
  );

  const adminUpdateSiteSettings = useCallback(
    async (settings: SiteSettings) => {
      setSiteSettings(settings);
      if (isAdminUser) {
        try {
          await setDoc(
            doc(db, 'siteSettings', 'global'),
            stripUndefined({
              supportEmail: settings.supportEmail,
              supportPhone: settings.supportPhone,
              supportHours: settings.supportHours,
              guestPaymentMode: settings.guestPaymentMode,
              walletEnabled: settings.walletEnabled,
              defaultCurrency: settings.defaultCurrency,
              defaultTimezone: settings.defaultTimezone,
            })
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, 'siteSettings/global');
        }
      }
    },
    [isAdminUser]
  );

  const syncSeedDataToFirestore = useCallback(async () => {
    setIsSeedingFirestore(true);
    setFirestoreSeedStatus('Seeding reference collections and 18 sample venues to Firestore...');
    try {
      await setDoc(
        doc(db, 'siteSettings', 'global'),
        stripUndefined({
          supportEmail: siteSettings.supportEmail,
          supportPhone: siteSettings.supportPhone,
          supportHours: siteSettings.supportHours,
          guestPaymentMode: siteSettings.guestPaymentMode,
          walletEnabled: siteSettings.walletEnabled,
          defaultCurrency: siteSettings.defaultCurrency,
          defaultTimezone: siteSettings.defaultTimezone,
        })
      );

      for (const loc of SEED_LOCATIONS) {
        await setDoc(doc(db, 'locations', loc.id), loc);
      }
      for (const cat of SEED_CATEGORIES) {
        await setDoc(doc(db, 'categories', cat.id), cat);
      }
      for (const fac of SEED_FACILITIES) {
        await setDoc(doc(db, 'facilities', fac.id), fac);
      }
      for (const tag of SEED_EXPERIENCE_TAGS) {
        await setDoc(doc(db, 'experienceTags', tag.id), tag);
      }
      for (const venue of venues) {
        await setDoc(doc(db, 'venues', venue.id), stripUndefined({ ...venue }));
      }
      for (const topic of SEED_FAQ_TOPICS) {
        await setDoc(doc(db, 'faqTopics', topic.id), topic);
      }
      for (const item of faqItems) {
        await setDoc(doc(db, 'faqItems', item.id), stripUndefined({ ...item }));
      }
      for (const addOn of SEED_ADD_ONS) {
        await setDoc(doc(db, 'addOns', addOn.id), stripUndefined({ ...addOn }));
      }

      setFirestoreSeedStatus(
        `Successfully synced ${venues.length} venues, ${SEED_CATEGORIES.length} categories, ${SEED_LOCATIONS.length} locations, ${SEED_FACILITIES.length} facilities, ${SEED_EXPERIENCE_TAGS.length} experience tags, ${SEED_ADD_ONS.length} add-ons, and ${faqItems.length} FAQ records to Firestore.`
      );
    } catch (error) {
      setFirestoreSeedStatus(
        `Firestore seed failed: ${error instanceof Error ? error.message : String(error)}`
      );
    } finally {
      setIsSeedingFirestore(false);
    }
  }, [siteSettings, venues, faqItems]);

  return (
    <DecompressContext.Provider
      value={{
        currentUser,
        userProfile,
        profileLoading,
        authReady,
        isAdminUser,
        categories,
        locations,
        facilities,
        experienceTags,
        venues,
        addOns,
        faqTopics,
        faqItems,
        siteSettings,
        favouriteVenueIds,
        bookings,
        userBookings,
        bookingHistory,
        payments,
        invoices,
        wallet,
        walletTransactions: currentUser
          ? walletTransactions.filter((t) => t.userId === currentUser.id)
          : [],
        settlements,
        eventPlanningRequests,
        reviews,
        supportEnquiries,
        emailLogs,
        linkedGuestBookingsCount,
        isSeedingFirestore,
        firestoreSeedStatus,
        registerWithEmail,
        signInWithEmail,
        signInWithGoogle,
        linkGoogleAccount,
        resendVerificationEmail,
        refreshUserVerification,
        sendPasswordReset,
        changeUserPassword,
        updateUserProfileSettings,
        toggleFavouriteVenue,
        syncAndLinkGuestBookings,
        signOutUser,
        syncSeedDataToFirestore,
        submitBookingRequest,
        adminTransitionBookingStatus,
        completePaymentCheckout,
        adminSaveSettlement,
        submitEventPlanningRequest,
        adminUpdateEventRequest,
        fundWallet,
        payBookingWithWallet,
        submitVerifiedReview,
        adminToggleReviewHidden,
        adminSaveFaqItem,
        adminToggleFaqPublished,
        submitSupportEnquiry,
        adminUpdateSupportEnquiryStatus,
        adminSaveVenue,
        adminUpdateSiteSettings,
      }}
    >
      {children}
    </DecompressContext.Provider>
  );
}

export function useDecompress(): DecompressContextValue {
  const ctx = useContext(DecompressContext);
  if (!ctx) {
    throw new Error('useDecompress must be used within a DecompressProvider');
  }
  return ctx;
}
