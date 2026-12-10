import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LocateFixed,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  MessageCircle,
  Navigation,
  Package,
  Phone,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  User,
  UserPlus,
  Volume2,
  X,
} from 'lucide-react';
import {
  CUSTOMER_CARE_PHONE,
  HYDERABAD_LOCALITIES,
  PARTNER_TRANSLATIONS,
} from '../data/sspartData';
import type {
  Booking,
  CourierDispatchOrder,
  DeliveryPartner,
  Language,
} from '../types';
import {
  playPartnerTestRingtone,
  playRiderDispatchRingtone,
  stopRiderDispatchRingtone,
  triggerBrowserNotification,
} from '../utils/bookingAlert';
import { calculateDistanceKm, resolveHyderabadCoords } from '../utils/geo';
import { PartnerLiveHeroMap } from './PartnerLiveHeroMap';
import { PartnerOrderRouteMap } from './PartnerOrderRouteMap';

interface DeliveryPartnerViewProps {
  lang: Language;
  isPartnerLoggedIn: boolean;
  partnerProfile: DeliveryPartner | null;
  onLoginPartner: (
    identifier: string,
    password: string
  ) => Promise<{ ok: boolean; message?: string }>;
  onRegisterPartner: (input: {
    name: string;
    phone: string;
    area: string;
    bikeNumber: string;
    password: string;
  }) => Promise<{ ok: boolean; partnerId?: string; message?: string }>;
  onResetPartnerPassword: (
    identifier: string,
    newPassword: string
  ) => Promise<{ ok: boolean; message?: string }>;
  onPartnerLogout: () => void;
  onRefreshPartnerStatus: () => Promise<void>;
  courierDispatches: CourierDispatchOrder[];
  acceptedBookings: Booking[];
  riderCoords: { lat: number; lng: number } | null;
  pickedUpBookingIds: string[];
  onAcceptDispatch: (dispatch: CourierDispatchOrder) => Promise<boolean>;
  onMarkPickedUp: (dispatch: CourierDispatchOrder) => Promise<void> | void;
  onCompleteDispatch: (dispatch: CourierDispatchOrder) => Promise<void>;
  alertsReady: boolean;
  onEnableAlerts: () => void;
  wakeLockSupported: boolean;
  wakeLockActive: boolean;
  onToggleWakeLock: () => void;
  onSetManualLocation: (area: string) => Promise<void>;
  onRequestGps?: () => void;
  onShowToast: (message: string, variant?: 'success' | 'error') => void;
}

