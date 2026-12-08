import { useCallback, useEffect, useRef, useState } from 'react';
import ridegoLogoUrl from './assets/images/ridego_logo_1796478210366.jpg';
import celebrationBannerUrl from './assets/images/celebration_banner_1796480284669.jpg';
import { signOut } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentSnapshot,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { hashPartnerPassword, verifyPartnerPassword } from './utils/passwordCrypto';
import {
  calculateDistanceKm,
  generateFourDigitOtp,
  resolveHyderabadCoords,
} from './utils/geo';
import {
  AlertCircle,
  Bike,
  CheckCircle2,
  Home,
  Languages,
  LayoutGrid,
  LogIn,
  ShieldCheck,
  User,
  Wrench,
  X,
} from 'lucide-react';
import {
  auth,
  buildValidatedCourierDispatchDoc,
  buildValidatedFirestoreBooking,
  buildValidatedPartnerDoc,
  CURRENT_BOOKING_EPOCH,
  CUSTOMERS_COLLECTION,
  db,
  handleFirestoreError,
  OperationType,
  SSPART_BOOKINGS_COLLECTION,
  SSPART_COURIER_DISPATCH_COLLECTION,
  SSPART_PARTNERS_COLLECTION,
  upsertCustomerDirectoryRecord,
} from './firebase';
import {
  playBookingAlert,
  stopBookingAlert,
  stopRiderDispatchRingtone,
  unlockAlertAudioAndNotifications,
} from './utils/bookingAlert';
import {
  Booking,
  BookingStatus,
  CourierDeliveryMode,
  CourierDispatchOrder,
  CustomerRecord,
  DeliveryPartner,
  Language,
  SavedAddress,
  ServiceItem,
  UserProfile,
  ViewType,
} from './types';
import {
  AUTHORIZED_DEV_PHONE,
  CUSTOMER_CARE_PHONE,
  HYDERABAD_LOCALITY_COORDS,
  INITIAL_ADDRESSES,
  INITIAL_PROFILE,
  SERVICES_LIST,
  TRANSLATIONS,
} from './data/sspartData';
import { CustomerHomeView } from './components/CustomerHomeView';
import { TechniciansView } from './components/TechniciansView';
import { MyBookingsView } from './components/MyBookingsView';
import { ProfileView } from './components/ProfileView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { DeliveryPartnerView } from './components/DeliveryPartnerView';
import { BookingModal } from './components/BookingModal';
import { RatingModal } from './components/RatingModal';
import { CustomerTrackingModal } from './components/CustomerTrackingModal';
import { LoginView, type CustomerLoginPayload } from './components/LoginView';
import { SspartLogo } from './components/SspartLogo';
import {
  AllServicesMenuModal,
  type InstantDeliveryMenuItem,
} from './components/AllServicesMenuModal';
import { CourierSpotModal } from './components/CourierSpotModal';
import { AppInfoRatesModal } from './components/AppInfoRatesModal';

const STORAGE_KEYS = {
  lang: 'sspart_lang_v1',
  bookings: 'sspart_bookings_v1',
  addresses: 'sspart_addresses_v1',
  profile: 'sspart_profile_v1',
  authPhone: 'sspart_auth_phone_v1',
  careAuth: 'sspart_care_auth_v1',
  partnerSession: 'sspart_partner_session_v1',
  partnerDocId: 'sspart_partner_doc_id_v1',
  clientId: 'sspart_client_id_v1',
  bookingsResetMarker: 'sspart_bookings_reset_epoch_v2',
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function getOrCreateClientOwnerId(): string {
  try {
    window.localStorage.removeItem(STORAGE_KEYS.bookings);
    if (window.localStorage.getItem(STORAGE_KEYS.bookingsResetMarker) !== 'done') {
      window.localStorage.removeItem(STORAGE_KEYS.clientId);
      window.localStorage.setItem(STORAGE_KEYS.bookingsResetMarker, 'done');
    }
    const existing = window.localStorage.getItem(STORAGE_KEYS.clientId);
    if (existing && /^cust_[a-zA-Z0-9_\-]+$/.test(existing)) {
      return existing;
    }
    const generated = `cust_${Date.now().toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 10)}`;
    window.localStorage.setItem(STORAGE_KEYS.clientId, generated);
    return generated;
  } catch {
    return `cust_${Date.now().toString(36)}_${Math.random()
      .toString(36)
      .slice(2, 10)}`;
  }
}

function detectCareUrlParam(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    new URLSearchParams(window.location.search).get('care') ===
    CUSTOMER_CARE_PHONE
  );
}

function detectDevUrlParam(): boolean {
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  return (
    params.get('dev') === AUTHORIZED_DEV_PHONE ||
    params.get('care') === CUSTOMER_CARE_PHONE
  );
}

function mapDocToBooking(snapshot: DocumentSnapshot): Booking {
  const data = (snapshot.data() ?? {}) as Record<string, unknown>;
  const ts = data.createdAt instanceof Timestamp ? data.createdAt : null;
  const ratedTs = data.ratedAt instanceof Timestamp ? data.ratedAt : null;
  return {
    id: typeof data.orderNumber === 'number' ? data.orderNumber : 1001,
    docId: snapshot.id,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : undefined,
    serviceId: typeof data.serviceId === 'string' ? data.serviceId : 'courier',
    serviceTe: typeof data.serviceTe === 'string' ? data.serviceTe : '',
    serviceEn: typeof data.serviceEn === 'string' ? data.serviceEn : '',
    customer: typeof data.customer === 'string' ? data.customer : '',
    phone: typeof data.phone === 'string' ? data.phone : '',
    address: typeof data.address === 'string' ? data.address : '',
    pickupLocality:
      typeof data.pickupLocality === 'string' ? data.pickupLocality : undefined,
    dropLocality:
      typeof data.dropLocality === 'string' ? data.dropLocality : undefined,
    pickupLat: typeof data.pickupLat === 'number' ? data.pickupLat : undefined,
    pickupLng: typeof data.pickupLng === 'number' ? data.pickupLng : undefined,
    dropLat: typeof data.dropLat === 'number' ? data.dropLat : undefined,
    dropLng: typeof data.dropLng === 'number' ? data.dropLng : undefined,
    pickupOtp: typeof data.pickupOtp === 'string' ? data.pickupOtp : undefined,
    courierMode:
      data.courierMode === 'SpotDelivery' ||
      data.courierMode === 'Courier' ||
      data.courierMode === 'SameDayDelivery'
        ? data.courierMode
        : undefined,
    distanceKm: typeof data.distanceKm === 'number' ? data.distanceKm : undefined,
    estimatedAmount:
      typeof data.estimatedAmount === 'number' ? data.estimatedAmount : 0,
    timeSlot: typeof data.timeSlot === 'string' ? data.timeSlot : 'asap',
    notes: typeof data.notes === 'string' ? data.notes : undefined,
    type: data.type === 'courier' ? 'courier' : 'service',
    status:
      data.status === 'pending' ||
      data.status === 'accepted' ||
      data.status === 'completed' ||
      data.status === 'cancelled'
        ? data.status
        : 'pending',
    createdAt:
      typeof data.createdAtLabel === 'string' ? data.createdAtLabel : 'Today',
    createdAtMs: ts ? ts.toMillis() : Date.now(),
    acceptedByUid:
      typeof data.acceptedByUid === 'string' ? data.acceptedByUid : undefined,
    acceptedByPartnerId:
      typeof data.acceptedByPartnerId === 'string'
        ? data.acceptedByPartnerId
        : undefined,
    acceptedByName:
      typeof data.acceptedByName === 'string' ? data.acceptedByName : undefined,
    acceptedByPhone:
      typeof data.acceptedByPhone === 'string'
        ? data.acceptedByPhone
        : undefined,
    acceptedByBikeNumber:
      typeof data.acceptedByBikeNumber === 'string'
        ? data.acceptedByBikeNumber
        : undefined,
    rating: typeof data.rating === 'number' ? data.rating : undefined,
    ratingTags: Array.isArray(data.ratingTags)
      ? data.ratingTags.filter((item): item is string => typeof item === 'string')
      : undefined,
    ratingComment:
      typeof data.ratingComment === 'string' ? data.ratingComment : undefined,
    ratedAtMs: ratedTs ? ratedTs.toMillis() : undefined,
    bookingEpoch:
      typeof data.bookingEpoch === 'number' ? data.bookingEpoch : undefined,
  };
}

function mapDocToPartner(snapshot: DocumentSnapshot): DeliveryPartner | null {
  if (!snapshot.exists()) return null;
  const data = snapshot.data() as Record<string, unknown>;
  const ts = data.createdAt instanceof Timestamp ? data.createdAt : null;
  const locTs =
    data.lastLocationAt instanceof Timestamp ? data.lastLocationAt : null;
  return {
    uid: typeof data.uid === 'string' ? data.uid : snapshot.id,
    partnerId: typeof data.partnerId === 'string' ? data.partnerId : '',
    name: typeof data.name === 'string' ? data.name : '',
    phone: typeof data.phone === 'string' ? data.phone : '',
    area: typeof data.area === 'string' ? data.area : '',
    bikeNumber: typeof data.bikeNumber === 'string' ? data.bikeNumber : '',
    status:
      data.status === 'approved' || data.status === 'active'
        ? 'approved'
        : data.status === 'rejected'
        ? 'rejected'
        : 'pending',
    isOnline: data.isOnline === true,
    lat: typeof data.lat === 'number' ? data.lat : undefined,
    lng: typeof data.lng === 'number' ? data.lng : undefined,
    lastLocationAtMs: locTs ? locTs.toMillis() : undefined,
    createdAtMs: ts ? ts.toMillis() : Date.now(),
  };
}

function mapDocToCustomer(snapshot: DocumentSnapshot): CustomerRecord | null {
  if (!snapshot.exists()) return null;
  const data = snapshot.data() as Record<string, unknown>;
  const lastActiveTs =
    data.lastActive instanceof Timestamp ? data.lastActive : null;
  const createdTs = data.createdAt instanceof Timestamp ? data.createdAt : null;
  const updatedTs = data.updatedAt instanceof Timestamp ? data.updatedAt : null;
  const resolvedMs =
    lastActiveTs?.toMillis() ??
    updatedTs?.toMillis() ??
    createdTs?.toMillis() ??
    Date.now();
  return {
    uid: typeof data.uid === 'string' ? data.uid : snapshot.id,
    name: typeof data.name === 'string' ? data.name : '',
    phone: typeof data.phone === 'string' ? data.phone : '',
    email: typeof data.email === 'string' ? data.email : '',
    location: typeof data.location === 'string' ? data.location : '',
    pickupAddress:
      typeof data.pickupAddress === 'string' ? data.pickupAddress : '',
    lat: typeof data.lat === 'number' ? data.lat : undefined,
    lng: typeof data.lng === 'number' ? data.lng : undefined,
    source:
      data.source === 'app_open' ||
      data.source === 'gps' ||
      data.source === 'login' ||
      data.source === 'profile' ||
      data.source === 'booking'
        ? data.source
        : undefined,
    createdAtLabel:
      typeof data.createdAtLabel === 'string' ? data.createdAtLabel : '',
    registeredAtMs: createdTs ? createdTs.toMillis() : resolvedMs,
    lastActiveMs: resolvedMs,
  };
}

