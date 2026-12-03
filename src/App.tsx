import { useEffect, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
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
  Bike,
  CheckCircle2,
  ClipboardList,
  Home,
  Languages,
  LogIn,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  buildValidatedCourierDispatchDoc,
  buildValidatedFirestoreBooking,
  buildValidatedPartnerDoc,
  db,
  handleFirestoreError,
  OperationType,
  SSPART_BOOKINGS_COLLECTION,
  SSPART_COURIER_DISPATCH_COLLECTION,
  SSPART_PARTNERS_COLLECTION,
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
  DeliveryPartner,
  Language,
  SavedAddress,
  ServiceItem,
  UserProfile,
  ViewType,
} from './types';
import {
  CUSTOMER_CARE_PHONE,
  HYDERABAD_LOCALITY_COORDS,
  INITIAL_ADDRESSES,
  INITIAL_PROFILE,
  TRANSLATIONS,
} from './data/sspartData';
import { CustomerHomeView } from './components/CustomerHomeView';
import { MyBookingsView } from './components/MyBookingsView';
import { ProfileView } from './components/ProfileView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { DeliveryPartnerView } from './components/DeliveryPartnerView';
import { BookingModal } from './components/BookingModal';
import { RatingModal } from './components/RatingModal';
import { CustomerTrackingModal } from './components/CustomerTrackingModal';
import { LoginView } from './components/LoginView';
import { SspartLogo } from './components/SspartLogo';

const MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';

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