export function DeliveryPartnerView({
  lang,
  isPartnerLoggedIn,
  partnerProfile,
  onLoginPartner,
  onRegisterPartner,
  onResetPartnerPassword,
  onPartnerLogout,
  onRefreshPartnerStatus,
  courierDispatches,
  acceptedBookings,
  riderCoords,
  pickedUpBookingIds,
  onAcceptDispatch,
  onMarkPickedUp,
  onCompleteDispatch,
  alertsReady,
  onEnableAlerts,
  wakeLockSupported,
  wakeLockActive,
  onToggleWakeLock,
  onSetManualLocation,
  onRequestGps,
  onShowToast,
}: DeliveryPartnerViewProps) {
  const t = PARTNER_TRANSLATIONS[lang];

  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset'>(
    'login'
  );
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regArea, setRegArea] = useState(HYDERABAD_LOCALITIES[0]);
  const [regBike, setRegBike] = useState('');
  const [regPassword, setRegPassword] = useState('');

  const [resetIdentifier, setResetIdentifier] = useState('');
  const [resetNewPass, setResetNewPass] = useState('');
  const [resetConfirmPass, setResetConfirmPass] = useState('');

  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [myBookingsFilter, setMyBookingsFilter] = useState<
    'active' | 'completed'
  >('active');
  const [manualZone, setManualZone] = useState(
    partnerProfile?.area || HYDERABAD_LOCALITIES[0]
  );

  // Incoming dispatch ringtone alert modal tracking
  const [declinedIds, setDeclinedIds] = useState<string[]>([]);
  const [incomingOrder, setIncomingOrder] =
    useState<CourierDispatchOrder | null>(null);
  const knownPendingIdsRef = useRef<Set<string>>(new Set());

  const isApproved = Boolean(
    isPartnerLoggedIn && partnerProfile?.status === 'approved'
  );

  const availableOrders = useMemo(() => {
    const baseCoords =
      riderCoords ||
      (partnerProfile ? resolveHyderabadCoords(partnerProfile.area) : null);

    return courierDispatches
      .filter((d) => d.status === 'pending' || d.status === 'searching_rider')
      .map((d) => {
        const pickupC =
          typeof d.pickupLat === 'number' && typeof d.pickupLng === 'number'
            ? { lat: d.pickupLat, lng: d.pickupLng }
            : resolveHyderabadCoords(d.pickupLocality);
        const awayKm = baseCoords
          ? calculateDistanceKm(
              baseCoords.lat,
              baseCoords.lng,
              pickupC.lat,
              pickupC.lng
            )
          : null;
        return { dispatch: d, awayKm };
      })
      .sort((a, b) => (a.awayKm ?? 99) - (b.awayKm ?? 99));
  }, [courierDispatches, riderCoords, partnerProfile]);

  const myPartnerOrders = useMemo(() => {
    if (!partnerProfile) return [];
    return courierDispatches.filter(
      (d) =>
        (d.status === 'accepted' ||
          d.status === 'picked_up' ||
          d.status === 'delivered' ||
          d.status === 'completed') &&
        (d.acceptedByUid === partnerProfile.uid ||
          d.acceptedByPartnerId === partnerProfile.partnerId)
    );
  }, [courierDispatches, partnerProfile]);

  const activePartnerOrders = useMemo(
    () =>
      myPartnerOrders.filter(
        (d) => d.status === 'accepted' || d.status === 'picked_up'
      ),
    [myPartnerOrders]
  );

  const completedPartnerOrders = useMemo(
    () =>
      myPartnerOrders.filter(
        (d) => d.status === 'delivered' || d.status === 'completed'
      ),
    [myPartnerOrders]
  );

  const visiblePartnerOrders =
    myBookingsFilter === 'active'
      ? activePartnerOrders
      : completedPartnerOrders;

  // Trigger loud ringtone alert modal when a new pending courier dispatch appears
  useEffect(() => {
    if (!isApproved) {
      stopRiderDispatchRingtone();
      setIncomingOrder(null);
      return;
    }

    const pendingIds = availableOrders.map((x) => x.dispatch.bookingId);
    const firstNew = availableOrders.find(
      ({ dispatch }) =>
        !knownPendingIdsRef.current.has(dispatch.bookingId) &&
        !declinedIds.includes(dispatch.bookingId)
    );

    knownPendingIdsRef.current = new Set(pendingIds);

    if (firstNew) {
      setIncomingOrder(firstNew.dispatch);
      if (alertsReady) {
        playRiderDispatchRingtone(firstNew.dispatch.bookingId);
        triggerBrowserNotification(
          t.partnerIncomingModalTitle,
          `#ORD-${firstNew.dispatch.orderNumber} · ${firstNew.dispatch.pickupLocality} → ${firstNew.dispatch.dropLocality} (₹${firstNew.dispatch.estimatedAmount})`
        );
      }
    } else if (
      incomingOrder &&
      !pendingIds.includes(incomingOrder.bookingId)
    ) {
      stopRiderDispatchRingtone();
      setIncomingOrder(null);
    }
  }, [
    isApproved,
    alertsReady,
    availableOrders,
    declinedIds,
    incomingOrder,
    t.partnerIncomingModalTitle,
  ]);

  useEffect(() => {
    return () => {
      stopRiderDispatchRingtone();
    };
  }, []);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!identifier.trim() || !loginPassword) {
      setAuthError(t.partnerInvalidCredentialsError);
      return;
    }
    setAuthBusy(true);
    const res = await onLoginPartner(identifier, loginPassword);
    setAuthBusy(false);
    if (!res.ok) {
      setAuthError(res.message || t.partnerInvalidCredentialsError);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const digits = regPhone.replace(/\D/g, '').slice(-10);
    if (
      !regName.trim() ||
      digits.length !== 10 ||
      !regArea.trim() ||
      regBike.trim().length < 2
    ) {
      setAuthError(t.validationError);
      return;
    }
    if (regPassword.length < 6) {
      setAuthError(t.partnerPasswordMinError);
      return;
    }
    setAuthBusy(true);
    const res = await onRegisterPartner({
      name: regName.trim(),
      phone: digits,
      area: regArea.trim(),
      bikeNumber: regBike.trim(),
      password: regPassword,
    });
    setAuthBusy(false);
    if (!res.ok) {
      setAuthError(res.message || t.validationError);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!resetIdentifier.trim()) {
      setAuthError(t.partnerAccountNotFoundError);
      return;
    }
    if (resetNewPass.length < 6) {
      setAuthError(t.partnerPasswordMinError);
      return;
    }
    if (resetNewPass !== resetConfirmPass) {
      setAuthError(t.partnerPasswordMismatchError);
      return;
    }
    setAuthBusy(true);
    const res = await onResetPartnerPassword(resetIdentifier, resetNewPass);
    setAuthBusy(false);
    if (!res.ok) {
      setAuthError(res.message || t.partnerNetworkConnectionError);
    } else {
      setIdentifier(resetIdentifier);
      setLoginPassword('');
      setResetNewPass('');
      setResetConfirmPass('');
      setAuthMode('login');
    }
  };

  const handleAccept = async (dispatch: CourierDispatchOrder) => {
    stopRiderDispatchRingtone();
    setIncomingOrder(null);
    setAcceptingId(dispatch.bookingId);
    await onAcceptDispatch(dispatch);
    setAcceptingId(null);
  };

  const handleDeclineIncoming = () => {
    stopRiderDispatchRingtone();
    if (incomingOrder) {
      setDeclinedIds((prev) => [...prev, incomingOrder.bookingId]);
    }
    setIncomingOrder(null);
  };

  const spotlightOrder = useMemo(() => {
    return (
      incomingOrder ??
      activePartnerOrders[0] ??
      availableOrders[0]?.dispatch ??
      null
    );
  }, [incomingOrder, activePartnerOrders, availableOrders]);

  const spotlightCustomerAddress = useMemo(() => {
    if (!spotlightOrder) return undefined;
    return (
      acceptedBookings.find((b) => b.docId === spotlightOrder.bookingId)
        ?.address ||
      spotlightOrder.dropAddress ||
      spotlightOrder.pickupAddress
    );
  }, [spotlightOrder, acceptedBookings]);

  // NOT LOGGED IN: Render Modern 2026 Delivery Partner Hero (Title + Live Map + Red Navigation Button) & Login Portal
  if (!isPartnerLoggedIn || !partnerProfile) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* Left: Midnight-Slate Hero Card — Clean Heading + Interactive Live Map + Red Google Maps Navigation Button */}
          <div className="lg:col-span-6 relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-[#0f172a] to-[#172554] text-white p-6 sm:p-8 border border-slate-800/90 ring-1 ring-inset ring-white/10 shadow-[0_24px_60px_-18px_rgba(15,23,42,0.45)] flex flex-col justify-between gap-5">
            {/* Subtle ambient glow accents */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-[#EA580C]/20 blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-24 -left-20 w-64 h-64 rounded-full bg-[#1D6FB8]/25 blur-3xl"
            />

            <div className="relative z-10 space-y-4">
              {/* Header Text Only */}
              <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-extrabold tracking-tight text-white leading-[1.16] text-balance">
                {t.partnerHomeHeroTitle}
              </h1>

              {/* Interactive Live Map + Prominent Red Google Maps Navigation Button */}
              <PartnerLiveHeroMap
                lang={lang}
                riderCoords={riderCoords}
                activeOrder={spotlightOrder}
                activeCustomerAddress={spotlightCustomerAddress}
                isPickedUp={
                  spotlightOrder
                    ? spotlightOrder.status === 'picked_up' ||
                      pickedUpBookingIds.includes(spotlightOrder.bookingId)
                    : false
                }
                onRequestGps={onRequestGps}
                heightClassName="h-72 sm:h-80"
              />
            </div>

            {/* Customer Care Row with High-Visibility Call Action Pill */}
            <div className="relative z-10 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-slate-300">
                  {t.careCallLabel}
                </div>
                <div className="text-[11px] text-slate-400">
                  {t.appSubtitle}
                </div>
              </div>

              <a
                href={`tel:${CUSTOMER_CARE_PHONE}`}
                className="min-h-[44px] px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 active:scale-[0.97] text-slate-950 font-extrabold font-mono text-sm inline-flex items-center gap-2 shadow-[0_10px_24px_-6px_rgba(16,185,129,0.55)] transition-all duration-150 whitespace-nowrap shrink-0"
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span className="tabular-nums">{CUSTOMER_CARE_PHONE}</span>
              </a>
            </div>
          </div>

          {/* Right: Modern Elevated Rider Login / New Registration / Password Reset Card */}
          <div className="lg:col-span-6 bg-white border border-slate-200/90 rounded-3xl p-5 sm:p-8 shadow-[0_20px_50px_-18px_rgba(15,23,42,0.12)] flex flex-col justify-between space-y-6">
            <div className="space-y-5">
              {authMode !== 'reset' && (
                <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-slate-100/90 border border-slate-200/80 rounded-full">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setAuthError(null);
                    }}
                    className={`min-h-[44px] px-3 rounded-full text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all duration-200 whitespace-nowrap cursor-pointer ${
                      authMode === 'login'
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <LogIn className="w-4 h-4 shrink-0" />
                    <span className="truncate">{t.partnerLoginTab}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('register');
                      setAuthError(null);
                    }}
                    className={`min-h-[44px] px-3 rounded-full text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition-all duration-200 whitespace-nowrap cursor-pointer ${
                      authMode === 'register'
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <UserPlus className="w-4 h-4 shrink-0" />
                    <span className="truncate">{t.partnerRegisterTab}</span>
                  </button>
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="rounded-2xl bg-rose-50 border border-rose-200 p-3.5 text-xs sm:text-sm font-medium text-rose-900 flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{authError}</span>
                </div>
              )}

              {authMode === 'login' && (
                <form onSubmit={handleLoginSubmit} className="space-y-5">
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {t.partnerLoginSubNote}
                  </p>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="partner-login-id"
                      className="block text-xs font-bold text-slate-700"
                    >
                      {t.partnerIdOrPhoneLabel}
                    </label>
                    <div className="relative group">
                      <Smartphone className="w-4 h-4 text-slate-400 group-focus-within:text-[#1D6FB8] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="partner-login-id"
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder={t.partnerIdOrPhonePlaceholder}
                        className="w-full min-h-[50px] rounded-2xl border border-slate-200 bg-slate-50/70 hover:border-slate-300 focus:bg-white pl-10 pr-4 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all duration-150 focus:outline-none focus:border-[#1D6FB8] focus:ring-4 focus:ring-[#1D6FB8]/12"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="partner-login-pass"
                      className="block text-xs font-bold text-slate-700"
                    >
                      {t.partnerPasswordLabel}
                    </label>
                    <div className="relative group">
                      <Lock className="w-4 h-4 text-slate-400 group-focus-within:text-[#1D6FB8] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="partner-login-pass"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder={t.partnerPasswordPlaceholder}
                        className="w-full min-h-[50px] rounded-2xl border border-slate-200 bg-slate-50/70 hover:border-slate-300 focus:bg-white pl-10 pr-12 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all duration-150 focus:outline-none focus:border-[#1D6FB8] focus:ring-4 focus:ring-[#1D6FB8]/12"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label="Toggle password visibility"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-slate-900 via-[#0f172a] to-[#1D6FB8] hover:to-[#1557b0] disabled:opacity-60 text-white font-bold text-sm sm:text-base shadow-[0_14px_30px_-8px_rgba(29,111,184,0.45)] hover:shadow-[0_18px_36px_-8px_rgba(29,111,184,0.55)] active:scale-[0.985] transition-all duration-150 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>{t.partnerLoginBtn}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>

                  <div className="pt-2 border-t border-slate-100 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setResetIdentifier(identifier);
                        setAuthError(null);
                        setAuthMode('reset');
                      }}
                      className="min-h-[44px] px-3 inline-flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold text-[#1D6FB8] hover:text-[#1557b0] hover:underline cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.partnerForgotPasswordLink}</span>
                    </button>
                  </div>
                </form>
              )}

              {authMode === 'register' && (
                <form onSubmit={handleRegisterSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="partner-reg-name"
                        className="block text-xs font-bold text-slate-700"
                      >
                        {t.partnerNameLabel}
                      </label>
                      <input
                        id="partner-reg-name"
                        type="text"
                        required
                        value={regName}
                        onChange={(e) => setRegName(e.target.value)}
                        placeholder={t.partnerNamePlaceholder}
                        className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50/70 hover:border-slate-300 focus:bg-white px-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all duration-150 focus:outline-none focus:border-[#1D6FB8] focus:ring-4 focus:ring-[#1D6FB8]/12"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="partner-reg-phone"
                        className="block text-xs font-bold text-slate-700"
                      >
                        {t.partnerPhoneLabel}
                      </label>
                      <input
                        id="partner-reg-phone"
                        type="tel"
                        inputMode="numeric"
                        required
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder={t.partnerPhonePlaceholder}
                        className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50/70 hover:border-slate-300 focus:bg-white px-3.5 text-sm font-mono font-medium text-slate-900 placeholder:text-slate-400 transition-all duration-150 focus:outline-none focus:border-[#1D6FB8] focus:ring-4 focus:ring-[#1D6FB8]/12"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="partner-reg-area"
                        className="block text-xs font-bold text-slate-700"
                      >
                        {t.partnerAreaLabel}
                      </label>
                      <select
                        id="partner-reg-area"
                        value={regArea}
                        onChange={(e) => setRegArea(e.target.value)}
                        className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50/70 hover:border-slate-300 focus:bg-white px-3.5 text-sm font-medium text-slate-900 transition-all duration-150 focus:outline-none focus:border-[#1D6FB8] focus:ring-4 focus:ring-[#1D6FB8]/12"
                      >
                        {HYDERABAD_LOCALITIES.map((loc) => (
                          <option key={loc} value={loc}>
                            {loc}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="partner-reg-bike"
                          className="block text-xs font-bold text-slate-700"
                        >
                          {t.partnerBikeLabel}
                        </label>
                        <button
                          type="button"
                          onClick={() => setRegBike('CYCLE')}
                          className="text-[11px] font-bold text-[#EA580C] hover:underline cursor-pointer whitespace-nowrap"
                        >
                          {lang === 'te' ? 'సైకిల్ (Cycle)' : 'Use Cycle'}
                        </button>
                      </div>
                      <input
                        id="partner-reg-bike"
                        type="text"
                        required
                        value={regBike}
                        onChange={(e) => setRegBike(e.target.value)}
                        placeholder={t.partnerBikePlaceholder}
                        className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50/70 hover:border-slate-300 focus:bg-white px-3.5 text-sm font-medium uppercase text-slate-900 placeholder:text-slate-400 transition-all duration-150 focus:outline-none focus:border-[#1D6FB8] focus:ring-4 focus:ring-[#1D6FB8]/12"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="partner-reg-pass"
                      className="block text-xs font-bold text-slate-700"
                    >
                      {t.partnerPasswordLabel}
                    </label>
                    <div className="relative group">
                      <Lock className="w-4 h-4 text-slate-400 group-focus-within:text-[#1D6FB8] transition-colors absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="partner-reg-pass"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder={t.partnerPasswordPlaceholder}
                        className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50/70 hover:border-slate-300 focus:bg-white pl-10 pr-12 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all duration-150 focus:outline-none focus:border-[#1D6FB8] focus:ring-4 focus:ring-[#1D6FB8]/12"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label="Toggle password visibility"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-[#EA580C] to-[#c2410c] hover:from-[#dc4c07] hover:to-[#9a3412] disabled:opacity-60 text-white font-bold text-sm sm:text-base shadow-[0_14px_30px_-8px_rgba(234,88,12,0.45)] active:scale-[0.985] transition-all duration-150 inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>{t.partnerRegisterBtn}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                </form>
              )}

              {authMode === 'reset' && (
                <form onSubmit={handleResetSubmit} className="space-y-4">
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900">
                      {t.partnerResetTitle}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      {t.partnerResetSubNote}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="reset-id"
                      className="block text-xs font-bold text-slate-700"
                    >
                      {t.partnerIdOrPhoneLabel}
                    </label>
                    <input
                      id="reset-id"
                      type="text"
                      required
                      value={resetIdentifier}
                      onChange={(e) => setResetIdentifier(e.target.value)}
                      placeholder={t.partnerIdOrPhonePlaceholder}
                      className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50/70 hover:border-slate-300 focus:bg-white px-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all duration-150 focus:outline-none focus:border-[#1D6FB8] focus:ring-4 focus:ring-[#1D6FB8]/12"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="reset-new-pass"
                      className="block text-xs font-bold text-slate-700"
                    >
                      {t.partnerNewPasswordLabel}
                    </label>
                    <input
                      id="reset-new-pass"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={resetNewPass}
                      onChange={(e) => setResetNewPass(e.target.value)}
                      placeholder={t.partnerPasswordPlaceholder}
                      className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50/70 hover:border-slate-300 focus:bg-white px-3.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all duration-150 focus:outline-none focus:border-[#1D6FB8] focus:ring-4 focus:ring-[#1D6FB8]/12"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="reset-confirm-pass"
                      className="block text-xs font-bold text-slate-700"
                    >
                      {t.partnerConfirmPasswordLabel}
                    </label>
                    <div className="relative">
                      <input
                        id="reset-confirm-pass"
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={resetConfirmPass}
                        onChange={(e) => setResetConfirmPass(e.target.value)}
                        placeholder={t.partnerConfirmPasswordPlaceholder}
                        className="w-full min-h-[48px] rounded-2xl border border-slate-200 bg-slate-50/70 hover:border-slate-300 focus:bg-white pl-3.5 pr-12 text-sm font-medium text-slate-900 placeholder:text-slate-400 transition-all duration-150 focus:outline-none focus:border-[#1D6FB8] focus:ring-4 focus:ring-[#1D6FB8]/12"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label="Toggle password visibility"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-slate-900 via-[#0f172a] to-[#1D6FB8] hover:to-[#1557b0] disabled:opacity-60 text-white font-bold text-sm shadow-[0_14px_30px_-8px_rgba(29,111,184,0.45)] active:scale-[0.985] transition-all duration-150 cursor-pointer"
                  >
                    {authBusy
                      ? t.partnerResetSubmittingBtn
                      : t.partnerResetSubmitBtn}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setAuthError(null);
                    }}
                    className="w-full min-h-[44px] text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    {t.partnerBackToLoginBtn}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // LOGGED IN BUT NOT YET APPROVED (Pending or Rejected)
  if (!isApproved) {
    const whatsappMsg = encodeURIComponent(
      `New Delivery Partner ID Request\nName: ${partnerProfile.name}\nPartner ID: ${partnerProfile.partnerId}\nPhone: ${partnerProfile.phone}\nArea: ${partnerProfile.area}\nVehicle: ${partnerProfile.bikeNumber}`
    );

    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-mono font-bold text-slate-500">
                  {partnerProfile.partnerId} · {partnerProfile.bikeNumber}
                </div>
                <h2 className="text-lg font-extrabold text-slate-900 mt-0.5">
                  {partnerProfile.status === 'rejected'
                    ? t.partnerRejectedTitle
                    : t.partnerPendingApprovalTitle}
                </h2>
              </div>
            </div>

            <button
              type="button"
              onClick={onPartnerLogout}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t.partnerDutyOffLogoutBtn}</span>
            </button>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">
            {partnerProfile.status === 'rejected'
              ? t.partnerRejectedDesc
              : t.partnerPendingApprovalDesc}
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={() => void onRefreshPartnerStatus()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t.partnerRefreshStatusBtn}</span>
            </button>

            <a
              href={`https://wa.me/91${CUSTOMER_CARE_PHONE}?text=${whatsappMsg}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-2"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t.partnerSendNewIdWhatsappBtn}</span>
            </a>
          </div>
        </div>
      </div>
    );
  }

  // APPROVED PARTNER MAIN PAGE (All options combined on ONE single scrollable page)
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-6">
      {/* 1. Partner Status & Quick Controls Card + 2. Manual Zone Selector */}
      <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 font-semibold">
              <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                <ShieldCheck className="w-4 h-4" />
                <span>{t.partnerApprovedBadge}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-900">
                {partnerProfile.partnerId}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{partnerProfile.bikeNumber}</span>
            </div>
            <h1 className="text-xl font-extrabold text-slate-900">
              {t.partnerWelcomePrefix} {partnerProfile.name}
            </h1>
            <p className="text-xs text-slate-600">
              {riderCoords ? t.partnerGpsLiveBadge : t.partnerGpsSearchingBadge}
            </p>
          </div>

          <button
            type="button"
            onClick={onPartnerLogout}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.partnerDutyOffLogoutBtn}</span>
          </button>
        </div>

        {/* Quick Action Buttons: Alerts Enabled · Test Ringtone · Keep Screen Awake */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={onEnableAlerts}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              alertsReady
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-orange-50 border-orange-200 text-orange-800'
            }`}
          >
            <BellRing className="w-3.5 h-3.5" />
            <span>
              {alertsReady ? t.alertsEnabledLabel : t.enableAlertsBtn}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onEnableAlerts();
              playPartnerTestRingtone();
              onShowToast(t.testAlertToast);
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5 text-[#1D6FB8]" />
            <span>{t.testAlertBtn}</span>
          </button>

          <button
            type="button"
            onClick={onToggleWakeLock}
            disabled={!wakeLockSupported}
            className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              wakeLockActive
                ? 'bg-slate-900 border-slate-900 text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>
              {!wakeLockSupported
                ? t.wakeLockUnsupportedLabel
                : wakeLockActive
                ? t.wakeLockActiveLabel
                : t.wakeLockKeepAwakeBtn}
            </span>
          </button>
        </div>

        {/* Manual Hyderabad Zone Selector */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-700">
            {t.partnerGpsManualFallbackTitle}
          </span>
          <div className="flex items-center gap-2">
            <select
              value={manualZone}
              onChange={(e) => setManualZone(e.target.value)}
              className="min-h-[38px] rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900"
            >
              {HYDERABAD_LOCALITIES.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void onSetManualLocation(manualZone)}
              className="min-h-[38px] px-3 rounded-lg bg-[#1D6FB8] hover:bg-[#1557b0] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              <span>{t.partnerGpsManualSelectLabel}</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3. Live Hyderabad Map Card & Red Google Maps Navigation Button */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-[#0f172a] to-[#172554] text-white p-5 sm:p-7 border border-slate-800/90 ring-1 ring-inset ring-white/10 shadow-[0_24px_60px_-18px_rgba(15,23,42,0.45)] space-y-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-[#EA580C]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-20 w-64 h-64 rounded-full bg-[#1D6FB8]/25 blur-3xl"
        />

        <div className="relative z-10 space-y-4">
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-[1.16]">
            {t.partnerHomeHeroTitle}
          </h2>

          <PartnerLiveHeroMap
            lang={lang}
            riderCoords={riderCoords}
            activeOrder={spotlightOrder}
            activeCustomerAddress={spotlightCustomerAddress}
            isPickedUp={
              spotlightOrder
                ? spotlightOrder.status === 'picked_up' ||
                  pickedUpBookingIds.includes(spotlightOrder.bookingId)
                : false
            }
            onRequestGps={onRequestGps}
            heightClassName="h-64 sm:h-80"
          />
        </div>
      </div>

      {/* 4A. Three Order Summary Counters */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3.5 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-500">
            {t.partnerAvailableStatLabel}
          </div>
          <div className="text-xl font-extrabold font-mono text-slate-900 tabular-nums mt-0.5">
            {availableOrders.length}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3.5 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-500">
            {t.partnerActiveStatLabel}
          </div>
          <div className="text-xl font-extrabold font-mono text-[#1D6FB8] tabular-nums mt-0.5">
            {activePartnerOrders.length}
          </div>
        </div>
        <div className="rounded-2xl bg-white border border-slate-200 px-4 py-3.5 shadow-sm">
          <div className="text-[11px] font-semibold text-slate-500">
            {t.partnerCompletedStatLabel}
          </div>
          <div className="text-xl font-extrabold font-mono text-emerald-700 tabular-nums mt-0.5">
            {completedPartnerOrders.length}
          </div>
        </div>
      </div>

      {/* 4B. Available Orders Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-slate-900">
            {t.partnerAvailableOrdersTitle}
          </h2>
          <span className="text-xs font-mono font-bold text-slate-500 tabular-nums">
            {availableOrders.length}
          </span>
        </div>

        {availableOrders.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-600 shadow-sm">
            {t.partnerNoAvailableOrders}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {availableOrders.map(({ dispatch, awayKm }) => (
              <div
                key={dispatch.bookingId}
                className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="text-xs font-mono font-bold text-slate-600">
                    #ORD-{dispatch.orderNumber} · {dispatch.courierMode}
                  </div>
                  <div className="text-xl font-extrabold font-mono text-emerald-700 tabular-nums">
                    ₹{dispatch.estimatedAmount}
                  </div>
                </div>

                <div className="space-y-2.5 text-sm">
                  {dispatch.customerName && (
                    <div className="flex items-start gap-2">
                      <User className="w-4 h-4 text-[#1D6FB8] shrink-0 mt-0.5" />
                      <div>
                        <div className="text-[11px] font-bold text-slate-500">
                          {t.partnerCustomerLabel}
                        </div>
                        <div className="font-bold text-slate-900">
                          {dispatch.customerName}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-[11px] font-bold text-slate-500">
                        {t.partnerPickupLabel}
                      </div>
                      <div className="font-bold text-slate-900">
                        {dispatch.pickupAddress || dispatch.pickupLocality}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <Navigation className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" />
                    <div>
                      <div className="text-[11px] font-bold text-slate-500">
                        {t.partnerDropLabel}
                      </div>
                      <div className="font-bold text-slate-900">
                        {dispatch.dropAddress || dispatch.dropLocality}
                      </div>
                    </div>
                  </div>

                  {dispatch.itemSummary && (
                    <div className="flex items-start gap-2 text-xs text-slate-600">
                      <Package className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <span>{dispatch.itemSummary}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-600 pt-1">
                  <span>{dispatch.distanceKm} km</span>
                  {awayKm !== null && (
                    <span>
                      {awayKm} {t.partnerKmAwayLabel}
                    </span>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  {dispatch.customerPhone && (
                    <a
                      href={`tel:${dispatch.customerPhone}`}
                      className="min-h-[46px] px-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-900 font-bold text-xs inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Phone className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                      <span>
                        {t.partnerCallCustomerBtn}: {dispatch.customerPhone}
                      </span>
                    </a>
                  )}

                  <button
                    type="button"
                    disabled={acceptingId === dispatch.bookingId}
                    onClick={() => void handleAccept(dispatch)}
                    className="flex-1 min-h-[46px] px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold text-sm cursor-pointer"
                  >
                    {acceptingId === dispatch.bookingId
                      ? t.partnerAcceptingLabel
                      : t.partnerAcceptBtn}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4C. My Bookings Section Directly on the Same Page */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              {t.partnerMyBookingsTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              {t.partnerMyBookingsSub}
            </p>
          </div>

          <div className="inline-grid grid-cols-2 rounded-xl border border-slate-200 bg-white p-1 gap-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setMyBookingsFilter('active')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-bold tabular-nums cursor-pointer ${
                myBookingsFilter === 'active'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.partnerActiveTabLabel} ({activePartnerOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setMyBookingsFilter('completed')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-bold tabular-nums cursor-pointer ${
                myBookingsFilter === 'completed'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.partnerCompletedTabLabel} ({completedPartnerOrders.length})
            </button>
          </div>
        </div>

        {visiblePartnerOrders.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-600 shadow-sm">
            {myBookingsFilter === 'active'
              ? t.partnerNoAcceptedOrders
              : t.partnerNoCompletedOrders}
          </div>
        ) : (
          <div className="space-y-5">
            {visiblePartnerOrders.map((dispatch) => {
              const fullBooking = acceptedBookings.find(
                (b) => b.docId === dispatch.bookingId
              );
              const customerName =
                fullBooking?.customer || dispatch.customerName || '';
              const customerPhone =
                fullBooking?.phone || dispatch.customerPhone || '';
              const customerAddress =
                fullBooking?.address ||
                [dispatch.pickupAddress || dispatch.pickupLocality, dispatch.dropAddress || dispatch.dropLocality]
                  .filter(Boolean)
                  .join(' → ');
              const pickupOtp = fullBooking?.pickupOtp || dispatch.pickupOtp;
              const isPickedUp =
                dispatch.status === 'picked_up' ||
                pickedUpBookingIds.includes(dispatch.bookingId);
              const isCompleted =
                dispatch.status === 'delivered' ||
                dispatch.status === 'completed';

              return (
                <div
                  key={dispatch.bookingId}
                  className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                    <div>
                      <div className="text-xs font-mono text-slate-500">
                        #ORD-{dispatch.orderNumber} · {dispatch.createdAtLabel}
                      </div>
                      <h3 className="text-base font-extrabold text-slate-900 mt-0.5">
                        {dispatch.pickupLocality} → {dispatch.dropLocality}
                      </h3>
                    </div>

                    <div className="text-right">
                      <div className="text-lg font-extrabold font-mono text-emerald-700 tabular-nums">
                        ₹{dispatch.estimatedAmount}
                      </div>
                      <div className="text-xs font-bold text-slate-700">
                        {isCompleted
                          ? t.partnerCompletedBadge
                          : isPickedUp
                          ? t.partnerPickedUpBadge
                          : t.partnerAcceptedBadge}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <div className="lg:col-span-6 space-y-3">
                      <PartnerOrderRouteMap
                        lang={lang}
                        pickupLocality={dispatch.pickupLocality}
                        dropLocality={dispatch.dropLocality}
                        pickupLat={dispatch.pickupLat}
                        pickupLng={dispatch.pickupLng}
                        dropLat={dispatch.dropLat}
                        dropLng={dispatch.dropLng}
                        riderCoords={riderCoords}
                      />
                    </div>

                    <div className="lg:col-span-6 space-y-4">
                      <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
                        <div className="text-xs font-bold text-slate-500">
                          {t.partnerCustomerDetailsHeading}
                        </div>
                        {customerName || customerPhone || customerAddress ? (
                          <>
                            {customerName && (
                              <div className="text-sm font-bold text-slate-900">
                                {customerName}
                              </div>
                            )}
                            {customerAddress && (
                              <div className="text-xs text-slate-600">
                                <span className="font-semibold">
                                  {t.partnerFullAddressLabel}:
                                </span>{' '}
                                {customerAddress}
                              </div>
                            )}
                            {pickupOtp && !isCompleted && (
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1D6FB8] pt-1">
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>{t.partnerPickupOtpAskLabel}</span>
                              </div>
                            )}
                            {customerPhone && (
                              <div className="pt-2">
                                <a
                                  href={`tel:${customerPhone}`}
                                  className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5"
                                >
                                  <Phone className="w-3.5 h-3.5" />
                                  <span>
                                    {t.partnerCallCustomerBtn}: {customerPhone}
                                  </span>
                                </a>
                              </div>
                            )}
                          </>
                        ) : (
                          <p className="text-xs text-slate-500">
                            {t.partnerLoadingCustomerDetails}
                          </p>
                        )}
                      </div>

                      {!isCompleted && (
                        <div className="flex flex-wrap gap-2.5">
                          {!isPickedUp && (
                            <button
                              type="button"
                              onClick={() => void onMarkPickedUp(dispatch)}
                              className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-[#1D6FB8] hover:bg-[#1557b0] text-white text-xs font-bold cursor-pointer"
                            >
                              {t.partnerMarkPickedUpBtn}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => void onCompleteDispatch(dispatch)}
                            className="flex-1 min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>{t.partnerMarkDeliveredBtn}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Live Incoming Dispatch Ringtone Alert Modal */}
      {incomingOrder && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/75 backdrop-blur-sm p-4"
        >
          <div className="w-full max-w-md bg-white border-2 border-[#EA580C] rounded-3xl shadow-2xl overflow-hidden">
            <div className="bg-slate-900 text-white p-5 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#EA580C] flex items-center justify-center shrink-0">
                  <BellRing className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold">
                    {t.partnerIncomingModalTitle}
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {t.partnerIncomingModalSub}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleDeclineIncoming}
                aria-label="Close"
                className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between text-xs font-mono text-slate-600">
                <span>#ORD-{incomingOrder.orderNumber}</span>
                <span>{incomingOrder.courierMode}</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center">
                  <div className="text-[11px] font-semibold text-slate-500">
                    {t.partnerDistanceLabel}
                  </div>
                  <div className="text-xl font-extrabold font-mono text-slate-900 tabular-nums mt-0.5">
                    {incomingOrder.distanceKm} km
                  </div>
                </div>
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-center">
                  <div className="text-[11px] font-semibold text-emerald-700">
                    {t.partnerEarningsLabel}
                  </div>
                  <div className="text-xl font-extrabold font-mono text-emerald-800 tabular-nums mt-0.5">
                    ₹{incomingOrder.estimatedAmount}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-3.5 space-y-2 text-sm">
                {(incomingOrder.customerName || incomingOrder.customerPhone) && (
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <div>
                      <span className="text-[11px] font-bold text-slate-500 block">
                        {t.partnerCustomerLabel}
                      </span>
                      <span className="font-bold text-slate-900">
                        {incomingOrder.customerName || incomingOrder.customerPhone}
                      </span>
                    </div>
                    {incomingOrder.customerPhone && (
                      <a
                        href={`tel:${incomingOrder.customerPhone}`}
                        className="min-h-[34px] px-3 rounded-lg bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
                      >
                        <Phone className="w-3 h-3" />
                        <span>{incomingOrder.customerPhone}</span>
                      </a>
                    )}
                  </div>
                )}
                <div>
                  <span className="text-[11px] font-bold text-slate-500 block">
                    {t.partnerPickupLabel}
                  </span>
                  <span className="font-bold text-slate-900">
                    {incomingOrder.pickupAddress || incomingOrder.pickupLocality}
                  </span>
                </div>
                <div className="border-t border-slate-100 pt-2">
                  <span className="text-[11px] font-bold text-slate-500 block">
                    {t.partnerDropLabel}
                  </span>
                  <span className="font-bold text-slate-900">
                    {incomingOrder.dropAddress || incomingOrder.dropLocality}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleDeclineIncoming}
                  className="min-h-[48px] rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 font-bold text-xs cursor-pointer"
                >
                  {t.partnerDeclineActionBtn}
                </button>
                <button
                  type="button"
                  onClick={() => void handleAccept(incomingOrder)}
                  className="min-h-[48px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs cursor-pointer"
                >
                  {t.partnerAcceptActionBtn}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