function mapDocToDispatch(snapshot: QueryDocumentSnapshot): CourierDispatchOrder {
  const data = snapshot.data() as Record<string, unknown>;
  const ts = data.createdAt instanceof Timestamp ? data.createdAt : null;
  return {
    docId: snapshot.id,
    bookingId: typeof data.bookingId === 'string' ? data.bookingId : snapshot.id,
    orderNumber: typeof data.orderNumber === 'number' ? data.orderNumber : 1001,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : '',
    pickupLocality:
      typeof data.pickupLocality === 'string' ? data.pickupLocality : '',
    dropLocality: typeof data.dropLocality === 'string' ? data.dropLocality : '',
    pickupLat: typeof data.pickupLat === 'number' ? data.pickupLat : undefined,
    pickupLng: typeof data.pickupLng === 'number' ? data.pickupLng : undefined,
    dropLat: typeof data.dropLat === 'number' ? data.dropLat : undefined,
    dropLng: typeof data.dropLng === 'number' ? data.dropLng : undefined,
    courierMode:
      data.courierMode === 'Courier'
        ? 'Courier'
        : data.courierMode === 'SameDayDelivery'
        ? 'SameDayDelivery'
        : 'SpotDelivery',
    distanceKm: typeof data.distanceKm === 'number' ? data.distanceKm : 3,
    estimatedAmount:
      typeof data.estimatedAmount === 'number' ? data.estimatedAmount : 30,
    itemSummary:
      typeof data.itemSummary === 'string' ? data.itemSummary : undefined,
    status:
      data.status === 'pending' ||
      data.status === 'accepted' ||
      data.status === 'completed' ||
      data.status === 'cancelled'
        ? data.status
        : 'pending',
    createdAtLabel:
      typeof data.createdAtLabel === 'string' ? data.createdAtLabel : 'Today',
    acceptedByUid:
      typeof data.acceptedByUid === 'string' ? data.acceptedByUid : undefined,
    acceptedByPartnerId:
      typeof data.acceptedByPartnerId === 'string'
        ? data.acceptedByPartnerId
        : undefined,
    acceptedByName:
      typeof data.acceptedByName === 'string' ? data.acceptedByName : undefined,
    acceptedByPhone:
      typeof data.acceptedByPhone === 'string'
        ? data.acceptedByPhone
        : undefined,
    acceptedByBikeNumber:
      typeof data.acceptedByBikeNumber === 'string'
        ? data.acceptedByBikeNumber
        : undefined,
    createdAtMs: ts ? ts.toMillis() : Date.now(),
    bookingEpoch:
      typeof data.bookingEpoch === 'number' ? data.bookingEpoch : undefined,
  };
}

