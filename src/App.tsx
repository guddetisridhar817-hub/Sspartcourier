import { useEffect, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import {
  CheckCircle2,
  ClipboardList,
  Home,
  Languages,
  LogIn,
  ShieldCheck,
  User,
} from 'lucide-react';
import {
  ADMIN_EMAIL,
  auth,
  buildValidatedFirestoreBooking,
  db,
  handleFirestoreError,
  OperationType,
  resolveGoogleRedirectSignIn,
  signInWithGoogle,
  SSPART_BOOKINGS_COLLECTION,
} from './firebase';
import {
  playBookingAlert,
  stopBookingAlert,
  unlockAlertAudioAndNotifications,
} from './utils/bookingAlert';
import {
  Booking,
  BookingStatus,
  CourierDeliveryMode,
  Language,
  SavedAddress,
  ServiceItem,
  UserProfile,
  ViewType,
} from './types';
import {
  CUSTOMER_CARE_PHONE,
  INITIAL_ADDRESSES,
  INITIAL_PROFILE,
  TRANSLATIONS,
} from './data/sspartData';
import { CustomerHomeView } from './components/CustomerHomeView';
import { MyBookingsView } from './components/MyBookingsView';
import { ProfileView } from './components/ProfileView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { BookingModal } from './components/BookingModal';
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
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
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
    courierMode?: CourierDeliveryMode;
  }>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState<boolean>(false);
  const [isRinging, setIsRinging] = useState<boolean>(false);
  const [activeAlertBooking, setActiveAlertBooking] = useState<Booking | null>(
    null
  );
  const [alertsReady, setAlertsReady] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission === 'granted';
    }
    return false;
  });

  const t = TRANSLATIONS[lang];
  const isCareAdminGoogle = Boolean(
    firebaseUser?.emailVerified && firebaseUser?.email === ADMIN_EMAIL
  );

  if (firestoreError) {
    throw firestoreError;
  }

  useEffect(() => {
    return () => {
      stopBookingAlert();
    };
  }, []);

  // Track Firebase Auth readiness & redirect fallback before attaching Firestore listeners
  useEffect(() => {
    void resolveGoogleRedirectSignIn()
      .then((user) => {
        if (user) {
          setFirebaseUser(user);
        }
      })
      .catch(() => {
        // Ignore redirect resolution errors when no redirect flow occurred
      });

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  // Ensure ringtone never plays outside the authenticated Customer Care panel
  useEffect(() => {
    if (view !== 'admin' || !isCareAuthenticated) {
      stopBookingAlert();
      setIsRinging(false);
      setActiveAlertBooking(null);
    }
  }, [view, isCareAuthenticated]);

  // Real-time Firestore onSnapshot listener on sspart_bookings
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setBookings([]);
      return;
    }

    const isCareLiveStream =
      view === 'admin' && isCareAuthenticated && isCareAdminGoogle;

    const bookingsQuery = isCareLiveStream
      ? query(
          collection(db, SSPART_BOOKINGS_COLLECTION),
          orderBy('createdAt', 'desc')
        )
      : query(
          collection(db, SSPART_BOOKINGS_COLLECTION),
          where('ownerUid', '==', firebaseUser.uid)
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
  }, [
    authReady,
    firebaseUser,
    view,
    isCareAuthenticated,
    isCareAdminGoogle,
    lang,
    t.incomingAlertTitle,
  ]);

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
      courierMode?: CourierDeliveryMode;
    }
  ) => {
    setPresetDistanceKm(
      typeof distanceKm === 'number' && distanceKm > 0 ? distanceKm : undefined
    );
    setPresetRoute(routeInfo ?? {});
    setSelectedService(service);
  };

  const handleGoogleSignIn = async (): Promise<FirebaseUser | null> => {
    try {
      const user = await signInWithGoogle();
      if (user) {
        setFirebaseUser(user);
      }
      return user;
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request'
      ) {
        return null;
      }
      showToast(
        error instanceof Error ? error.message : 'Unable to sign in with Google.'
      );
      return null;
    }
  };

  const handleConfirmBooking = async (
    payload: Omit<Booking, 'id' | 'status' | 'createdAt'>,
    authenticatedUser: FirebaseUser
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

      const docPayload = buildValidatedFirestoreBooking(
        {
          ...payload,
          orderNumber: nextOrderNumber,
          createdAtLabel: `Today, ${timeLabel}`,
        },
        authenticatedUser
      );

      await addDoc(collection(db, SSPART_BOOKINGS_COLLECTION), docPayload);
      setSelectedService(null);
      setView('my-bookings');
      showToast(t.bookingSuccessToast);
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
        await updateDoc(doc(db, SSPART_BOOKINGS_COLLECTION, targetDocId), {
          status,
          updatedAt: serverTimestamp(),
        });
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
              firebaseUser={firebaseUser}
              onSignInWithGoogle={() => void handleGoogleSignIn()}
              onCancelBooking={(id, docId) =>
                void handleUpdateStatus(id, 'cancelled', docId)
              }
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
              onSwitchToAdmin={() => setView('admin')}
              onOpenLogin={() => setView('login')}
              onLogout={handleLogout}
            />
          )}

          {view === 'admin' && (
            <AdminDashboardView
              lang={lang}
              bookings={bookings}
              isCareAuthenticated={isCareAuthenticated}
              firebaseUser={firebaseUser}
              isCareAdminGoogle={isCareAdminGoogle}
              isRinging={isRinging}
              activeAlertBooking={activeAlertBooking}
              alertsReady={alertsReady}
              onSignInWithGoogle={() => void handleGoogleSignIn()}
              onCareLogin={handleCareLogin}
              onCareLogout={handleCareLogout}
              onEnableAlerts={handleEnableAlerts}
              onTestAlert={handleTestAlert}
              onStopRingtone={handleStopRingtone}
              onUpdateStatus={(id, status, docId) =>
                void handleUpdateStatus(id, status, docId)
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
            <span>₹199 Home Service Visiting Charge · ₹9/km Courier (Min ₹30)</span>
          </div>
        </footer>

        {/* Mobile Fixed Bottom Navigation */}
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-5 h-14"
        >
          <button
            type="button"
            onClick={() => setView('customer')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              view === 'customer' ? 'text-indigo-700' : 'text-slate-500'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="truncate max-w-full px-1">{t.navHome}</span>
          </button>

          <button
            type="button"
            onClick={() => setView('my-bookings')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              view === 'my-bookings' ? 'text-indigo-700' : 'text-slate-500'
            }`}
          >
            <ClipboardList className="w-5 h-5" />
            <span className="truncate max-w-full px-1">{t.navBookings}</span>
          </button>

          <button
            type="button"
            onClick={() => setView('profile')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              view === 'profile' ? 'text-indigo-700' : 'text-slate-500'
            }`}
          >
            <User className="w-5 h-5" />
            <span className="truncate max-w-full px-1">{t.navProfile}</span>
          </button>

          <button
            type="button"
            onClick={() => setView('admin')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              view === 'admin' ? 'text-indigo-700' : 'text-slate-500'
            }`}
          >
            <ShieldCheck className="w-5 h-5" />
            <span className="truncate max-w-full px-1">{t.navAdmin}</span>
          </button>

          <button
            type="button"
            onClick={() => setView('login')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              view === 'login' ? 'text-indigo-700' : 'text-slate-500'
            }`}
          >
            <LogIn className="w-5 h-5" />
            <span className="truncate max-w-full px-1">{t.navLogin}</span>
          </button>
        </nav>

        {/* Booking Modal */}
        <BookingModal
          service={selectedService}
          initialDistanceKm={presetDistanceKm}
          initialPickupLabel={presetRoute.pickupLabel}
          initialDropLabel={presetRoute.dropLabel}
          initialCourierMode={presetRoute.courierMode}
          lang={lang}
          userProfile={profile}
          savedAddresses={savedAddresses}
          firebaseUser={firebaseUser}
          isSubmitting={isSubmittingBooking}
          onSignInWithGoogle={handleGoogleSignIn}
          onClose={() => setSelectedService(null)}
          onConfirm={handleConfirmBooking}
        />
      </div>
    </APIProvider>
  );
}
