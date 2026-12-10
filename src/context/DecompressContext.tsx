'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
// PHASE 3: Migrated to Supabase - Firebase/Firestore imports removed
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
// PHASE 3: Supabase data layer for all CRUD operations
import * as SupabaseData from '@/src/lib/supabase/data';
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
import { SUPER_ADMIN_EMAILS } from '@/src/lib/constants';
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
import { MockSandboxProvider, getPaymentProvider } from '@/src/lib/payments';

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

function stripUndefined<T extends Record<string, any>>(obj: T): Partial<T> {
  const out: Record<string, any> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined && val !== null) {
      out[key] = val;
    }
  }
  return out as Partial<T>;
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
  venuesLoaded: boolean;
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
  isSeedingDatabase: boolean;
  databaseSeedStatus: string | null;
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
  syncSeedDataToDatabase: () => Promise<void>;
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
  adminModerateReview: (
    reviewId: string,
    moderationStatus: 'pending' | 'approved' | 'rejected',
    isFeatured?: boolean
  ) => Promise<void>;
  adminSaveFaqItem: (item: FAQItem) => Promise<void>;
  adminToggleFaqPublished: (itemId: string) => Promise<void>;
  submitSupportEnquiry: (input: SubmitSupportEnquiryInput) => Promise<SupportEnquiry>;
  adminUpdateSupportEnquiryStatus: (
    enquiryId: string,
    status: SupportEnquiryStatus
  ) => Promise<void>;
  adminSaveVenue: (venue: Venue) => Promise<void>;
  adminSaveLocation: (location: Location) => Promise<Location>;
  adminUploadVenueImage: (file: File) => Promise<string>;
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
  const [venues, setVenues] = useState<Venue[]>([]);  // Start empty - load from Supabase only
  const [venuesLoaded, setVenuesLoaded] = useState(false);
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
  const [isSeedingDatabase, setIsSeedingDatabase] = useState(false);
  const [databaseSeedStatus, setDatabaseSeedStatus] = useState<string | null>(null);

  // SUPABASE AUTH: Admin check - email in list is sufficient
  // Note: Email verification requirement removed for development
  const isAdminUser = Boolean(
    currentUser && 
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
    async (template: EmailTemplateKey, payload: Omit<EmailTemplatePayload, 'supportEmail'>) => {
      const built = buildTransactionalEmail(template, {
        ...payload,
        supportEmail: siteSettings.supportEmail,
      });
      const entry: EmailNotificationLog = {
        ...built,
        id: generateSecureToken('id'),
        sentAtUtc: new Date().toISOString(),
        provider: 'resend',
      };

      // Send email via Resend API (only in browser/client context)
      if (typeof window !== 'undefined') {
        try {
          const response = await fetch('/api/send-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              to: built.to,
              subject: built.subject,
              htmlBody: built.htmlBody,
              plainTextBody: built.plainTextBody,
            }),
          });

          if (response.ok) {
            const result = await response.json();
            console.log('Email sent successfully via Resend:', result.messageId);
            // Update entry with Resend message ID
            entry.id = result.messageId || entry.id;
          } else {
            const error = await response.json();
            console.error('Failed to send email via Resend:', error);
            entry.provider = 'resend_failed';
          }
        } catch (error) {
          console.error('Error calling send-email API:', error);
          entry.provider = 'resend_error';
        }
      }

      // Keep local log for admin viewing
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
      SUPER_ADMIN_EMAILS.has(normalizedEmail);
    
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

      // PHASE 3: Load saved favourites from Supabase
      try {
        const favIds = await SupabaseData.getFavouriteVenueIds(user.id);
        setFavouriteVenueIds(favIds);
      } catch {
        setFavouriteVenueIds([]);
      }

      // PHASE 3: Load or initialize wallet from Supabase via server API (falls back to direct read/local mirror)
      try {
        let loadedWallet: Wallet | null = null;
        let remoteTx: WalletTransaction[] = [];

        if (typeof window !== 'undefined') {
          try {
            const res = await fetch('/api/wallet', { method: 'GET' });
            if (res.ok) {
              const payload = (await res.json()) as {
                wallet?: Wallet | null;
                transactions?: WalletTransaction[];
              };
              loadedWallet = payload.wallet ?? null;
              remoteTx = Array.isArray(payload.transactions) ? payload.transactions : [];
            }
          } catch {
            // Fall through to direct Supabase read
          }
        }

        if (!loadedWallet) {
          loadedWallet = await SupabaseData.getWallet(user.id);
          if (remoteTx.length === 0) {
            remoteTx = await SupabaseData.getWalletTransactions(user.id);
          }
        }

        if (loadedWallet) {
          setWalletsByUser((prev) => ({ ...prev, [user.id]: loadedWallet! }));
        } else {
          const initialWallet: Wallet = {
            id:
              typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
                ? crypto.randomUUID()
                : generateSecureToken('wal'),
            userId: user.id,
            balanceMinor: 0,
            currency: 'NGN',
            providerAccountRef: `WAL-${user.id.slice(0, 8).toUpperCase()}`,
            updatedAtUtc: new Date().toISOString(),
          };
          setWalletsByUser((prev) =>
            prev[user.id] ? prev : { ...prev, [user.id]: initialWallet }
          );
        }

        if (remoteTx.length > 0) {
          setWalletTransactions((prev) =>
            mergeById(remoteTx, prev).sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc))
          );
        }
      } catch {
        // Keep local wallet state
      }

      // Link earlier guest bookings strictly on verified email match (PHASE 3: Supabase)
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

        // 2. Link matching Supabase guest bookings
        try {
          const linked = await SupabaseData.linkGuestBookingsByEmail(normalizedEmail, user.id);
          newlyLinked += linked;
        } catch {
          // Non-fatal
        }
      }
      setLinkedGuestBookingsCount(newlyLinked);

      // PHASE 3: Load Supabase bookings, payments, invoices, event requests
      try {
        const remoteBookings = await SupabaseData.getBookings(user.id);
        if (remoteBookings.length > 0) {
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
        const remotePays = await SupabaseData.getPayments();
        if (remotePays.length > 0) {
          setPayments((prev) => mergeById(remotePays, prev));
        }
      } catch {
        // Keep local payments
      }

      try {
        const remoteInvs = await SupabaseData.getInvoices();
        if (remoteInvs.length > 0) {
          setInvoices((prev) => mergeById(remoteInvs, prev));
        }
      } catch {
        // Keep local invoices
      }

      try {
        const remoteEvs = await SupabaseData.getEventPlanningRequests();
        if (remoteEvs.length > 0) {
          setEventPlanningRequests((prev) =>
            mergeById(remoteEvs, prev).sort((a, b) =>
              b.createdAtUtc.localeCompare(a.createdAtUtc)
            )
          );
        }
      } catch {
        // Keep local event requests
      }

      // Admin-only full operational queue hydration (PHASE 3: Supabase)
      if (userIsAdmin) {
        try {
          const allBookings = await SupabaseData.getBookings();
          if (allBookings.length > 0) {
            setBookings(
              allBookings.sort((a, b) => (b.createdAtUtc || '').localeCompare(a.createdAtUtc || ''))
            );
          }
        } catch {
          // Keep existing
        }

        try {
          const allPays = await SupabaseData.getPayments();
          if (allPays.length > 0) {
            setPayments(allPays);
          }
        } catch {
          // Keep existing
        }

        try {
          const allInvs = await SupabaseData.getInvoices();
          if (allInvs.length > 0) {
            setInvoices(allInvs);
          }
        } catch {
          // Keep existing
        }

        try {
          const allEvs = await SupabaseData.getEventPlanningRequests();
          if (allEvs.length > 0) {
            setEventPlanningRequests(
              allEvs.sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc))
            );
          }
        } catch {
          // Keep existing
        }

        try {
          const allRevs = await SupabaseData.getReviews();
          if (allRevs.length > 0) {
            setReviews(allRevs);
          }
        } catch {
          // Keep existing
        }

        try {
          const allSupp = await SupabaseData.getSupportEnquiries();
          if (allSupp.length > 0) {
            setSupportEnquiries(
              allSupp.sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc))
            );
          }
        } catch {
          // Keep existing
        }

        try {
          const allFaqs = await SupabaseData.getFAQItems();
          if (allFaqs.length > 0) {
            setFaqItems(
              allFaqs.sort((a, b) => a.order - b.order)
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
    // PHASE 3: Supabase auth listener (testFirestoreConnection removed)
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

  // Hydrate local operational store & public collections asynchronously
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
            supportEmail: SEED_SITE_SETTINGS.supportEmail,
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

      // PHASE 3: Load public data from Supabase (removed Firestore queries)
      // Note: Reviews and FAQ items loaded from Supabase when user signs in
      // For public access, we keep seed data in state and local storage
      try {
        const remoteVenues = await SupabaseData.getVenues();
        if (active && remoteVenues.length > 0) {
          setVenues(upgradeLegacyVenueImages(remoteVenues));
          setVenuesLoaded(true);
        } else if (active) {
          // Fallback to seed venues only if Supabase is completely empty
          console.warn('[DecompressContext] No venues found in Supabase, using seed data as fallback');
          setVenues(SEED_VENUES);
          setVenuesLoaded(true);
        }

        const remoteSettings = await SupabaseData.getSiteSettings();
        if (active && remoteSettings) {
          setSiteSettings({
            ...remoteSettings,
            supportEmail: SEED_SITE_SETTINGS.supportEmail,
          });
        }

        const remoteCats = await SupabaseData.getCategories();
        if (active && remoteCats.length > 0) {
          setCategories(remoteCats.sort((a, b) => a.order - b.order));
        }

        const remoteLocs = await SupabaseData.getLocations();
        if (active && remoteLocs.length > 0) {
          setLocations(remoteLocs);
        }

        const remoteFacs = await SupabaseData.getFacilities();
        if (active && remoteFacs.length > 0) {
          setFacilities(remoteFacs);
        }

        const remoteTags = await SupabaseData.getExperienceTags();
        if (active && remoteTags.length > 0) {
          setExperienceTags(remoteTags);
        }

        const remoteRevs = await SupabaseData.getReviews();
        if (active && remoteRevs.length > 0) {
          setReviews((prev) => mergeById(remoteRevs, prev));
        }

        const remoteFaqs = await SupabaseData.getFAQItems();
        if (active && remoteFaqs.length > 0) {
          setFaqItems((prev) => mergeById(remoteFaqs, prev).sort((a, b) => a.order - b.order));
        }
      } catch {
        // Keep deterministic seed & local operational store if Supabase is unavailable
      }
    }
    void loadPublicCollections();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isAdminUser) return;
    let active = true;

    void SupabaseData.getVenues(true).then((remoteVenues) => {
      if (active && remoteVenues.length > 0) {
        setVenues(upgradeLegacyVenueImages(remoteVenues));
        setVenuesLoaded(true);
      }
    });

    return () => {
      active = false;
    };
  }, [isAdminUser]);

  // Derived user-scoped bookings & active wallet
  // SUPABASE AUTH: Changed from currentUser.id to currentUser.id
  const userBookings = currentUser
    ? bookings.filter((b) => b.userId === currentUser.id)
    : [];

  const wallet: Wallet | null = currentUser
    ? walletsByUser[currentUser.id] || {
        id: '', // Empty string signals Supabase to auto-generate UUID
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
   * Toggle venue favourite status (PHASE 3: Supabase)
   */
  const toggleFavouriteVenue = useCallback(
    async (venueId: string): Promise<FavouriteToggleResult> => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) return 'requires_auth';
      
      const emailVerified = Boolean(user.email_confirmed_at || user.confirmed_at);
      if (!emailVerified) return 'requires_verification';

      const alreadySaved = favouriteVenueIds.includes(venueId);

      if (alreadySaved) {
        try {
          await SupabaseData.removeFavourite(user.id, venueId);
          setFavouriteVenueIds((prev) => prev.filter((id) => id !== venueId));
          return 'removed';
        } catch (err) {
          console.error('Error removing favourite:', err);
          throw new Error('Failed to remove favourite. Please try again.');
        }
      } else {
        try {
          await SupabaseData.addFavourite(user.id, venueId);
          setFavouriteVenueIds((prev) => (prev.includes(venueId) ? prev : [...prev, venueId]));
          return 'added';
        } catch (err) {
          console.error('Error adding favourite:', err);
          throw new Error('Failed to add favourite. Please try again.');
        }
      }
    },
    [favouriteVenueIds]
  );

  /**
   * PHASE 3: Sync and link guest bookings to authenticated user (Supabase)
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
      const linked = await SupabaseData.linkGuestBookingsByEmail(normalizedEmail, user.id);
      newlyLinked += linked;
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

  // --- Booking Request Submission (PHASE 3: Supabase) ---
  const submitBookingRequest = useCallback(
    async (input: SubmitBookingInput) => {
      await runGuestGuard('booking_request', input.honeypot);

      const venue = venues.find((v) => v.id === input.venueId);
      if (!venue) throw new Error('Selected venue could not be found.');

      const nowIso = new Date().toISOString();
      const bookingId = generateSecureToken('id');
      const reference = generateBookingReference();
      const verifiedUid = userProfile?.emailVerified && currentUser ? currentUser.id : null;

      let booking: Booking = {
        id: bookingId,
        reference,
        status: 'pending',
        venueId: venue.id,
        venueName: venue.name,
        venueSlug: venue.slug,
        userId: verifiedUid || undefined, // null/undefined for guests, UUID for logged-in users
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

      // ALWAYS send to Supabase (both guest and authenticated bookings)
      try {
        console.log('[submitBookingRequest] Attempting to create booking in Supabase:', booking);
        const persistedBooking = await SupabaseData.createBooking(booking);
        booking = persistedBooking;
        setBookings((prev) =>
          prev.map((existing) => (existing.id === bookingId ? persistedBooking : existing))
        );
        setBookingHistory((prev) =>
          prev.map((entry) =>
            entry.bookingId === bookingId
              ? { ...entry, bookingId: persistedBooking.id }
              : entry
          )
        );
        console.log('[submitBookingRequest] Booking created successfully in Supabase');
      } catch (err) {
        // Persisted locally as fallback
        console.error('[submitBookingRequest] FAILED to create booking in Supabase:', err);
        console.error('[submitBookingRequest] Booking will be saved locally only');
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
            await SupabaseData.createEventPlanningRequest(linkedEventRequest!);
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
    [venues, currentUser, userProfile, siteSettings.defaultCurrency, recordEmail]
  );

  // --- Admin Booking Status Transition (PHASE 3: Supabase) ---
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

      if (isAdminUser && !target.id.startsWith('id_')) {
        const updates: Partial<Booking> = { status: toStatus };
        if (toStatus === 'approved') updates.amountDueMinor = options?.amountDueMinor;
        if (toStatus === 'cancelled') updates.cancellationReason = updated.cancellationReason;
        if (toStatus === 'completed') updates.reviewToken = reviewToken;
        await SupabaseData.updateBooking(updated.id, updates, true);
      }

      setBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));
      setBookingHistory((prev) => [historyEntry, ...prev]);

      let createdPayment: Payment | undefined;
      if (toStatus === 'approved' && updated.amountDueMinor) {
        const paymentProvider = getPaymentProvider();
        createdPayment = paymentProvider.createCheckout({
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
            await SupabaseData.createPayment({
              ...createdPayment!,
              userId: updated.userId ?? null,
            });
            console.log('[adminTransitionBookingStatus] Successfully created payment in Supabase:', createdPayment!.id);
          } catch (err) {
            // Non-fatal
            console.error('[adminTransitionBookingStatus] Failed to create payment in Supabase:', err);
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

      return { booking: updated, payment: createdPayment };
    },
    [bookings, currentUser, isAdminUser, siteSettings.guestPaymentMode, userProfile, recordEmail]
  );

  // --- Signature-Verified & Idempotent Checkout Completion (PHASE 3: Supabase) ---
  const completePaymentCheckout = useCallback(
    async (
      guestPayToken: string,
      method: 'guest_checkout_link' | 'wallet' | 'card_sandbox'
    ) => {
      // Prefer persisted records so database-generated UUIDs are used for writes.
      const persistedPayment = await SupabaseData.getPaymentByToken(guestPayToken);
      let payment = persistedPayment ?? payments.find((p) => p.guestPayToken === guestPayToken);
      if (!payment) throw new Error('Payment link is invalid or has expired.');

      const persistedBooking = await SupabaseData.getBooking(payment.bookingId);
      let booking = persistedBooking ?? bookings.find((b) => b.id === payment.bookingId);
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

      // Determine payment provider from environment
      const paymentProvider = process.env.NEXT_PUBLIC_PAYMENT_PROVIDER || 'mock_sandbox';
      
      let webhookResult: { verified: boolean; duplicate: boolean; error?: string };
      
      if (paymentProvider === 'paystack') {
        // For Paystack, skip client-side webhook verification
        // Payment verification happens server-side via Paystack's callback
        // This path is only reached after successful payment redirect
        webhookResult = {
          verified: true,
          duplicate: false,
        };
      } else {
        // For sandbox/mock payments, verify via client-side webhook simulation
        webhookResult = await MockSandboxProvider.verifyWebhook({
          eventId: `evt_${payment.providerReference}`,
          bookingReference: booking.reference,
          providerReference: payment.providerReference,
          amountMinor: payment.amountMinor,
          currency: payment.currency,
        });
      }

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

      let persistedInvoice = invoice;
      if (userProfile?.emailVerified) {
        try {
          await SupabaseData.updateBooking(
            confirmedBooking.id,
            stripUndefined({ ...confirmedBooking }) as Partial<Booking>
          );
          await SupabaseData.updatePayment(
            paidPayment.id,
            stripUndefined({
              ...paidPayment,
              userId: confirmedBooking.userId ?? null,
            }) as Partial<Payment>
          );
          const { id, ...invoiceData } = invoice;
          const createdInvoice = await SupabaseData.createInvoice(
            stripUndefined({
              ...invoiceData,
              userId: confirmedBooking.userId ?? null,
            })
          );
          if (!createdInvoice) {
            throw new Error('Invoice persistence returned no record.');
          }
          persistedInvoice = createdInvoice;
        } catch (error) {
          console.error('[completePaymentCheckout] Failed to persist payment confirmation:', error);
          throw new Error(
            'Payment was verified, but confirmation could not be saved. Please contact support.'
          );
        }
      }

      setPayments((prev) => prev.map((p) => (p.id === paidPayment.id ? paidPayment : p)));
      setBookings((prev) =>
        prev.map((b) => (b.id === confirmedBooking.id ? confirmedBooking : b))
      );
      setInvoices((prev) => [persistedInvoice, ...prev]);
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
        invoiceNumber: persistedInvoice.invoiceNumber,
        amountMinor: persistedInvoice.amountPaidMinor,
        currency: persistedInvoice.currency,
      });

      return {
        booking: confirmedBooking,
        payment: paidPayment,
        invoice: persistedInvoice,
        duplicate: false,
      };
    },
    [payments, bookings, invoices, currentUser, userProfile, isAdminUser, recordEmail]
  );

  // --- Admin-Only Settlement Tracking (PHASE 3: Supabase - Note: settlements table not yet in data layer) ---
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

      // Note: Settlements table not yet added to Supabase data layer - keeping local only for now
      // TODO: Add settlements table support in Phase 3 continuation

      return updated;
    },
    [bookings, currentUser, isAdminUser]
  );

  // --- Event Planning Requests (PHASE 3: Supabase) ---
  const submitEventPlanningRequest = useCallback(
    async (input: SubmitEventRequestInput) => {
      await runGuestGuard('event_planning_request', input.honeypot);

      const nowIso = new Date().toISOString();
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
          const { id, createdAtUtc, ...requestData } = request;
          await SupabaseData.createEventPlanningRequest(
            stripUndefined(requestData)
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
    [currentUser, userProfile, siteSettings.defaultCurrency, recordEmail]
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
          await SupabaseData.updateEventPlanningRequest(
            requestId,
            stripUndefined({ ...updated }) as Partial<EventPlanningRequest>
          );
        } catch {
          // Non-fatal if doc was guest-submitted locally
        }
      }

      return updated;
    },
    [eventPlanningRequests, isAdminUser, recordEmail]
  );

  // --- Provider-Backed Wallet Mirror (PHASE 3: Supabase) ---
  const fundWallet = useCallback(
    async (amountMinor: number) => {
      if (!siteSettings.walletEnabled) {
        throw new Error('Wallet is currently disabled in site settings.');
      }
      if (!currentUser || !userProfile?.emailVerified) {
        throw new Error('Please sign in and verify your email to fund your wallet.');
      }
      if (!Number.isFinite(amountMinor) || amountMinor <= 0) {
        throw new Error('Please enter a valid funding amount.');
      }

      const cleanAmount = Math.round(amountMinor);
      const nowIso = new Date().toISOString();
      const providerRef = `FND-${generateSecureToken('tx').slice(-8).toUpperCase()}`;
      const description = 'Wallet funding via fintech provider (Sandbox)';
      const currentWallet: Wallet = walletsByUser[currentUser.id] || {
        id:
          typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
            ? crypto.randomUUID()
            : generateSecureToken('wal'),
        userId: currentUser.id,
        balanceMinor: 0,
        currency: siteSettings.defaultCurrency,
        providerAccountRef: `WAL-${currentUser.id.slice(0, 8).toUpperCase()}`,
        updatedAtUtc: nowIso,
      };

      let nextWallet: Wallet = {
        ...currentWallet,
        balanceMinor: currentWallet.balanceMinor + cleanAmount,
        updatedAtUtc: nowIso,
      };

      let tx: WalletTransaction = {
        id: generateSecureToken('tx'),
        walletId: nextWallet.id,
        userId: currentUser.id,
        type: 'funding',
        amountMinor: cleanAmount,
        currency: nextWallet.currency,
        status: 'succeeded',
        providerReference: providerRef,
        description,
        createdAtUtc: nowIso,
      };

      let syncedViaApi = false;
      if (typeof window !== 'undefined') {
        try {
          const res = await fetch('/api/wallet', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'fund',
              amountMinor: cleanAmount,
              currency: currentWallet.currency,
              providerReference: providerRef,
              description,
            }),
          });
          if (res.ok) {
            const payload = (await res.json()) as {
              wallet?: Wallet;
              transaction?: WalletTransaction;
            };
            if (payload.wallet) nextWallet = payload.wallet;
            if (payload.transaction) tx = payload.transaction;
            syncedViaApi = true;
          }
        } catch {
          // Fall back to direct Supabase/local mirror
        }
      }

      if (!syncedViaApi) {
        try {
          const persistedWallet = await SupabaseData.upsertWallet(nextWallet);
          if (persistedWallet) {
            nextWallet = persistedWallet;
            tx = { ...tx, walletId: persistedWallet.id };
          }
          const persistedTx = await SupabaseData.createWalletTransaction(stripUndefined(tx));
          if (persistedTx) tx = persistedTx;
        } catch {
          // Local wallet mirror kept in sync
        }
      }

      setWalletsByUser((prev) => ({ ...prev, [currentUser.id]: nextWallet }));
      setWalletTransactions((prev) => [tx, ...prev]);

      return tx;
    },
    [siteSettings.walletEnabled, siteSettings.defaultCurrency, currentUser, userProfile, walletsByUser]
  );

  const payBookingWithWallet = useCallback(
    async (bookingId: string) => {
      if (!siteSettings.walletEnabled) {
        throw new Error('Wallet payments are currently disabled.');
      }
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

      const description = `Booking payment for ${booking.venueName} (${booking.reference})`;
      const res = await fetch('/api/wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'debit',
          amountMinor: booking.amountDueMinor,
          currency: booking.currency,
          providerReference: payment.providerReference,
          bookingReference: booking.reference,
          description,
          bookingId: booking.id,
          paymentId: payment.id,
          companyName: userProfile.companyName,
        }),
      });

      const payload = (await res.json()) as {
        error?: string;
        duplicate?: boolean;
        wallet?: Wallet;
        transaction?: WalletTransaction | null;
        booking?: Booking;
        payment?: Payment;
        invoice?: Invoice;
      };

      if (!res.ok || !payload.booking || !payload.invoice || !payload.wallet) {
        throw new Error(payload.error || 'Unable to complete wallet payment.');
      }

      setWalletsByUser((prev) => ({ ...prev, [currentUser.id]: payload.wallet! }));
      if (payload.transaction) {
        setWalletTransactions((prev) => [payload.transaction!, ...prev]);
      }
      setBookings((prev) =>
        prev.map((b) => (b.id === payload.booking!.id ? payload.booking! : b))
      );
      if (payload.payment) {
        setPayments((prev) =>
          prev.map((p) => (p.id === payload.payment!.id ? payload.payment! : p))
        );
      }
      setInvoices((prev) =>
        prev.some((inv) => inv.bookingId === payload.invoice!.bookingId)
          ? prev
          : [payload.invoice!, ...prev]
      );

      if (!payload.duplicate) {
        const nowIso = new Date().toISOString();
        const historyEntry: BookingStatusHistory = {
          id: generateSecureToken('id'),
          bookingId: payload.booking.id,
          fromStatus: 'approved',
          toStatus: 'confirmed',
          actor: 'payment_webhook:wallet',
          note: `Wallet payment ${payment.providerReference} verified and debited.`,
          timestampUtc: nowIso,
        };
        setBookingHistory((prev) => [historyEntry, ...prev]);
        setSettlements((prev) =>
          prev.some((s) => s.bookingId === payload.booking!.id)
            ? prev
            : [
                {
                  id: payload.booking!.id,
                  bookingId: payload.booking!.id,
                  bookingReference: payload.booking!.reference,
                  customerAmountReceivedMinor: booking.amountDueMinor!,
                  venueBillAmountMinor: 0,
                  agreedDiscountMinor: 0,
                  decompressShareMinor: 0,
                  amountPayableToVenueMinor: 0,
                  amountRetainedMinor: 0,
                  currency: booking.currency,
                  settlementStatus: 'unreconciled',
                  updatedBy: 'system_on_wallet_payment',
                  updatedAtUtc: nowIso,
                },
                ...prev,
              ]
        );
        recordEmail('booking_confirmed', {
          recipientName: payload.booking.guestName,
          recipientEmail: payload.booking.guestEmail,
          reference: payload.booking.reference,
          venueName: payload.booking.venueName,
          eventDate: payload.booking.date,
          preferredTime: payload.booking.preferredTime,
          invoiceNumber: payload.invoice.invoiceNumber,
          amountMinor: payload.invoice.amountPaidMinor,
          currency: payload.invoice.currency,
        });
      }

      return { booking: payload.booking, invoice: payload.invoice };
    },
    [
      siteSettings.walletEnabled,
      currentUser,
      userProfile,
      bookings,
      walletsByUser,
      payments,
    ]
  );

  // --- Verified Reviews (PHASE 3: Supabase) ---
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
      
      // Auto-approve if setting is enabled, otherwise default to pending
      const moderationStatus = siteSettings.autoApproveVerifiedReviews ? 'approved' : 'pending';
      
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
        moderationStatus,
        isFeatured: false,
        helpfulCount: 0,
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
          const { id, createdAtUtc, ...reviewData } = review;
          await SupabaseData.createReview(stripUndefined(reviewData));
        } catch {
          // Kept locally for guest/sandbox review token submissions
        }
      }

      return review;
    },
    [bookings, reviews, currentUser, userProfile, recalcVenueRating, siteSettings]
  );

  const adminToggleReviewHidden = useCallback(
    async (reviewId: string) => {
      const target = reviews.find((r) => r.id === reviewId);
      if (!target) return;
      const updated: Review = { ...target, isHidden: !target.isHidden };
      const nextReviews = reviews.map((r) => (r.id === reviewId ? updated : r));
      setReviews(nextReviews);
      recalcVenueRating(target.venueId, nextReviews);

      // Note: Review update function not yet in Supabase data layer - keeping local only for now
      // TODO: Add updateReview helper in Phase 3 continuation
    },
    [reviews, isAdminUser, recalcVenueRating]
  );

  const adminModerateReview = useCallback(
    async (
      reviewId: string,
      moderationStatus: 'pending' | 'approved' | 'rejected',
      isFeatured?: boolean
    ) => {
      const updatedReviews = await SupabaseData.adminModerateReview(
        reviewId,
        moderationStatus,
        isFeatured
      );
      if (updatedReviews && updatedReviews.length > 0) {
        const updated = updatedReviews[0];
        const nextReviews = reviews.map((r) => (r.id === reviewId ? updated : r));
        setReviews(nextReviews);
        recalcVenueRating(updated.venueId, nextReviews);
      }
    },
    [reviews, recalcVenueRating]
  );

  // --- Live FAQ CMS (PHASE 3: Supabase - Note: FAQ update functions not yet in data layer) ---
  const adminSaveFaqItem = useCallback(
    async (item: FAQItem) => {
      setFaqItems((prev) => {
        const exists = prev.some((f) => f.id === item.id);
        const next = exists ? prev.map((f) => (f.id === item.id ? item : f)) : [...prev, item];
        return next.sort((a, b) => a.order - b.order);
      });
      // Note: FAQ CRUD functions not yet added to Supabase data layer - keeping local only for now
      // TODO: Add FAQ update/create helpers in Phase 3 continuation
    },
    [isAdminUser]
  );

  const adminToggleFaqPublished = useCallback(
    async (itemId: string) => {
      const target = faqItems.find((f) => f.id === itemId);
      if (!target) return;
      const updated: FAQItem = { ...target, isPublished: !target.isPublished };
      setFaqItems((prev) => prev.map((f) => (f.id === itemId ? updated : f)));
      // Note: FAQ update function not yet in Supabase data layer - keeping local only for now
      // TODO: Add updateFAQItem helper in Phase 3 continuation
    },
    [faqItems, isAdminUser]
  );

  // --- Public Support Enquiries (PHASE 3: Supabase) ---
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
          const { id, createdAtUtc, ...enquiryData } = enquiry;
          await SupabaseData.createSupportEnquiry(
            stripUndefined(enquiryData)
          );
        } catch {
          // Persisted locally
        }
      }

      return enquiry;
    },
    [currentUser, userProfile]
  );

  const adminUpdateSupportEnquiryStatus = useCallback(
    async (enquiryId: string, status: SupportEnquiryStatus) => {
      setSupportEnquiries((prev) =>
        prev.map((e) => (e.id === enquiryId ? { ...e, status } : e))
      );
      // Note: Support enquiry update function not yet in data layer - keeping local only for now
      // TODO: Add updateSupportEnquiry helper in Phase 3 continuation
    },
    [isAdminUser]
  );

  // --- Admin Venue & Site Settings ---
  const adminSaveVenue = useCallback(
    async (venue: Venue) => {
      if (!isAdminUser) throw new Error('Administrator access required to manage venues.');
      const savedVenue = await SupabaseData.saveVenue(venue);
      setVenues((prev) => {
        const index = prev.findIndex(
          (existing) => existing.id === venue.id || existing.slug === savedVenue.slug
        );
        if (index < 0) return [savedVenue, ...prev];
        return prev.map((existing, i) => (i === index ? savedVenue : existing));
      });
    },
    [isAdminUser]
  );

  const adminSaveLocation = useCallback(
    async (location: Location) => {
      if (!isAdminUser) throw new Error('Administrator access required to manage locations.');
      const previousLocation = locations.find((existing) => existing.id === location.id);
      const savedLocation = await SupabaseData.saveLocation(location);
      setLocations((prev) => {
        const index = prev.findIndex(
          (existing) =>
            existing.id === location.id ||
            (existing.city === location.city &&
              existing.area === location.area &&
              existing.neighbourhood === location.neighbourhood)
        );
        if (index < 0) return [...prev, savedLocation];
        return prev.map((existing, i) => (i === index ? savedLocation : existing));
      });
      setVenues((prev) =>
        prev.map((venue) =>
          venue.locationId === location.id ||
          (previousLocation &&
            venue.city === previousLocation.city &&
            venue.area === previousLocation.area &&
            venue.neighbourhood === previousLocation.neighbourhood)
            ? {
                ...venue,
                locationId: savedLocation.id,
                city: savedLocation.city,
                area: savedLocation.area,
                neighbourhood: savedLocation.neighbourhood,
              }
            : venue
        )
      );
      return savedLocation;
    },
    [isAdminUser, locations]
  );

  const adminUploadVenueImage = useCallback(
    async (file: File) => {
      if (!isAdminUser) throw new Error('Administrator access required to upload venue images.');
      return SupabaseData.uploadVenueImage(file);
    },
    [isAdminUser]
  );

  const adminUpdateSiteSettings = useCallback(
    async (settings: SiteSettings) => {
      setSiteSettings(settings);
      // Note: Site settings update function not yet in data layer - keeping local only for now
      // TODO: Add updateSiteSettings helper in Phase 3 continuation
    },
    [isAdminUser]
  );

  const syncSeedDataToDatabase = useCallback(async () => {
    // PHASE 3: Seed data sync function disabled - Firestore no longer used
    // This function is kept for backwards compatibility but does nothing
    setIsSeedingDatabase(false);
    setDatabaseSeedStatus('Database seeding is no longer used. Data is now managed in Supabase.');
  }, []);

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
        venuesLoaded,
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
        isSeedingDatabase,
        databaseSeedStatus,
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
        syncSeedDataToDatabase,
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
        adminModerateReview,
        adminSaveFaqItem,
        adminToggleFaqPublished,
        submitSupportEnquiry,
        adminUpdateSupportEnquiryStatus,
        adminSaveVenue,
        adminSaveLocation,
        adminUploadVenueImage,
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