export default function App() {
  const [lang, setLang] = useState<Language>(() =>
    loadFromStorage<Language>(STORAGE_KEYS.lang, 'te')
  );
  const [loggedInPhone, setLoggedInPhone] = useState<string | null>(() => {
    if (detectDevUrlParam()) return AUTHORIZED_DEV_PHONE;
    const stored = loadFromStorage<string | null>(STORAGE_KEYS.authPhone, null);
    const digits = stored ? stored.replace(/\D/g, '').slice(-10) : '';
    return digits.length === 10 ? digits : null;
  });
  const [view, setView] = useState<ViewType>(() =>
    detectCareUrlParam() ? 'admin' : 'customer'
  );
  const [isCareAuthenticated, setIsCareAuthenticated] = useState<boolean>(() => {
    if (detectCareUrlParam() || detectDevUrlParam()) return true;
    const storedPhone = loadFromStorage<string | null>(STORAGE_KEYS.authPhone, null);
    const digits = storedPhone ? storedPhone.replace(/\D/g, '').slice(-10) : '';
    if (digits === AUTHORIZED_DEV_PHONE) return true;
    return loadFromStorage<boolean>(STORAGE_KEYS.careAuth, false);
  });
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [clientOwnerId] = useState<string>(() => getOrCreateClientOwnerId());
  const [isSubmittingBooking, setIsSubmittingBooking] = useState<boolean>(false);
  const [firestoreError, setFirestoreError] = useState<Error | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>(() =>
    loadFromStorage<SavedAddress[]>(STORAGE_KEYS.addresses, INITIAL_ADDRESSES)
  );
  const [profile, setProfile] = useState<UserProfile>(() =>
    loadFromStorage<UserProfile>(STORAGE_KEYS.profile, INITIAL_PROFILE)
  );

  const isDeveloperSession =
    loggedInPhone?.replace(/\D/g, '').slice(-10) === AUTHORIZED_DEV_PHONE ||
    profile.phone?.replace(/\D/g, '').slice(-10) === AUTHORIZED_DEV_PHONE;
  const isCustomerSignedInForBooking =
    Boolean(
      loggedInPhone && loggedInPhone.replace(/\D/g, '').slice(-10).length === 10
    ) || isDeveloperSession;
  const effectiveCareAuth = isCareAuthenticated || isDeveloperSession;

  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [showAllServicesMenu, setShowAllServicesMenu] = useState<boolean>(false);
  const [showCourierFlow, setShowCourierFlow] = useState<boolean>(false);
  const [showAppInfoRates, setShowAppInfoRates] = useState<boolean>(false);
  const [showBookingSignInModal, setShowBookingSignInModal] = useState<boolean>(false);
  const [pendingBookingIntent, setPendingBookingIntent] = useState<
    | { kind: 'courier-flow' }
    | {
        kind: 'service-modal';
        service: ServiceItem;
        distanceKm?: number;
        routeInfo?: {
          pickupLabel?: string;
          dropLabel?: string;
          pickupCoord?: { lat: number; lng: number };
          dropCoord?: { lat: number; lng: number };
          courierMode?: CourierDeliveryMode;
          notes?: string;
        };
      }
    | null
  >(null);
  const [presetDistanceKm, setPresetDistanceKm] = useState<number | undefined>(
    undefined
  );
  const [presetRoute, setPresetRoute] = useState<{
    pickupLabel?: string;
    dropLabel?: string;
    pickupCoord?: { lat: number; lng: number };
    dropCoord?: { lat: number; lng: number };
    courierMode?: CourierDeliveryMode;
    notes?: string;
  }>({});
  const [toastState, setToastState] = useState<{
    message: string;
    variant: 'success' | 'error';
  } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [isRinging, setIsRinging] = useState<boolean>(false);
  const [activeAlertBooking, setActiveAlertBooking] = useState<Booking | null>(
    null
  );
  const [ratingBooking, setRatingBooking] = useState<Booking | null>(null);
  const [activeTrackingBooking, setActiveTrackingBooking] =
    useState<Booking | null>(null);
  const [isSubmittingRating, setIsSubmittingRating] = useState<boolean>(false);
  const promptedRatingDocIdsRef = useRef<Set<string>>(new Set());
  const promptedTrackingDocIdsRef = useRef<Set<string>>(new Set());
  const [partnerProfile, setPartnerProfile] = useState<DeliveryPartner | null>(null);
  const [partnersList, setPartnersList] = useState<DeliveryPartner[]>([]);
  const [customersList, setCustomersList] = useState<CustomerRecord[]>([]);
  const hasRecordedAppOpenRef = useRef<boolean>(false);
  const [activePartnerDocId, setActivePartnerDocId] = useState<string | null>(() =>
    loadFromStorage<string | null>(STORAGE_KEYS.partnerDocId, null)
  );
  const [isPartnerLoggedIn, setIsPartnerLoggedIn] = useState<boolean>(() =>
    loadFromStorage<boolean>(STORAGE_KEYS.partnerSession, false)
  );
  const [riderCoords, setRiderCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [riderGpsStatus, setRiderGpsStatus] = useState<
    'idle' | 'acquiring' | 'active' | 'denied' | 'unsupported'
  >('idle');
  const lastGpsPingRef = useRef<{
    atMs: number;
    lat: number;
    lng: number;
  } | null>(null);
  const [availableDispatches, setAvailableDispatches] = useState<CourierDispatchOrder[]>([]);
  const [myDispatches, setMyDispatches] = useState<CourierDispatchOrder[]>([]);
  const [partnerAcceptedBookings, setPartnerAcceptedBookings] = useState<Booking[]>([]);
  const [isSubmittingPartner, setIsSubmittingPartner] = useState<boolean>(false);
  const [claimingDispatchId, setClaimingDispatchId] = useState<string | null>(null);
  const [lastConfirmedBooking, setLastConfirmedBooking] =
    useState<Booking | null>(null);
  const [showSplashScreen, setShowSplashScreen] = useState<boolean>(true);
  const [showCelebrationPopup, setShowCelebrationPopup] = useState<boolean>(true);
  const [alertsReady, setAlertsReady] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission === 'granted';
    }
    return false;
  });

  const t = TRANSLATIONS[lang];

  if (firestoreError) {
    throw firestoreError;
  }

  useEffect(() => {
    if (!showSplashScreen) return;
    const splashTimer = window.setTimeout(() => {
      setShowSplashScreen(false);
    }, 1400);
    return () => window.clearTimeout(splashTimer);
  }, [showSplashScreen]);

  useEffect(() => {
    if (!showCelebrationPopup) return;
    const closeTimer = window.setTimeout(() => {
      setShowCelebrationPopup(false);
    }, 6000);
    return () => window.clearTimeout(closeTimer);
  }, [showCelebrationPopup]);

  useEffect(() => {
    return () => {
      stopBookingAlert();
    };
  }, []);

  // Sync registered customer presence to Firestore when identity details exist
  useEffect(() => {
    if (hasRecordedAppOpenRef.current) return;
    hasRecordedAppOpenRef.current = true;
    const rawPhone = (loggedInPhone || profile.phone || '').replace(/\D/g, '').slice(-10);
    if (!rawPhone && !profile.name.trim()) return;
    const customerDocId = rawPhone.length === 10 ? `phone_${rawPhone}` : clientOwnerId;
    void upsertCustomerDirectoryRecord({
      docId: customerDocId,
      name: profile.name,
      phone: rawPhone,
      email: profile.email || '',
      location: profile.defaultLocality || '',
      pickupAddress: profile.defaultLocality || '',
      source: 'app_open',
    });
  }, [clientOwnerId, loggedInPhone, profile.defaultLocality, profile.email, profile.name, profile.phone]);

  // Ensure ringtone never plays outside the authenticated Customer Care panel
  useEffect(() => {
    if (view !== 'admin' || !effectiveCareAuth) {
      stopBookingAlert();
      setIsRinging(false);
      setActiveAlertBooking(null);
    }
  }, [view, effectiveCareAuth]);

  // Real-time Firestore onSnapshot listener on sspart_bookings (direct APK/browser support without Google OAuth)
  useEffect(() => {
    const isCareLiveStream = view === 'admin' && effectiveCareAuth;

    const bookingsQuery = isCareLiveStream
      ? query(
          collection(db, SSPART_BOOKINGS_COLLECTION),
          orderBy('createdAt', 'desc'),
          limit(100)
        )
      : query(
          collection(db, SSPART_BOOKINGS_COLLECTION),
          where('ownerUid', '==', clientOwnerId),
          limit(50)
        );

    let isInitialSnapshot = true;

    const unsubscribe = onSnapshot(
      bookingsQuery,
      (snapshot) => {
        const mapped = snapshot.docs
          .map(mapDocToBooking)
          .filter((bk) => bk.bookingEpoch === CURRENT_BOOKING_EPOCH);
        if (!isCareLiveStream) {
          mapped.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        }
        setBookings(mapped);

        if (isInitialSnapshot) {
          isInitialSnapshot = false;
          return;
        }

        if (isCareLiveStream) {
          const addedPending = snapshot
            .docChanges()
            .filter((change) => change.type === 'added')
            .map((change) => mapDocToBooking(change.doc))
            .find(
              (bk) =>
                bk.bookingEpoch === CURRENT_BOOKING_EPOCH &&
                bk.status === 'pending'
            );

          if (addedPending) {
            const svcName =
              lang === 'te' ? addedPending.serviceTe : addedPending.serviceEn;
            setActiveAlertBooking(addedPending);
            setIsRinging(true);
            playBookingAlert(
              t.incomingAlertTitle,
              `${svcName} · ${addedPending.customer} (${addedPending.address})`
            );
          }
        } else {
          setActiveTrackingBooking((prev) => {
            if (!prev?.docId) return prev;
            const latest = mapped.find((bk) => bk.docId === prev.docId);
            return latest ?? prev;
          });

          // Automatically pop open live tracking modal when customer's courier booking transitions to accepted
          const newlyAcceptedCourier = snapshot
            .docChanges()
            .filter((change) => change.type === 'modified')
            .map((change) => mapDocToBooking(change.doc))
            .find(
              (bk) =>
                bk.bookingEpoch === CURRENT_BOOKING_EPOCH &&
                bk.type === 'courier' &&
                bk.status === 'accepted' &&
                bk.acceptedByUid &&
                bk.docId &&
                !promptedTrackingDocIdsRef.current.has(bk.docId)
            );

          if (newlyAcceptedCourier?.docId) {
            promptedTrackingDocIdsRef.current.add(newlyAcceptedCourier.docId);
            setActiveTrackingBooking(newlyAcceptedCourier);
          }

          // Automatically prompt Rating Modal when a customer's booking transitions live to completed
          const newlyCompleted = snapshot
            .docChanges()
            .filter((change) => change.type === 'modified')
            .map((change) => mapDocToBooking(change.doc))
            .find(
              (bk) =>
                bk.bookingEpoch === CURRENT_BOOKING_EPOCH &&
                bk.status === 'completed' &&
                !bk.rating &&
                bk.docId &&
                !promptedRatingDocIdsRef.current.has(bk.docId)
            );

          if (newlyCompleted?.docId) {
            promptedRatingDocIdsRef.current.add(newlyCompleted.docId);
            setRatingBooking(newlyCompleted);
          }
        }
      },
      (error) => {
        if (view === 'partner') {
          console.error('Partner bookings sync warning:', error);
          return;
        }
        try {
          handleFirestoreError(
            error,
            OperationType.LIST,
            SSPART_BOOKINGS_COLLECTION
          );
        } catch (wrapped) {
          setFirestoreError(wrapped as Error);
        }
      }
    );

    return () => unsubscribe();
  }, [clientOwnerId, view, effectiveCareAuth, lang, t.incomingAlertTitle]);

  // Listen directly to the logged-in Delivery Partner's Firestore document (no Google OAuth required for APK)
  useEffect(() => {
    if (!activePartnerDocId || !isPartnerLoggedIn) {
      setPartnerProfile(null);
      return;
    }

    const partnerDocRef = doc(db, SSPART_PARTNERS_COLLECTION, activePartnerDocId);
    const unsubscribe = onSnapshot(
      partnerDocRef,
      (snapshot) => {
        const mapped = mapDocToPartner(snapshot);
        setPartnerProfile(mapped);
        if (!mapped) {
          setIsPartnerLoggedIn(false);
          setActivePartnerDocId(null);
        }
      },
      (error) => {
        console.error(
          'Firestore partner profile sync warning:',
          `${SSPART_PARTNERS_COLLECTION}/${activePartnerDocId}`,
          error
        );
        showToast(t.partnerSyncWarningToast, 'error');
      }
    );

    return () => unsubscribe();
  }, [activePartnerDocId, isPartnerLoggedIn]);

  // Continuous live GPS watchPosition & online status sync for approved logged-in delivery partners
  useEffect(() => {
    if (!isPartnerLoggedIn || !partnerProfile || partnerProfile.status !== 'approved') {
      setRiderCoords(null);
      setRiderGpsStatus('idle');
      lastGpsPingRef.current = null;
      return;
    }

    const pushGpsUpdate = async (lat: number, lng: number) => {
      try {
        await updateDoc(doc(db, SSPART_PARTNERS_COLLECTION, partnerProfile.uid), {
          isOnline: true,
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
          lastLocationAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore transient offline GPS sync error; next interval will retry
      }
    };

    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      const fallbackCoord = resolveHyderabadCoords(partnerProfile.area);
      setRiderCoords(fallbackCoord);
      setRiderGpsStatus('unsupported');
      void pushGpsUpdate(fallbackCoord.lat, fallbackCoord.lng);
      return;
    }

    setRiderGpsStatus('acquiring');
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setRiderCoords({ lat, lng });
        setRiderGpsStatus('active');

        const now = Date.now();
        const prev = lastGpsPingRef.current;
        const movedKm = prev
          ? calculateDistanceKm(prev.lat, prev.lng, lat, lng)
          : 999;
        if (!prev || now - prev.atMs >= 8000 || movedKm >= 0.02) {
          lastGpsPingRef.current = { atMs: now, lat, lng };
          void pushGpsUpdate(lat, lng);
        }
      },
      () => {
        setRiderGpsStatus('denied');
        const fallbackCoord = resolveHyderabadCoords(partnerProfile.area);
        setRiderCoords((prev) => prev ?? fallbackCoord);
        if (!lastGpsPingRef.current) {
          lastGpsPingRef.current = {
            atMs: Date.now(),
            lat: fallbackCoord.lat,
            lng: fallbackCoord.lng,
          };
          void pushGpsUpdate(fallbackCoord.lat, fallbackCoord.lng);
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 5000,
      }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [isPartnerLoggedIn, partnerProfile?.uid, partnerProfile?.status, partnerProfile?.area]);

  // Customer Care live listener for registered Delivery Partners (approval queue)
  useEffect(() => {
    if (view !== 'admin' || !effectiveCareAuth) {
      setPartnersList([]);
      return;
    }

    const partnersQuery = query(
      collection(db, SSPART_PARTNERS_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      partnersQuery,
      (snapshot) => {
        const mapped = snapshot.docs
          .map(mapDocToPartner)
          .filter((p): p is DeliveryPartner => p !== null);
        setPartnersList(mapped);
      },
      (error) => {
        try {
          handleFirestoreError(
            error,
            OperationType.LIST,
            SSPART_PARTNERS_COLLECTION
          );
        } catch (wrapped) {
          setFirestoreError(wrapped as Error);
        }
      }
    );

    return () => unsubscribe();
  }, [view, effectiveCareAuth]);

  // Customer Care real-time listener on registered customers directory
  useEffect(() => {
    if (view !== 'admin' || !effectiveCareAuth) {
      setCustomersList([]);
      return;
    }

    const customersQuery = query(
      collection(db, CUSTOMERS_COLLECTION),
      orderBy('lastActive', 'desc'),
      limit(100)
    );

    const unsubscribe = onSnapshot(
      customersQuery,
      (snapshot) => {
        const mapped = snapshot.docs
          .map(mapDocToCustomer)
          .filter((c): c is CustomerRecord => c !== null);
        setCustomersList(mapped);
      },
      (error) => {
        try {
          handleFirestoreError(
            error,
            OperationType.LIST,
            CUSTOMERS_COLLECTION
          );
        } catch (wrapped) {
          setFirestoreError(wrapped as Error);
        }
      }
    );

    return () => unsubscribe();
  }, [view, effectiveCareAuth]);

  // Real-time courier dispatch queue & rider's accepted jobs ONLY for Customer Care-approved partners
  useEffect(() => {
    if (
      view !== 'partner' ||
      !partnerProfile ||
      partnerProfile.status !== 'approved' ||
      !isPartnerLoggedIn
    ) {
      setAvailableDispatches([]);
      setMyDispatches([]);
      setPartnerAcceptedBookings([]);
      return;
    }

    const pendingDispatchQuery = query(
      collection(db, SSPART_COURIER_DISPATCH_COLLECTION),
      where('status', '==', 'pending'),
      limit(50)
    );

    const myDispatchQuery = query(
      collection(db, SSPART_COURIER_DISPATCH_COLLECTION),
      where('acceptedByUid', '==', partnerProfile.uid),
      limit(50)
    );

    const acceptedBookingsQuery = query(
      collection(db, SSPART_BOOKINGS_COLLECTION),
      where('acceptedByUid', '==', partnerProfile.uid),
      limit(50)
    );

    const partnerUid = partnerProfile.uid;
    const unsubPending = onSnapshot(
      pendingDispatchQuery,
      (snapshot) => {
        const mapped = snapshot.docs
          .map(mapDocToDispatch)
          .filter((d) => d.bookingEpoch === CURRENT_BOOKING_EPOCH);
        mapped.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setAvailableDispatches(mapped);
      },
      (error) => {
        console.error(
          'Firestore pending dispatch sync warning:',
          SSPART_COURIER_DISPATCH_COLLECTION,
          error
        );
        showToast(t.partnerSyncWarningToast, 'error');
      }
    );

    const unsubMine = onSnapshot(
      myDispatchQuery,
      (snapshot) => {
        const mapped = snapshot.docs
          .map(mapDocToDispatch)
          .filter(
            (d) =>
              d.bookingEpoch === undefined ||
              d.bookingEpoch === CURRENT_BOOKING_EPOCH
          );
        mapped.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setMyDispatches(mapped);
      },
      (error) => {
        console.error(
          'Firestore partner dispatch sync warning:',
          `${SSPART_COURIER_DISPATCH_COLLECTION} (${partnerUid})`,
          error
        );
        showToast(t.partnerSyncWarningToast, 'error');
      }
    );

    const unsubAcceptedBookings = onSnapshot(
      acceptedBookingsQuery,
      (snapshot) => {
        const syncedBookings = snapshot.docs
          .map(mapDocToBooking)
          .filter(
            (bk) =>
              bk.bookingEpoch === undefined ||
              bk.bookingEpoch === CURRENT_BOOKING_EPOCH
          );
        setPartnerAcceptedBookings((prev) => {
          const byId = new Map<string, Booking>();
          for (const item of syncedBookings) {
            if (item.docId) byId.set(item.docId, item);
          }
          for (const item of prev) {
            if (
              item.docId &&
              !byId.has(item.docId) &&
              item.acceptedByUid === partnerUid
            ) {
              byId.set(item.docId, item);
            }
          }
          return Array.from(byId.values());
        });
      },
      (error) => {
        console.error(
          'Firestore partner accepted bookings sync warning:',
          `${SSPART_BOOKINGS_COLLECTION} (${partnerUid})`,
          error
        );
        showToast(t.partnerSyncWarningToast, 'error');
      }
    );

    return () => {
      unsubPending();
      unsubMine();
      unsubAcceptedBookings();
    };
  }, [view, partnerProfile?.uid, partnerProfile?.status, isPartnerLoggedIn]);

  // Hydrate full booking details for any accepted dispatch missing from partnerAcceptedBookings
  useEffect(() => {
    if (
      view !== 'partner' ||
      !isPartnerLoggedIn ||
      partnerProfile?.status !== 'approved' ||
      myDispatches.length === 0
    ) {
      return;
    }

    const loadedIds = new Set(partnerAcceptedBookings.map((b) => b.docId));
    const missingOrders = myDispatches.filter(
      (order) => order.bookingId && !loadedIds.has(order.bookingId)
    );
    if (missingOrders.length === 0) return;

    let cancelled = false;
    void (async () => {
      const fetched: Booking[] = [];
      for (const order of missingOrders) {
        try {
          const snap = await getDoc(
            doc(db, SSPART_BOOKINGS_COLLECTION, order.bookingId)
          );
          if (snap.exists()) {
            fetched.push(mapDocToBooking(snap));
          }
        } catch {
          // Non-fatal: customer details will still retry on next snapshot update
        }
      }
      if (!cancelled && fetched.length > 0) {
        setPartnerAcceptedBookings((prev) => {
          const mapById = new Map<string, Booking>();
          for (const b of prev) {
            if (b.docId) mapById.set(b.docId, b);
          }
          for (const b of fetched) {
            if (b.docId) mapById.set(b.docId, b);
          }
          return Array.from(mapById.values());
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    view,
    isPartnerLoggedIn,
    partnerProfile?.status,
    myDispatches,
    partnerAcceptedBookings,
  ]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEYS.lang, JSON.stringify(lang));
    } catch {
      // ignore storage errors
    }
  }, [lang]);

  // Language & local profile helpers persisted cleanly in localStorage

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.addresses,
        JSON.stringify(savedAddresses)
      );
    } catch {
      // ignore storage errors
    }
  }, [savedAddresses]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
    } catch {
      // ignore storage errors
    }
  }, [profile]);

  useEffect(() => {
    try {
      if (loggedInPhone) {
        window.localStorage.setItem(
          STORAGE_KEYS.authPhone,
          JSON.stringify(loggedInPhone)
        );
      } else {
        window.localStorage.removeItem(STORAGE_KEYS.authPhone);
      }
    } catch {
      // ignore storage errors
    }
  }, [loggedInPhone]);

  useEffect(() => {
    try {
      if (isCareAuthenticated) {
        window.localStorage.setItem(STORAGE_KEYS.careAuth, JSON.stringify(true));
      } else {
        window.localStorage.removeItem(STORAGE_KEYS.careAuth);
      }
    } catch {
      // ignore storage errors
    }
  }, [isCareAuthenticated]);

  useEffect(() => {
    try {
      if (isPartnerLoggedIn && activePartnerDocId) {
        window.localStorage.setItem(
          STORAGE_KEYS.partnerSession,
          JSON.stringify(true)
        );
        window.localStorage.setItem(
          STORAGE_KEYS.partnerDocId,
          JSON.stringify(activePartnerDocId)
        );
      } else {
        window.localStorage.removeItem(STORAGE_KEYS.partnerSession);
        window.localStorage.removeItem(STORAGE_KEYS.partnerDocId);
      }
    } catch {
      // ignore storage errors
    }
  }, [isPartnerLoggedIn, activePartnerDocId]);

  const showToast = (
    msg: string,
    variant: 'success' | 'error' = 'success'
  ) => {
    setToastState({ message: msg, variant });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastState((curr) => (curr?.message === msg ? null : curr));
      toastTimerRef.current = null;
    }, 4500);
  };

  const toggleLanguage = () => {
    setLang((prev) => (prev === 'te' ? 'en' : 'te'));
  };

  const handleRequestCourierFlow = () => {
    if (isCustomerSignedInForBooking) {
      setShowCourierFlow(true);
      return;
    }
    setPendingBookingIntent({ kind: 'courier-flow' });
    setShowBookingSignInModal(true);
  };

  const handleOpenBooking = (
    service: ServiceItem,
    distanceKm?: number,
    routeInfo?: {
      pickupLabel?: string;
      dropLabel?: string;
      pickupCoord?: { lat: number; lng: number };
      dropCoord?: { lat: number; lng: number };
      courierMode?: CourierDeliveryMode;
      notes?: string;
    }
  ) => {
    if (!isCustomerSignedInForBooking) {
      setPendingBookingIntent({
        kind: 'service-modal',
        service,
        distanceKm,
        routeInfo,
      });
      setShowBookingSignInModal(true);
      return;
    }
    setPresetDistanceKm(
      typeof distanceKm === 'number' && distanceKm > 0 ? distanceKm : undefined
    );
    setPresetRoute(routeInfo ?? {});
    setSelectedService(service);
  };

  const handleSelectMenuDeliveryItem = (item: InstantDeliveryMenuItem) => {
    setShowAllServicesMenu(false);
    const courierService =
      SERVICES_LIST.find((s) => s.id === 'courier') ?? SERVICES_LIST[0];
    showToast(`${lang === 'te' ? item.te : item.en} ${t.serviceSelectedToastSuffix}`);
    handleOpenBooking(courierService, undefined, {
      courierMode: 'SpotDelivery',
      notes: `Shop Delivery: ${item.en} (${item.te})`,
    });
  };

  const handleSelectMenuTechnician = (service: ServiceItem) => {
    setShowAllServicesMenu(false);
    showToast(
      `${lang === 'te' ? service.te : service.en} ${t.serviceSelectedToastSuffix}`
    );
    handleOpenBooking(service);
  };

  const handleConfirmBooking = async (
    payload: Omit<Booking, 'id' | 'status' | 'createdAt'>,
    customerMeta?: { email?: string }
  ) => {
    setIsSubmittingBooking(true);
    try {
      const nextOrderNumber =
        bookings.length > 0
          ? Math.max(...bookings.map((b) => b.id)) + 1
          : Math.floor(1001 + (Date.now() % 8999));
      const timeLabel = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });

      const isCourier = payload.type === 'courier';
      const generatedOtp = isCourier ? generateFourDigitOtp() : undefined;
      const fallbackPickupCoord = isCourier
        ? resolveHyderabadCoords(payload.pickupLocality || payload.address)
        : undefined;
      const fallbackDropCoord = isCourier
        ? resolveHyderabadCoords(payload.dropLocality || payload.address)
        : undefined;

      const pickupLat =
        isCourier && typeof payload.pickupLat === 'number'
          ? payload.pickupLat
          : fallbackPickupCoord?.lat;
      const pickupLng =
        isCourier && typeof payload.pickupLng === 'number'
          ? payload.pickupLng
          : fallbackPickupCoord?.lng;
      const dropLat =
        isCourier && typeof payload.dropLat === 'number'
          ? payload.dropLat
          : fallbackDropCoord?.lat;
      const dropLng =
        isCourier && typeof payload.dropLng === 'number'
          ? payload.dropLng
          : fallbackDropCoord?.lng;

      const bookingInput = {
        ...payload,
        pickupLat,
        pickupLng,
        dropLat,
        dropLng,
        pickupOtp: generatedOtp,
        orderNumber: nextOrderNumber,
        createdAtLabel: `Today, ${timeLabel}`,
      };
      const docPayload = buildValidatedFirestoreBooking(
        bookingInput,
        clientOwnerId
      );

      let createdDocId: string;
      if (isCourier) {
        const batch = writeBatch(db);
        const bookingRef = doc(collection(db, SSPART_BOOKINGS_COLLECTION));
        const dispatchRef = doc(
          db,
          SSPART_COURIER_DISPATCH_COLLECTION,
          bookingRef.id
        );
        const dispatchPayload = buildValidatedCourierDispatchDoc(
          bookingRef.id,
          bookingInput,
          clientOwnerId
        );
        batch.set(bookingRef, docPayload);
        batch.set(dispatchRef, dispatchPayload);
        await batch.commit();
        createdDocId = bookingRef.id;
      } else {
        const createdRef = await addDoc(
          collection(db, SSPART_BOOKINGS_COLLECTION),
          docPayload
        );
        createdDocId = createdRef.id;
      }

      setLastConfirmedBooking({
        ...payload,
        pickupLat,
        pickupLng,
        dropLat,
        dropLng,
        pickupOtp: generatedOtp,
        id: nextOrderNumber,
        docId: createdDocId,
        ownerUid: clientOwnerId,
        status: 'pending',
        createdAt: `Today, ${timeLabel}`,
        createdAtMs: Date.now(),
      });
      const bookingPhoneDigits = payload.phone.replace(/\D/g, '').slice(-10);
      const customerDocId =
        bookingPhoneDigits.length === 10
          ? `phone_${bookingPhoneDigits}`
          : clientOwnerId;
      void upsertCustomerDirectoryRecord({
        docId: customerDocId,
        name: payload.customer,
        phone: bookingPhoneDigits || payload.phone,
        email: customerMeta?.email || profile.email || '',
        location: payload.pickupLocality || payload.address,
        pickupAddress: payload.pickupLocality || payload.address,
        lat: pickupLat,
        lng: pickupLng,
        source: 'booking',
      });
      setSelectedService(null);
      setView('my-bookings');
      showToast(
        lang === 'te'
          ? `మీ బుకింగ్ (#SSP-${nextOrderNumber}) కన్ఫర్మ్ అయింది! కస్టమర్ కేర్ మరియు డెలివరీ రైడర్లకు సమాచారం పంపబడింది.`
          : `Booking (#SSP-${nextOrderNumber}) confirmed! Sent to Customer Care & Delivery Riders.`
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('Quota exceeded')) {
        showToast(
          'Firestore daily quota reached. Quota resets tomorrow; please try again later.'
        );
        return;
      }
      try {
        handleFirestoreError(
          error,
          OperationType.CREATE,
          SSPART_BOOKINGS_COLLECTION
        );
      } catch (wrapped) {
        setFirestoreError(wrapped as Error);
      }
    } finally {
      setIsSubmittingBooking(false);
    }
  };

  const handleCareLogin = (pin: string): boolean => {
    if (pin !== CUSTOMER_CARE_PHONE) return false;
    setIsCareAuthenticated(true);
    unlockAlertAudioAndNotifications().then((perm) => {
      setAlertsReady(perm === 'granted' || perm === 'unsupported');
    });
    showToast(t.careLoginSuccessToast);
    return true;
  };

  const handleCareLogout = () => {
    stopBookingAlert();
    setIsRinging(false);
    setActiveAlertBooking(null);
    setIsCareAuthenticated(false);
    if (isDeveloperSession) {
      setView('customer');
    }
    try {
      window.localStorage.removeItem(STORAGE_KEYS.careAuth);
      if (typeof window !== 'undefined' && window.location.search.includes('care=')) {
        const url = new URL(window.location.href);
        url.searchParams.delete('care');
        window.history.replaceState({}, '', url.toString());
      }
    } catch {
      // ignore storage or history errors
    }
  };

  const handleStopRingtone = () => {
    stopBookingAlert();
    setIsRinging(false);
  };

  const handleEnableAlerts = async () => {
    const perm = await unlockAlertAudioAndNotifications();
    setAlertsReady(perm === 'granted' || perm === 'unsupported');
  };

  const handleTestAlert = () => {
    if (view !== 'admin' || !effectiveCareAuth) return;
    const sample =
      bookings.find((b) => b.status === 'pending') ?? bookings[0] ?? null;
    setActiveAlertBooking(sample);
    setIsRinging(true);
    const body = sample
      ? `${lang === 'te' ? sample.serviceTe : sample.serviceEn} · ${sample.customer}`
      : t.incomingAlertBody;
    playBookingAlert(t.incomingAlertTitle, body);
  };

  const handleUpdateStatus = async (
    id: number,
    status: BookingStatus,
    docId?: string
  ) => {
    const targetDocId =
      docId || bookings.find((b) => b.id === id)?.docId;

    if (targetDocId) {
      const targetPath = `${SSPART_BOOKINGS_COLLECTION}/${targetDocId}`;
      try {
        const dispatchRef = doc(db, SSPART_COURIER_DISPATCH_COLLECTION, targetDocId);
        const dispatchSnap = await getDoc(dispatchRef);
        if (dispatchSnap.exists()) {
          const batch = writeBatch(db);
          batch.update(doc(db, SSPART_BOOKINGS_COLLECTION, targetDocId), {
            status,
            updatedAt: serverTimestamp(),
          });
          batch.update(dispatchRef, {
            status,
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
        } else {
          await updateDoc(doc(db, SSPART_BOOKINGS_COLLECTION, targetDocId), {
            status,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        try {
          handleFirestoreError(error, OperationType.UPDATE, targetPath);
        } catch (wrapped) {
          setFirestoreError(wrapped as Error);
        }
        return;
      }
    } else {
      setBookings((prev) =>
        prev.map((b) => (b.id === id ? { ...b, status } : b))
      );
    }

    if (status === 'accepted' || status === 'completed' || status === 'cancelled') {
      stopBookingAlert();
      setIsRinging(false);
      if (activeAlertBooking?.id === id) {
        setActiveAlertBooking(null);
      }
    }
    showToast(t.statusUpdatedToast);
  };

  const handleRegisterPartner = async (payload: {
    name: string;
    phone: string;
    area: string;
    bikeNumber: string;
    password: string;
  }): Promise<{ ok: boolean; partner?: DeliveryPartner; error?: string }> => {
    setIsSubmittingPartner(true);
    const cleanPhone = payload.phone.replace(/\D/g, '').slice(-10);
    const partnerDocId = `rider_${cleanPhone}`;
    const partnerPath = `${SSPART_PARTNERS_COLLECTION}/${partnerDocId}`;
    try {
      const existingSnap = await getDoc(doc(db, SSPART_PARTNERS_COLLECTION, partnerDocId));
      if (existingSnap.exists()) {
        return { ok: false, error: t.partnerDuplicatePhoneError };
      }

      const partnerId = `SSP-${Math.floor(1000 + Math.random() * 9000)}`;
      const passwordHash = await hashPartnerPassword(payload.password);
      const partnerDoc = buildValidatedPartnerDoc({
        partnerId,
        name: payload.name,
        phone: cleanPhone,
        area: payload.area,
        bikeNumber: payload.bikeNumber,
        passwordHash,
      });
      await setDoc(doc(db, SSPART_PARTNERS_COLLECTION, partnerDocId), partnerDoc);
      const created: DeliveryPartner = {
        uid: partnerDoc.uid,
        partnerId: partnerDoc.partnerId,
        name: partnerDoc.name,
        phone: partnerDoc.phone,
        area: partnerDoc.area,
        bikeNumber: partnerDoc.bikeNumber,
        status: 'pending',
        createdAtMs: Date.now(),
      };
      setActivePartnerDocId(partnerDoc.uid);
      setIsPartnerLoggedIn(true);
      setPartnerProfile(created);
      showToast(`${t.partnerRegistrationPendingToast} (${created.partnerId})`);
      return { ok: true, partner: created };
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.CREATE, partnerPath);
      } catch (wrapped) {
        setFirestoreError(wrapped as Error);
      }
      return { ok: false, error: t.partnerInvalidCredentialsError };
    } finally {
      setIsSubmittingPartner(false);
    }
  };

  const handleLoginPartner = async (
    idOrPhone: string,
    password: string
  ): Promise<{ ok: boolean; partner?: DeliveryPartner; error?: string }> => {
    setIsSubmittingPartner(true);
    try {
      const raw = idOrPhone.trim();
      const digits = raw.replace(/\D/g, '');
      const upper = raw.toUpperCase();

      let targetSnap: DocumentSnapshot | null = null;
      if (digits.length === 10) {
        targetSnap = await getDoc(
          doc(db, SSPART_PARTNERS_COLLECTION, `rider_${digits}`)
        );
      } else if (/^SSP-[0-9]{4}$/.test(upper)) {
        const q = query(
          collection(db, SSPART_PARTNERS_COLLECTION),
          where('partnerId', '==', upper),
          limit(1)
        );
        const querySnap = await getDocs(q);
        targetSnap = querySnap.docs[0] ?? null;
      }

      if (!targetSnap || !targetSnap.exists()) {
        return { ok: false, error: t.partnerInvalidCredentialsError };
      }

      const data = targetSnap.data() as Record<string, unknown>;
      const storedHash =
        typeof data.passwordHash === 'string' ? data.passwordHash : '';
      if (!storedHash) {
        return { ok: false, error: t.partnerInvalidCredentialsError };
      }

      const validPassword = await verifyPartnerPassword(password, storedHash);
      if (!validPassword) {
        return { ok: false, error: t.partnerInvalidCredentialsError };
      }

      const mapped = mapDocToPartner(targetSnap);
      if (!mapped) {
        return { ok: false, error: t.partnerInvalidCredentialsError };
      }

      setActivePartnerDocId(targetSnap.id);
      setIsPartnerLoggedIn(true);
      setPartnerProfile(mapped);
      return { ok: true, partner: mapped };
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.GET, SSPART_PARTNERS_COLLECTION);
      } catch (wrapped) {
        setFirestoreError(wrapped as Error);
      }
      return { ok: false, error: t.partnerInvalidCredentialsError };
    } finally {
      setIsSubmittingPartner(false);
    }
  };

  const handlePartnerLogout = async () => {
    stopRiderDispatchRingtone();
    const currentPartner = partnerProfile;
    setIsPartnerLoggedIn(false);
    setActivePartnerDocId(null);
    setPartnerProfile(null);
    setRiderCoords(null);
    setRiderGpsStatus('idle');
    lastGpsPingRef.current = null;
    if (currentPartner?.uid && currentPartner.status === 'approved') {
      try {
        await updateDoc(doc(db, SSPART_PARTNERS_COLLECTION, currentPartner.uid), {
          isOnline: false,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore offline logout cleanup error
      }
    }
  };

  const handleSetManualRiderLocation = async (locality: string) => {
    const coord = HYDERABAD_LOCALITY_COORDS[locality] ?? resolveHyderabadCoords(locality);
    setRiderCoords(coord);
    setRiderGpsStatus('active');
    lastGpsPingRef.current = { atMs: Date.now(), lat: coord.lat, lng: coord.lng };
    if (partnerProfile?.uid && partnerProfile.status === 'approved') {
      try {
        await updateDoc(doc(db, SSPART_PARTNERS_COLLECTION, partnerProfile.uid), {
          isOnline: true,
          lat: Number(coord.lat.toFixed(6)),
          lng: Number(coord.lng.toFixed(6)),
          lastLocationAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore transient write error
      }
    }
  };

  const handleUpdatePartnerApproval = async (
    partnerUid: string,
    status: 'approved' | 'rejected'
  ) => {
    const targetPath = `${SSPART_PARTNERS_COLLECTION}/${partnerUid}`;
    try {
      await updateDoc(doc(db, SSPART_PARTNERS_COLLECTION, partnerUid), {
        status,
        updatedAt: serverTimestamp(),
      });
      showToast(t.partnerStatusUpdatedToast);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, targetPath);
      } catch (wrapped) {
        setFirestoreError(wrapped as Error);
      }
    }
  };

  const handleAcceptCourierDispatch = async (
    dispatch: CourierDispatchOrder
  ): Promise<boolean> => {
    if (!partnerProfile || partnerProfile.status !== 'approved') {
      showToast(t.partnerPendingApprovalTitle, 'error');
      return false;
    }
    stopRiderDispatchRingtone();
    const dispatchDocId = dispatch.docId || dispatch.bookingId;
    const partnerDocId = activePartnerDocId || partnerProfile.uid;
    setClaimingDispatchId(dispatch.bookingId);
    const targetPath = `${SSPART_COURIER_DISPATCH_COLLECTION}/${dispatchDocId}`;

    try {
      const txResult = await runTransaction(db, async (tx) => {
        const dispatchRef = doc(
          db,
          SSPART_COURIER_DISPATCH_COLLECTION,
          dispatchDocId
        );
        const bookingRef = doc(db, SSPART_BOOKINGS_COLLECTION, dispatch.bookingId);
        const partnerRef = doc(db, SSPART_PARTNERS_COLLECTION, partnerDocId);
        const [dispatchSnap, bookingSnap, partnerSnap] = await Promise.all([
          tx.get(dispatchRef),
          tx.get(bookingRef),
          tx.get(partnerRef),
        ]);

        if (!partnerSnap.exists()) {
          throw new Error('PARTNER_NOT_APPROVED');
        }
        const partnerData = partnerSnap.data() as Record<string, unknown>;
        const serverPartnerStatus =
          typeof partnerData.status === 'string' ? partnerData.status : 'pending';
        if (serverPartnerStatus !== 'approved' && serverPartnerStatus !== 'active') {
          throw new Error('PARTNER_NOT_APPROVED');
        }

        if (!dispatchSnap.exists() || dispatchSnap.data().status !== 'pending') {
          throw new Error('ORDER_ALREADY_CLAIMED');
        }
        if (!bookingSnap.exists() || bookingSnap.data().status !== 'pending') {
          throw new Error('ORDER_ALREADY_CLAIMED');
        }

        const resolvedUid = /^rider_[0-9]{10}$/.test(partnerSnap.id)
          ? partnerSnap.id
          : typeof partnerData.uid === 'string'
            ? partnerData.uid
            : partnerDocId;
        const resolvedPartnerId =
          typeof partnerData.partnerId === 'string'
            ? partnerData.partnerId
            : partnerProfile.partnerId;
        const resolvedName =
          typeof partnerData.name === 'string'
            ? partnerData.name
            : partnerProfile.name;
        const resolvedPhone =
          typeof partnerData.phone === 'string'
            ? partnerData.phone
            : partnerProfile.phone;
        const resolvedBike =
          typeof partnerData.bikeNumber === 'string'
            ? partnerData.bikeNumber
            : '';

        const buildClaimPayload = (): Record<string, unknown> => {
          const payload: Record<string, unknown> = {
            status: 'accepted',
            acceptedByUid: resolvedUid,
            acceptedByPartnerId: resolvedPartnerId,
            acceptedByName: resolvedName,
            acceptedByPhone: resolvedPhone,
            updatedAt: serverTimestamp(),
          };
          if (resolvedBike.length >= 2 && resolvedBike.length <= 30) {
            payload.acceptedByBikeNumber = resolvedBike;
          }
          return payload;
        };

        tx.update(bookingRef, buildClaimPayload());
        tx.update(dispatchRef, buildClaimPayload());

        const mappedBooking = mapDocToBooking(bookingSnap);
        const updatedBooking: Booking = {
          ...mappedBooking,
          status: 'accepted',
          acceptedByUid: resolvedUid,
          acceptedByPartnerId: resolvedPartnerId,
          acceptedByName: resolvedName,
          acceptedByPhone: resolvedPhone,
          acceptedByBikeNumber:
            resolvedBike.length >= 2 && resolvedBike.length <= 30
              ? resolvedBike
              : mappedBooking.acceptedByBikeNumber,
        };
        const updatedDispatch: CourierDispatchOrder = {
          ...dispatch,
          docId: dispatchDocId,
          status: 'accepted',
          acceptedByUid: resolvedUid,
          acceptedByPartnerId: resolvedPartnerId,
          acceptedByName: resolvedName,
          acceptedByPhone: resolvedPhone,
          acceptedByBikeNumber:
            resolvedBike.length >= 2 && resolvedBike.length <= 30
              ? resolvedBike
              : dispatch.acceptedByBikeNumber,
        };
        return { updatedBooking, updatedDispatch };
      });

      setAvailableDispatches((prev) =>
        prev.filter((item) => item.bookingId !== dispatch.bookingId)
      );
      setMyDispatches((prev) => [
        txResult.updatedDispatch,
        ...prev.filter((item) => item.bookingId !== dispatch.bookingId),
      ]);
      setPartnerAcceptedBookings((prev) => [
        txResult.updatedBooking,
        ...prev.filter((item) => item.docId !== txResult.updatedBooking.docId),
      ]);
      showToast(t.partnerAcceptedToast, 'success');
      return true;
    } catch (error) {
      const errCode =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      const msg = error instanceof Error ? error.message : String(error);
      console.error('Partner accept booking error:', {
        path: targetPath,
        bookingId: dispatch.bookingId,
        dispatchDocId,
        partnerDocId,
        code: errCode,
        message: msg,
      });

      if (msg.includes('ORDER_ALREADY_CLAIMED') || errCode === 'failed-precondition') {
        showToast(t.partnerOrderAlreadyClaimedToast, 'error');
      } else if (msg.includes('PARTNER_NOT_APPROVED')) {
        showToast(t.partnerPendingApprovalTitle, 'error');
      } else if (
        errCode === 'permission-denied' ||
        msg.toLowerCase().includes('permission')
      ) {
        showToast(t.partnerAcceptPermissionErrorToast, 'error');
      } else if (
        errCode === 'unavailable' ||
        errCode === 'deadline-exceeded' ||
        errCode === 'aborted' ||
        msg.toLowerCase().includes('offline') ||
        msg.toLowerCase().includes('network')
      ) {
        showToast(t.partnerAcceptNetworkErrorToast, 'error');
      } else {
        showToast(t.partnerAcceptGenericErrorToast, 'error');
      }
      return false;
    } finally {
      setClaimingDispatchId(null);
    }
  };

  const handleCompleteCourierDispatch = async (dispatch: CourierDispatchOrder) => {
    if (!partnerProfile || partnerProfile.status !== 'approved') return;
    const dispatchDocId = dispatch.docId || dispatch.bookingId;
    setClaimingDispatchId(dispatch.bookingId);
    const targetPath = `${SSPART_COURIER_DISPATCH_COLLECTION}/${dispatchDocId}`;
    try {
      const batch = writeBatch(db);
      const completePayload = {
        status: 'completed',
        updatedAt: serverTimestamp(),
      };
      batch.update(
        doc(db, SSPART_BOOKINGS_COLLECTION, dispatch.bookingId),
        completePayload
      );
      batch.update(
        doc(db, SSPART_COURIER_DISPATCH_COLLECTION, dispatchDocId),
        completePayload
      );
      await batch.commit();
      setMyDispatches((prev) =>
        prev.map((item) =>
          item.bookingId === dispatch.bookingId
            ? { ...item, status: 'completed' }
            : item
        )
      );
      setPartnerAcceptedBookings((prev) =>
        prev.map((item) =>
          item.docId === dispatch.bookingId
            ? { ...item, status: 'completed' }
            : item
        )
      );
      showToast(t.partnerCompletedToast, 'success');
    } catch (error) {
      const errCode =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      const msg = error instanceof Error ? error.message : String(error);
      console.error('Partner complete booking error:', {
        path: targetPath,
        code: errCode,
        message: msg,
      });
      if (errCode === 'permission-denied' || msg.toLowerCase().includes('permission')) {
        showToast(t.partnerAcceptPermissionErrorToast, 'error');
      } else if (
        errCode === 'unavailable' ||
        errCode === 'deadline-exceeded' ||
        msg.toLowerCase().includes('offline') ||
        msg.toLowerCase().includes('network')
      ) {
        showToast(t.partnerAcceptNetworkErrorToast, 'error');
      } else {
        showToast(t.partnerAcceptGenericErrorToast, 'error');
      }
    } finally {
      setClaimingDispatchId(null);
    }
  };

  const handleSubmitRating = async (
    booking: Booking,
    payload: {
      rating: number;
      ratingTags: string[];
      ratingComment: string;
    }
  ) => {
    if (!booking.docId) return;
    setIsSubmittingRating(true);
    const targetPath = `${SSPART_BOOKINGS_COLLECTION}/${booking.docId}`;
    try {
      const updatePayload: Record<string, unknown> = {
        rating: Math.max(1, Math.min(5, Math.round(payload.rating))),
        ratingTags: payload.ratingTags.slice(0, 5).map((tag) => tag.slice(0, 60)),
        ratedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (payload.ratingComment.trim()) {
        updatePayload.ratingComment = payload.ratingComment.trim().slice(0, 400);
      }

      await updateDoc(doc(db, SSPART_BOOKINGS_COLLECTION, booking.docId), updatePayload);
      setRatingBooking(null);
      showToast(t.ratingSuccessToast);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, targetPath);
      } catch (wrapped) {
        setFirestoreError(wrapped as Error);
      }
    } finally {
      setIsSubmittingRating(false);
    }
  };

  const handleCopyPhone = (phone: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(phone).catch(() => {});
    }
    showToast(t.phoneCopiedToast);
  };

  const handleSaveProfile = (updated: UserProfile) => {
    setProfile(updated);
    const activePhone = (updated.phone || loggedInPhone || '').replace(/\D/g, '').slice(-10);
    if (activePhone === AUTHORIZED_DEV_PHONE) {
      setLoggedInPhone(AUTHORIZED_DEV_PHONE);
      setIsCareAuthenticated(true);
    } else if (activePhone.length === 10) {
      setIsCareAuthenticated(false);
    }
    const customerDocId =
      activePhone.length === 10 ? `phone_${activePhone}` : clientOwnerId;
    void upsertCustomerDirectoryRecord({
      docId: customerDocId,
      name: updated.name,
      phone: activePhone,
      email: updated.email ?? '',
      location: updated.defaultLocality || '',
      pickupAddress: updated.defaultLocality || '',
      source: 'profile',
    });
    showToast(t.profileSavedToast);
  };

  const handleAddAddress = (addr: Omit<SavedAddress, 'id'>) => {
    const newAddr: SavedAddress = {
      ...addr,
      id: `addr-${Date.now()}`,
    };
    setSavedAddresses((prev) => [...prev, newAddr]);
    const formattedAddress = `${addr.locality} · ${addr.details}`;
    const activePhone = (loggedInPhone || profile.phone || '').replace(/\D/g, '').slice(-10);
    if (activePhone || profile.name.trim()) {
      const customerDocId =
        activePhone.length === 10 ? `phone_${activePhone}` : clientOwnerId;
      void upsertCustomerDirectoryRecord({
        docId: customerDocId,
        name: profile.name,
        phone: activePhone,
        email: profile.email || '',
        location: formattedAddress,
        pickupAddress: formattedAddress,
        source: 'profile',
      });
    }
    showToast(t.addressSavedToast);
  };

  const handleRemoveAddress = (id: string) => {
    setSavedAddresses((prev) => prev.filter((a) => a.id !== id));
  };

  const handleLoginSuccess = async (details: CustomerLoginPayload) => {
    const cleanPhone = details.phone.replace(/\D/g, '').slice(-10);
    if (cleanPhone.length !== 10) {
      showToast(t.invalidPhoneMsg, 'error');
      return;
    }
    const isDevAccount = cleanPhone === AUTHORIZED_DEV_PHONE;
    const cleanName = details.name.trim() || (isDevAccount ? 'S Spot Developer' : '');
    const customerDocId = `phone_${cleanPhone}`;
    const localityFallback = profile.defaultLocality || 'Hyderabad';

    await upsertCustomerDirectoryRecord({
      docId: customerDocId,
      name: cleanName,
      phone: cleanPhone,
      email: profile.email ?? '',
      location: localityFallback,
      pickupAddress: localityFallback,
      source: 'login',
    });

    setLoggedInPhone(cleanPhone);
    setIsCareAuthenticated(isDevAccount);
    setProfile((prev) => ({
      ...prev,
      phone: cleanPhone,
      name: cleanName || prev.name,
    }));

    const queued = pendingBookingIntent;
    setPendingBookingIntent(null);
    setShowBookingSignInModal(false);

    if (queued) {
      if (queued.kind === 'courier-flow') {
        setShowCourierFlow(true);
      } else {
        setPresetDistanceKm(
          typeof queued.distanceKm === 'number' && queued.distanceKm > 0
            ? queued.distanceKm
            : undefined
        );
        setPresetRoute(queued.routeInfo ?? {});
        setSelectedService(queued.service);
      }
    } else {
      setView('customer');
    }

    showToast(t.welcomeAppToast);
  };

  const handleLogout = () => {
    void signOut(auth).catch(() => undefined);
    setLoggedInPhone(null);
    setIsCareAuthenticated(false);
    setPendingBookingIntent(null);
    setShowBookingSignInModal(false);
    showToast(t.loggedOutToast);
  };

  const isCustomerGateActive = false;

  const navItems: { id: ViewType; label: string }[] = [
    { id: 'customer', label: t.navHome },
    { id: 'my-bookings', label: t.navBookings },
    { id: 'partner', label: t.navPartner },
    { id: 'admin', label: t.navAdmin },
    { id: 'login', label: t.navLogin },
  ];

  const handleOpenTechniciansSection = () => {
    setView('technicians');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900 flex flex-col">
      {/* Top Bar Contract: Frosted Glass Bar */}
        <header className="sticky top-0 z-30 bg-white/82 backdrop-blur-xl border-b border-slate-200/75 shadow-[0_1px_0_rgba(15,23,42,0.04)]">
          <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
            <button
              type="button"
              onClick={() => setView(isCustomerGateActive ? 'login' : 'customer')}
              aria-label="S Spot Courier - sspartcourier.online"
              className="flex items-center gap-2 sm:gap-2.5 text-left min-w-0 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-xl tap-spring cursor-pointer"
            >
              <SspartLogo className="w-9 h-9 sm:w-10 sm:h-10 md:w-11 md:h-11 shrink-0 shadow-xs ring-1 ring-slate-200/80" />
              <span className="flex flex-col leading-tight min-w-0">
                <span className="text-sm sm:text-base md:text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap">
                  <span className="text-[#1D6FB8]">S Spot</span>{' '}
                  <span className="text-[#EA580C]">Courier</span>
                </span>
                <span className="text-[10px] sm:text-[11px] font-bold tracking-tight text-slate-500 whitespace-nowrap">
                  sspartcourier.online
                </span>
              </span>
            </button>

            {!isCustomerGateActive && (
              <nav
                aria-label="Primary navigation"
                className="hidden md:flex items-center gap-3.5 lg:gap-6 text-xs lg:text-sm font-medium text-slate-600"
              >
              {navItems.map((item) => {
                const active = view === item.id;
                return (
                  <span key={item.id} className="inline-flex items-center gap-3.5 lg:gap-6">
                    <button
                      type="button"
                      onClick={() => setView(item.id)}
                      className={`py-1.5 transition-all whitespace-nowrap shrink-0 border-b-2 cursor-pointer tap-spring ${
                        active
                          ? 'text-[#2563EB] border-[#2563EB] font-semibold'
                          : 'border-transparent hover:text-slate-900'
                      }`}
                    >
                      {item.label}
                    </button>
                    {item.id === 'my-bookings' && (
                      <>
                        <button
                          type="button"
                          onClick={handleOpenTechniciansSection}
                          className={`py-1.5 transition-all whitespace-nowrap shrink-0 border-b-2 cursor-pointer tap-spring ${
                            view === 'technicians'
                              ? 'text-[#2563EB] border-[#2563EB] font-semibold'
                              : 'border-transparent hover:text-[#2563EB] text-slate-600'
                          }`}
                        >
                          {lang === 'te' ? 'టెక్నీషియన్లు' : 'Technicians'}
                        </button>
                        <a
                          href="https://play.google.com/store/apps/details?id=com.ridego.passenger"
                          target="_blank"
                          rel="noopener noreferrer"
                          title="RideGo Mobility on Google Play"
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50/90 hover:bg-amber-100 border border-[#facc15] text-slate-900 text-xs font-semibold shadow-2xs transition-all whitespace-nowrap shrink-0 tap-spring"
                        >
                          <img
                            src={ridegoLogoUrl}
                            alt="RideGo Mobility"
                            referrerPolicy="no-referrer"
                            className="w-4 h-4 rounded-full object-contain"
                          />
                          <span>RideGo</span>
                        </a>
                      </>
                    )}
                  </span>
                );
              })}
              </nav>
            )}

            <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
              <button
                type="button"
                onClick={toggleLanguage}
                className="min-h-[38px] sm:min-h-[40px] px-3 sm:px-3.5 py-1.5 rounded-full bg-[#0F172A] hover:bg-slate-800 text-white text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-[0_4px_12px_-4px_rgba(15,23,42,0.4)] cursor-pointer tap-spring"
              >
                <Languages className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                <span>{t.langToggle}</span>
              </button>

              {!isCustomerGateActive && (
                <button
                  type="button"
                  onClick={() => {
                    setView('profile');
                    window.setTimeout(() => {
                      const el = document.getElementById('profile-section');
                      if (el) {
                        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      } else {
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }, 40);
                  }}
                  className={`min-h-[38px] sm:min-h-[40px] px-3 sm:px-4 py-1.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white rounded-full text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 shadow-[0_8px_18px_-6px_rgba(99,102,241,0.55)] whitespace-nowrap shrink-0 cursor-pointer tap-spring ${
                    view === 'profile' ? 'ring-2 ring-violet-300 ring-offset-2' : ''
                  }`}
                >
                  <User className="w-3.5 h-3.5 text-white shrink-0" aria-hidden="true" />
                  <span>{t.navProfile}</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-9 pb-28 md:pb-14">
        {/* Non-blocking Floating Toast Notification */}
        {toastState && (
          <div
            role="status"
            aria-live="polite"
            className={`fixed top-16 sm:top-20 right-4 left-4 sm:left-auto sm:max-w-md z-[60] p-3.5 rounded-xl border shadow-lg text-xs sm:text-sm font-medium flex items-center justify-between gap-3 ${
              toastState.variant === 'error'
                ? 'bg-rose-50 border-rose-300 text-rose-900'
                : 'bg-emerald-50 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {toastState.variant === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              )}
              <span className="break-words">{toastState.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastState(null)}
              aria-label="Dismiss notification"
              className="p-1 rounded-lg hover:bg-black/5 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

          <div key={view} className="animate-[viewEnter_0.22s_cubic-bezier(0.16,1,0.3,1)]">
            {!isCustomerGateActive && view === 'customer' && (
              <CustomerHomeView
                lang={lang}
                onSelectService={handleOpenBooking}
                onOpenCourierFlow={handleRequestCourierFlow}
                onOpenTechnicians={handleOpenTechniciansSection}
                onOpenAppInfoRates={() => setShowAppInfoRates(true)}
                onNotify={showToast}
                onOpenMyBookings={() => setView('my-bookings')}
              />
            )}

            {!isCustomerGateActive && view === 'technicians' && (
              <TechniciansView
                lang={lang}
                onSelectService={(svc) => handleOpenBooking(svc)}
                onBackToHome={() => setView('customer')}
              />
            )}

          {!isCustomerGateActive && view === 'my-bookings' && (
            <MyBookingsView
              lang={lang}
              bookings={bookings}
              lastConfirmedBooking={lastConfirmedBooking}
              onDismissConfirmedBanner={() => setLastConfirmedBooking(null)}
              onCancelBooking={(id, docId) =>
                void handleUpdateStatus(id, 'cancelled', docId)
              }
              onRateBooking={(booking) => setRatingBooking(booking)}
              onTrackBooking={(booking) => setActiveTrackingBooking(booking)}
              onRebook={(svc) => handleOpenBooking(svc)}
              onExploreServices={() => setView('customer')}
            />
          )}

          {!isCustomerGateActive && view === 'profile' && (
            <ProfileView
              lang={lang}
              profile={profile}
              savedAddresses={savedAddresses}
              loggedInPhone={loggedInPhone}
              onSaveProfile={handleSaveProfile}
              onAddAddress={handleAddAddress}
              onRemoveAddress={handleRemoveAddress}
              onSwitchToPartner={() => setView('partner')}
              onSwitchToAdmin={() => setView('admin')}
              onOpenLogin={() => setView('login')}
              onLogout={handleLogout}
            />
          )}

          {view === 'partner' && (
            <DeliveryPartnerView
              lang={lang}
              partnerProfile={partnerProfile}
              isPartnerLoggedIn={isPartnerLoggedIn}
              riderCoords={riderCoords}
              riderGpsStatus={riderGpsStatus}
              availableDispatches={availableDispatches}
              myDispatches={myDispatches}
              acceptedBookings={partnerAcceptedBookings}
              isSubmittingPartner={isSubmittingPartner}
              claimingDispatchId={claimingDispatchId}
              onSelectManualAreaCoords={(loc) => void handleSetManualRiderLocation(loc)}
              onRegisterPartner={handleRegisterPartner}
              onLoginPartner={handleLoginPartner}
              onPartnerLogout={() => void handlePartnerLogout()}
              onAcceptDispatch={handleAcceptCourierDispatch}
              onCompleteDispatch={handleCompleteCourierDispatch}
              onBackToCustomer={() => setView('customer')}
            />
          )}

          {view === 'admin' && (
            <AdminDashboardView
              lang={lang}
              bookings={bookings}
              partners={partnersList}
              customers={customersList}
              isCareAuthenticated={isCareAuthenticated || isDeveloperSession}
              isRinging={isRinging}
              activeAlertBooking={activeAlertBooking}
              alertsReady={alertsReady}
              onCareLogin={handleCareLogin}
              onCareLogout={handleCareLogout}
              onEnableAlerts={handleEnableAlerts}
              onTestAlert={handleTestAlert}
              onStopRingtone={handleStopRingtone}
              onUpdateStatus={(id, status, docId) =>
                void handleUpdateStatus(id, status, docId)
              }
              onUpdatePartnerStatus={(uid, status) =>
                void handleUpdatePartnerApproval(uid, status)
              }
              onCopyPhone={handleCopyPhone}
              onBackToCustomer={() => setView('customer')}
            />
          )}

            {!isCustomerGateActive && view === 'login' && (
              <LoginView
                lang={lang}
                profile={profile}
                loggedInPhone={loggedInPhone}
                onLoginSuccess={handleLoginSuccess}
                onLogout={handleLogout}
                onBackToHome={() => setView('customer')}
              />
            )}

            {isCustomerGateActive && (
              <LoginView
                lang={lang}
                profile={profile}
                loggedInPhone={loggedInPhone}
                onLoginSuccess={handleLoginSuccess}
                onLogout={handleLogout}
              />
            )}
          </div>
        </main>

        {/* Desktop Footer */}
        <footer className="hidden md:block border-t border-slate-200 bg-white">
          <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center gap-2.5 font-semibold text-slate-700">
              <SspartLogo className="w-6 h-6 shrink-0 ring-1 ring-slate-200" />
              <span>S Spot Courier - sspartcourier.online · Hyderabad</span>
            </span>
            <span>₹199 Home Service Visiting Charge · ₹30 (≤3 km) + ₹8/extra km Courier</span>
          </div>
        </footer>

        {/* Mobile Floating Modern Pill-Style Dock */}
        {!isCustomerGateActive && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-3 left-3 right-3 z-40 rounded-full bg-white/90 backdrop-blur-2xl border border-slate-200/90 shadow-[0_16px_40px_-10px_rgba(15,23,42,0.22),0_4px_14px_-2px_rgba(15,23,42,0.08)] grid grid-cols-6 items-center h-[62px] px-1.5 overflow-visible"
        >
          <button
            type="button"
            onClick={() => setView('customer')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold h-[50px] rounded-full transition-all duration-150 active:scale-90 ${
              view === 'customer'
                ? 'bg-blue-50 text-[#2563EB]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Home className="w-[19px] h-[19px]" />
            <span className="truncate max-w-full px-0.5">{t.navHome}</span>
          </button>

          {/* RideGo Mobility Logo Button linking to Google Play Store */}
          <a
            href="https://play.google.com/store/apps/details?id=com.ridego.passenger"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="RideGo Mobility on Google Play"
            className="flex flex-col items-center justify-center -mt-5 cursor-pointer group"
          >
            <div className="w-12 h-12 bg-white rounded-full flex items-center justify-center border-2 border-[#facc15] shadow-[0_10px_24px_-6px_rgba(234,179,8,0.48)] transition-transform duration-150 group-active:scale-90 overflow-hidden">
              <img
                src={ridegoLogoUrl}
                alt="RideGo Mobility"
                referrerPolicy="no-referrer"
                className="w-9 h-9 object-contain rounded-full"
              />
            </div>
            <span className="text-[10px] text-slate-900 mt-0.5 font-bold leading-none">
              RideGo
            </span>
          </a>

          <button
            type="button"
            onClick={handleOpenTechniciansSection}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold h-[50px] rounded-full transition-all duration-150 active:scale-90 ${
              view === 'technicians'
                ? 'bg-orange-50 text-[#EA580C]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wrench className="w-[19px] h-[19px]" />
            <span className="truncate max-w-full px-0.5">
              {lang === 'te' ? 'టెక్నీషియన్లు' : 'Technicians'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setView('partner')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold h-[50px] rounded-full transition-all duration-150 active:scale-90 ${
              view === 'partner'
                ? 'bg-blue-50 text-[#2563EB]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Bike className="w-[19px] h-[19px]" />
            <span className="truncate max-w-full px-0.5">{t.navPartner}</span>
          </button>

          <button
            type="button"
            onClick={() => setView('admin')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold h-[50px] rounded-full transition-all duration-150 active:scale-90 ${
              view === 'admin'
                ? 'bg-blue-50 text-[#2563EB]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ShieldCheck className="w-[19px] h-[19px]" />
            <span className="truncate max-w-full px-0.5">{t.navAdmin}</span>
          </button>

          <button
            type="button"
            onClick={() => setView('login')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold h-[50px] rounded-full transition-all duration-150 active:scale-90 ${
              view === 'login'
                ? 'bg-blue-50 text-[#2563EB]'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LogIn className="w-[19px] h-[19px]" />
            <span className="truncate max-w-full px-0.5">{t.navLogin}</span>
          </button>
        </nav>
        )}

        {/* Eye-Catching Floating Menu / All Services Button */}
        {!isCustomerGateActive &&
          view !== 'admin' &&
          view !== 'partner' &&
          !showAllServicesMenu &&
          !showCourierFlow &&
          !showAppInfoRates &&
          !selectedService && (
            <button
              type="button"
              onClick={() => setShowAllServicesMenu(true)}
              aria-label={
                lang === 'te'
                  ? 'మెనూ / అన్ని సేవలు చూడండి'
                  : 'Open Menu / All Services'
              }
              className="menu-fab-pulse fixed bottom-[84px] right-3.5 md:bottom-6 md:right-6 z-35 min-h-[48px] px-4 sm:px-5 py-2.5 rounded-full bg-gradient-to-r from-[#0B1120] via-[#1E3A8A] to-[#2563EB] hover:from-[#0F172A] hover:to-[#1D4ED8] text-white border border-sky-300/35 flex items-center gap-2.5 cursor-pointer tap-spring"
            >
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
              </span>
              <LayoutGrid className="w-4 h-4 text-sky-200 shrink-0" aria-hidden="true" />
              <span className="text-xs sm:text-sm font-bold tracking-tight whitespace-nowrap">
                {lang === 'te' ? 'మెనూ · All Services' : 'Menu / All Services'}
              </span>
            </button>
          )}

        {/* S Spot Courier · Instant Spot Delivery & Single Map Modal */}
        <CourierSpotModal
          isOpen={showCourierFlow}
          lang={lang}
          onClose={() => setShowCourierFlow(false)}
          onNotify={showToast}
          onBookCourierRoute={(route) => {
            const courierService =
              SERVICES_LIST.find((s) => s.id === 'courier') ?? SERVICES_LIST[0];
            setShowCourierFlow(false);
            handleOpenBooking(courierService, route.distanceKm, {
              pickupLabel: route.pickupLabel,
              dropLabel: route.dropLabel,
              pickupCoord: route.pickupCoord,
              dropCoord: route.dropCoord,
              courierMode: route.courierMode,
            });
          }}
        />

        {/* All Services & Shop Delivery Drawer/Modal */}
        <AllServicesMenuModal
          isOpen={showAllServicesMenu}
          lang={lang}
          onClose={() => setShowAllServicesMenu(false)}
          onSelectDeliveryItem={handleSelectMenuDeliveryItem}
          onSelectTechnicianService={handleSelectMenuTechnician}
          onOpenAppInfoRates={() => {
            setShowAllServicesMenu(false);
            setShowAppInfoRates(true);
          }}
        />

        {/* App Info, Rates, Technician Terms & Safety Policy Modal */}
        <AppInfoRatesModal
          isOpen={showAppInfoRates}
          lang={lang}
          onClose={() => setShowAppInfoRates(false)}
        />

        {/* Booking Modal */}
        <BookingModal
          service={selectedService}
          initialDistanceKm={presetDistanceKm}
          initialPickupLabel={presetRoute.pickupLabel}
          initialDropLabel={presetRoute.dropLabel}
          initialPickupCoord={presetRoute.pickupCoord}
          initialDropCoord={presetRoute.dropCoord}
          initialCourierMode={presetRoute.courierMode}
          initialNotes={presetRoute.notes}
          lang={lang}
          userProfile={profile}
          savedAddresses={savedAddresses}
          isSubmitting={isSubmittingBooking}
          onClose={() => setSelectedService(null)}
          onConfirm={handleConfirmBooking}
        />

        {/* Instant Customer Live Rider Tracking Pop-Up */}
        <CustomerTrackingModal
          booking={activeTrackingBooking}
          lang={lang}
          onClose={() => setActiveTrackingBooking(null)}
        />

        {/* Completed Booking Rating Modal */}
        <RatingModal
          booking={ratingBooking}
          lang={lang}
          isSubmitting={isSubmittingRating}
          onClose={() => setRatingBooking(null)}
          onSubmitRating={handleSubmitRating}
        />

        {/* Customer Sign-In Prompt Modal (triggered on courier/delivery booking if not signed in) */}
        {showBookingSignInModal && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.bookingSignInPromptTitle}
            onClick={() => {
              setShowBookingSignInModal(false);
              setPendingBookingIntent(null);
            }}
            className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md my-auto"
            >
              <LoginView
                lang={lang}
                profile={profile}
                loggedInPhone={loggedInPhone}
                isBookingPrompt
                onLoginSuccess={handleLoginSuccess}
                onLogout={handleLogout}
                onClose={() => {
                  setShowBookingSignInModal(false);
                  setPendingBookingIntent(null);
                }}
              />
            </div>
          </div>
        )}

        {/* Two Smart Apps Celebration Popup (auto-closes after 6 seconds) */}
        {showCelebrationPopup && !showSplashScreen && !isCustomerGateActive && (
          <div
            id="celebrationPopup"
            role="dialog"
            aria-modal="true"
            aria-label="S Spot Courier - sspartcourier.online Celebration"
            onClick={() => setShowCelebrationPopup(false)}
            className="fixed inset-0 z-[9999] bg-black/70 flex items-center justify-center p-4 animate-[fadeIn_0.3s_ease-in-out]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-[92%] max-w-[550px] bg-white rounded-2xl overflow-hidden shadow-2xl text-center animate-[scaleUp_0.3s_ease-in-out]"
            >
              <div className="bg-gradient-to-r from-[#0B1120] via-[#1E3A8A] to-[#0F172A] px-4 py-2.5 flex items-center justify-between gap-3 border-b border-white/10">
                <div className="flex items-center gap-2.5 min-w-0 text-left">
                  <SspartLogo className="w-8 h-8 shrink-0 ring-2 ring-white/40" />
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-extrabold text-white tracking-tight truncate">
                      S Spot Courier - sspartcourier.online
                    </p>
                    <p className="text-[10px] text-sky-200 truncate">
                      Hyderabad Instant Courier & Home Services
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close celebration popup"
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowCelebrationPopup(false);
                  }}
                  className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white text-base flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  ✕
                </button>
              </div>
              <img
                src={celebrationBannerUrl}
                alt="S Spot Courier - sspartcourier.online Celebration"
                referrerPolicy="no-referrer"
                className="w-full h-auto block"
              />
            </div>
          </div>
        )}

        {/* Branded Startup Splash Screen */}
        {showSplashScreen && (
          <div
            role="status"
            aria-label="Loading S Spot Courier"
            onClick={() => setShowSplashScreen(false)}
            className="fixed inset-0 z-[10000] bg-gradient-to-br from-[#0B1120] via-[#1E3A8A] to-[#0F172A] flex flex-col items-center justify-center p-6 text-center cursor-pointer animate-[fadeIn_0.2s_ease-out]"
          >
            <div className="relative flex flex-col items-center animate-[scaleUp_0.35s_cubic-bezier(0.16,1,0.3,1)]">
              <div className="absolute -inset-6 rounded-full bg-sky-400/20 blur-2xl pointer-events-none" />
              <SspartLogo className="relative w-28 h-28 sm:w-32 sm:h-32 shadow-[0_20px_50px_-10px_rgba(37,99,235,0.65)] ring-4 ring-white/90" />
              <h1 className="mt-5 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                S Spot Courier
              </h1>
              <p className="mt-1 text-sm sm:text-base font-bold text-amber-300 tracking-wide">
                sspartcourier.online
              </p>
              <p className="mt-3 text-xs text-sky-200/90 font-medium">
                Hyderabad Instant Spot Delivery & Trusted Technicians
              </p>
            </div>
          </div>
        )}
      </div>
  );
}