function mapDocToBooking(snapshot: QueryDocumentSnapshot): Booking {
  const data = snapshot.data() as Record<string, unknown>;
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
      data.courierMode === 'SpotDelivery' || data.courierMode === 'Courier'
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

function mapDocToDispatch(snapshot: QueryDocumentSnapshot): CourierDispatchOrder {
  const data = snapshot.data() as Record<string, unknown>;
  const ts = data.createdAt instanceof Timestamp ? data.createdAt : null;
  return {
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
    courierMode: data.courierMode === 'Courier' ? 'Courier' : 'SpotDelivery',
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
  };
}

export default function App() {
  const [lang, setLang] = useState<Language>(() =>
    loadFromStorage<Language>(STORAGE_KEYS.lang, 'te')
  );
  const [view, setView] = useState<ViewType>(() =>
    detectCareUrlParam() ? 'admin' : 'customer'
  );
  const [isCareAuthenticated, setIsCareAuthenticated] = useState<boolean>(() => {
    if (detectCareUrlParam()) return true;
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
  const [loggedInPhone, setLoggedInPhone] = useState<string | null>(() =>
    loadFromStorage<string | null>(STORAGE_KEYS.authPhone, null)
  );

  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [presetDistanceKm, setPresetDistanceKm] = useState<number | undefined>(
    undefined
  );
  const [presetRoute, setPresetRoute] = useState<{
    pickupLabel?: string;
    dropLabel?: string;
    pickupCoord?: { lat: number; lng: number };
    dropCoord?: { lat: number; lng: number };
    courierMode?: CourierDeliveryMode;
  }>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState<boolean>(false);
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
    return () => {
      stopBookingAlert();
    };
  }, []);

  // Ensure ringtone never plays outside the authenticated Customer Care panel
  useEffect(() => {
    if (view !== 'admin' || !isCareAuthenticated) {
      stopBookingAlert();
      setIsRinging(false);
      setActiveAlertBooking(null);
    }
  }, [view, isCareAuthenticated]);

  // Real-time Firestore onSnapshot listener on sspart_bookings (direct APK/browser support without Google OAuth)
  useEffect(() => {
    const isCareLiveStream = view === 'admin' && isCareAuthenticated;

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
        const mapped = snapshot.docs.map(mapDocToBooking);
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
            .find((bk) => bk.status === 'pending');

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
  }, [clientOwnerId, view, isCareAuthenticated, lang, t.incomingAlertTitle]);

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
        try {
          handleFirestoreError(
            error,
            OperationType.GET,
            `${SSPART_PARTNERS_COLLECTION}/${activePartnerDocId}`
          );
        } catch (wrapped) {
          setFirestoreError(wrapped as Error);
        }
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
    if (view !== 'admin' || !isCareAuthenticated) {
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
  }, [view, isCareAuthenticated]);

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

    const unsubPending = onSnapshot(
      pendingDispatchQuery,
      (snapshot) => {
        const mapped = snapshot.docs.map(mapDocToDispatch);
        mapped.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setAvailableDispatches(mapped);
      },
      (error) => {
        try {
          handleFirestoreError(
            error,
            OperationType.LIST,
            SSPART_COURIER_DISPATCH_COLLECTION
          );
        } catch (wrapped) {
          setFirestoreError(wrapped as Error);
        }
      }
    );

    const unsubMine = onSnapshot(
      myDispatchQuery,
      (snapshot) => {
        const mapped = snapshot.docs.map(mapDocToDispatch);
        mapped.sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
        setMyDispatches(mapped);
      },
      (error) => {
        try {
          handleFirestoreError(
            error,
            OperationType.LIST,
            SSPART_COURIER_DISPATCH_COLLECTION
          );
        } catch (wrapped) {
          setFirestoreError(wrapped as Error);
        }
      }
    );

    const unsubAcceptedBookings = onSnapshot(
      acceptedBookingsQuery,
      (snapshot) => {
        setPartnerAcceptedBookings(snapshot.docs.map(mapDocToBooking));
      },
      (error) => {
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

    return () => {
      unsubPending();
      unsubMine();
      unsubAcceptedBookings();
    };
  }, [view, partnerProfile, isPartnerLoggedIn]);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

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

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 4000);
  };

  const toggleLanguage = () => {
    setLang((prev) => (prev === 'te' ? 'en' : 'te'));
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
    }
  ) => {
    setPresetDistanceKm(
      typeof distanceKm === 'number' && distanceKm > 0 ? distanceKm : undefined
    );
    setPresetRoute(routeInfo ?? {});
    setSelectedService(service);
  };

  const handleConfirmBooking = async (
    payload: Omit<Booking, 'id' | 'status' | 'createdAt'>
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
    if (view !== 'admin' || !isCareAuthenticated) return;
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

  const handleAcceptCourierDispatch = async (dispatch: CourierDispatchOrder) => {
    if (!partnerProfile || partnerProfile.status !== 'approved') return;
    stopRiderDispatchRingtone();
    setClaimingDispatchId(dispatch.bookingId);
    const targetPath = `${SSPART_COURIER_DISPATCH_COLLECTION}/${dispatch.bookingId}`;
    try {
      await runTransaction(db, async (tx) => {
        const dispatchRef = doc(
          db,
          SSPART_COURIER_DISPATCH_COLLECTION,
          dispatch.bookingId
        );
        const bookingRef = doc(db, SSPART_BOOKINGS_COLLECTION, dispatch.bookingId);
        const [dispatchSnap, bookingSnap] = await Promise.all([
          tx.get(dispatchRef),
          tx.get(bookingRef),
        ]);

        if (
          !dispatchSnap.exists() ||
          !bookingSnap.exists() ||
          dispatchSnap.data().status !== 'pending' ||
          bookingSnap.data().status !== 'pending'
        ) {
          throw new Error('ORDER_ALREADY_CLAIMED');
        }

        const claimPayload = {
          status: 'accepted',
          acceptedByUid: partnerProfile.uid,
          acceptedByPartnerId: partnerProfile.partnerId,
          acceptedByName: partnerProfile.name,
          acceptedByPhone: partnerProfile.phone,
          acceptedByBikeNumber: partnerProfile.bikeNumber,
          updatedAt: serverTimestamp(),
        };
        tx.update(dispatchRef, claimPayload);
        tx.update(bookingRef, claimPayload);
      });
      showToast(t.partnerAcceptedToast);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (
        msg.includes('ORDER_ALREADY_CLAIMED') ||
        msg.includes('permission-denied') ||
        msg.includes('PERMISSION_DENIED') ||
        msg.includes('failed-precondition')
      ) {
        showToast(t.partnerOrderAlreadyClaimedToast);
        return;
      }
      try {
        handleFirestoreError(error, OperationType.UPDATE, targetPath);
      } catch (wrapped) {
        setFirestoreError(wrapped as Error);
      }
    } finally {
      setClaimingDispatchId(null);
    }
  };

  const handleCompleteCourierDispatch = async (dispatch: CourierDispatchOrder) => {
    if (!partnerProfile || partnerProfile.status !== 'approved') return;
    setClaimingDispatchId(dispatch.bookingId);
    const targetPath = `${SSPART_COURIER_DISPATCH_COLLECTION}/${dispatch.bookingId}`;
    try {
      const batch = writeBatch(db);
      const completePayload = {
        status: 'completed',
        updatedAt: serverTimestamp(),
      };
      batch.update(
        doc(db, SSPART_COURIER_DISPATCH_COLLECTION, dispatch.bookingId),
        completePayload
      );
      batch.update(
        doc(db, SSPART_BOOKINGS_COLLECTION, dispatch.bookingId),
        completePayload
      );
      await batch.commit();
      showToast(t.partnerCompletedToast);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.UPDATE, targetPath);
      } catch (wrapped) {
        setFirestoreError(wrapped as Error);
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
    showToast(t.profileSavedToast);
  };

  const handleAddAddress = (addr: Omit<SavedAddress, 'id'>) => {
    const newAddr: SavedAddress = {
      ...addr,
      id: `addr-${Date.now()}`,
    };
    setSavedAddresses((prev) => [...prev, newAddr]);
    showToast(t.addressSavedToast);
  };

  const handleRemoveAddress = (id: string) => {
    setSavedAddresses((prev) => prev.filter((a) => a.id !== id));
  };

  const handleLoginSuccess = (phone: string) => {
    setLoggedInPhone(phone);
    setProfile((prev) => ({ ...prev, phone }));
    setView('customer');
    showToast(t.welcomeAppToast);
  };

  const handleLogout = () => {
    setLoggedInPhone(null);
    showToast(t.loggedOutToast);
  };

  const navItems: { id: ViewType; label: string }[] = [
    { id: 'customer', label: t.navHome },
    { id: 'my-bookings', label: t.navBookings },
    { id: 'profile', label: t.navProfile },
    { id: 'partner', label: t.navPartner },
    { id: 'admin', label: t.navAdmin },
    { id: 'login', label: t.navLogin },
  ];

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      language={lang === 'te' ? 'te' : 'en'}
      region="IN"
      libraries={['marker', 'routes', 'places']}
    >
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
        {mapsQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        {/* Top Bar Contract: 3 zones */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-13 md:h-16 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => setView('customer')}
              className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-lg"
            >
              <SspartLogo className="w-9 h-9 md:w-10 md:h-10 shrink-0" />
              <span className="text-lg md:text-xl font-extrabold tracking-tight text-slate-900">
                <span className="text-[#1D6FB8]">SSPART</span>{' '}
                <span className="text-[#EA580C]">COURIER</span>
              </span>
            </button>

            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
            >
              {navItems.map((item) => {
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setView(item.id)}
                    className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                      active
                        ? 'text-indigo-700 border-indigo-700 font-semibold'
                        : 'border-transparent hover:text-slate-900'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={toggleLanguage}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <Languages className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t.langToggle}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12">
          {toastMessage && (
            <div
              role="status"
              aria-live="polite"
              className="mb-6 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-medium flex items-center gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{toastMessage}</span>
            </div>
          )}

          {view === 'customer' && (
            <CustomerHomeView
              lang={lang}
              onSelectService={handleOpenBooking}
              onNotify={showToast}
            />
          )}

          {view === 'my-bookings' && (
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

          {view === 'profile' && (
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
              isCareAuthenticated={isCareAuthenticated}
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

          {view === 'login' && (
            <LoginView
              lang={lang}
              initialPhone={loggedInPhone || profile.phone}
              loggedInPhone={loggedInPhone}
              onLoginSuccess={handleLoginSuccess}
              onLogout={handleLogout}
              onBackToHome={() => setView('customer')}
            />
          )}
        </main>

        {/* Desktop Footer */}
        <footer className="hidden md:block border-t border-slate-200 bg-white">
          <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between text-xs text-slate-500">
            <span>
              {t.brand} · {t.subtitle} · Hyderabad
            </span>
            <span>₹199 Home Service Visiting Charge · ₹30 (≤3 km) + ₹10/extra km Courier</span>
          </div>
        </footer>

        {/* Mobile Fixed Bottom Navigation */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-6 h-14"
        >
          <button
            type="button"
            onClick={() => setView('customer')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              view === 'customer' ? 'text-indigo-700' : 'text-slate-500'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="truncate max-w-full px-0.5">{t.navHome}</span>
          </button>

          <button
            type="button"
            onClick={() => setView('my-bookings')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              view === 'my-bookings' ? 'text-indigo-700' : 'text-slate-500'
            }`}
          >
            <ClipboardList className="w-5 h-5" />
            <span className="truncate max-w-full px-0.5">{t.navBookings}</span>
          </button>

          <button
            type="button"
            onClick={() => setView('profile')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              view === 'profile' ? 'text-indigo-700' : 'text-slate-500'
            }`}
          >
            <User className="w-5 h-5" />
            <span className="truncate max-w-full px-0.5">{t.navProfile}</span>
          </button>

          <button
            type="button"
            onClick={() => setView('partner')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              view === 'partner' ? 'text-indigo-700' : 'text-slate-500'
            }`}
          >
            <Bike className="w-5 h-5" />
            <span className="truncate max-w-full px-0.5">{t.navPartner}</span>
          </button>

          <button
            type="button"
            onClick={() => setView('admin')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              view === 'admin' ? 'text-indigo-700' : 'text-slate-500'
            }`}
          >
            <ShieldCheck className="w-5 h-5" />
            <span className="truncate max-w-full px-0.5">{t.navAdmin}</span>
          </button>

          <button
            type="button"
            onClick={() => setView('login')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              view === 'login' ? 'text-indigo-700' : 'text-slate-500'
            }`}
          >
            <LogIn className="w-5 h-5" />
            <span className="truncate max-w-full px-0.5">{t.navLogin}</span>
          </button>
        </nav>

        {/* Booking Modal */}
        <BookingModal
          service={selectedService}
          initialDistanceKm={presetDistanceKm}
          initialPickupLabel={presetRoute.pickupLabel}
          initialDropLabel={presetRoute.dropLabel}
          initialPickupCoord={presetRoute.pickupCoord}
          initialDropCoord={presetRoute.dropCoord}
          initialCourierMode={presetRoute.courierMode}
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
      </div>
    </APIProvider>
  );
}
