import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BellRing,
  Bike,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  EyeOff,
  KeyRound,
  LocateFixed,
  LogOut,
  MapPin,
  MessageCircle,
  Navigation,
  Package,
  Phone,
  ShieldCheck,
  User,
  XCircle,
} from 'lucide-react';
import {
  Booking,
  CourierDispatchOrder,
  DeliveryPartner,
  Language,
} from '../types';
import {
  CUSTOMER_CARE_PHONE,
  HYDERABAD_LOCALITIES,
  TRANSLATIONS,
} from '../data/sspartData';
import {
  playPartnerDutyRingtone,
  playRiderDispatchRingtone,
  stopRiderDispatchRingtone,
} from '../utils/bookingAlert';
import {
  buildGoogleMapsDirectionsUrl,
  calculateDistanceKm,
} from '../utils/geo';

interface DeliveryPartnerViewProps {
  lang: Language;
  partnerProfile: DeliveryPartner | null;
  isPartnerLoggedIn: boolean;
  riderCoords: { lat: number; lng: number } | null;
  riderGpsStatus: 'idle' | 'acquiring' | 'active' | 'denied' | 'unsupported';
  availableDispatches: CourierDispatchOrder[];
  myDispatches: CourierDispatchOrder[];
  acceptedBookings: Booking[];
  isSubmittingPartner: boolean;
  claimingDispatchId: string | null;
  onSelectManualAreaCoords: (locality: string) => void;
  onRegisterPartner: (payload: {
    name: string;
    phone: string;
    area: string;
    bikeNumber: string;
    password: string;
  }) => Promise<{ ok: boolean; partner?: DeliveryPartner; error?: string }>;
  onLoginPartner: (
    idOrPhone: string,
    password: string
  ) => Promise<{ ok: boolean; partner?: DeliveryPartner; error?: string }>;
  onPartnerLogout: () => void;
  onAcceptDispatch: (dispatch: CourierDispatchOrder) => Promise<boolean>;
  onCompleteDispatch: (dispatch: CourierDispatchOrder) => Promise<void>;
  onBackToCustomer: () => void;
}

export function DeliveryPartnerView({
  lang,
  partnerProfile,
  isPartnerLoggedIn,
  riderCoords,
  riderGpsStatus,
  availableDispatches,
  myDispatches,
  acceptedBookings,
  isSubmittingPartner,
  claimingDispatchId,
  onSelectManualAreaCoords,
  onRegisterPartner,
  onLoginPartner,
  onPartnerLogout,
  onAcceptDispatch,
  onCompleteDispatch,
  onBackToCustomer,
}: DeliveryPartnerViewProps) {
  const t = TRANSLATIONS[lang];
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [dashboardTab, setDashboardTab] = useState<'available' | 'mine'>('available');
  const [myBookingsFilter, setMyBookingsFilter] = useState<
    'all' | 'accepted' | 'completed'
  >('all');
  const [showPendingMyBookingsNote, setShowPendingMyBookingsNote] =
    useState<boolean>(false);

  // All customer/partner inputs start completely empty ("") by default
  const [loginIdOrPhone, setLoginIdOrPhone] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regArea, setRegArea] = useState('');
  const [regBike, setRegBike] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);

  const [formError, setFormError] = useState('');
  const [justRegisteredPartner, setJustRegisteredPartner] =
    useState<DeliveryPartner | null>(null);
  const [declinedOrderIds, setDeclinedOrderIds] = useState<string[]>([]);
  const [manualZone, setManualZone] = useState('');
  const [recentlyAcceptedId, setRecentlyAcceptedId] = useState<string | null>(null);

  const assignedCount = useMemo(
    () => myDispatches.filter((d) => d.status === 'accepted').length,
    [myDispatches]
  );
  const completedCount = useMemo(
    () => myDispatches.filter((d) => d.status === 'completed').length,
    [myDispatches]
  );
  const filteredMyDispatches = useMemo(() => {
    if (myBookingsFilter === 'all') return myDispatches;
    return myDispatches.filter((d) => d.status === myBookingsFilter);
  }, [myDispatches, myBookingsFilter]);

  const isApprovedOnline = Boolean(
    isPartnerLoggedIn && partnerProfile?.status === 'approved'
  );

  // Filter nearby pending orders within 10 km of rider GPS (or show all if GPS not acquired yet)
  const nearbyDispatches = useMemo(() => {
    const withDist = availableDispatches.map((order) => {
      const awayKm =
        riderCoords &&
        typeof order.pickupLat === 'number' &&
        typeof order.pickupLng === 'number'
          ? calculateDistanceKm(
              riderCoords.lat,
              riderCoords.lng,
              order.pickupLat,
              order.pickupLng
            )
          : null;
      return { order, awayKm };
    });

    const filtered = riderCoords
      ? withDist.filter((item) => item.awayKm === null || item.awayKm <= 10)
      : withDist;

    filtered.sort((a, b) => {
      if (a.awayKm !== null && b.awayKm !== null) return a.awayKm - b.awayKm;
      return (b.order.createdAtMs ?? 0) - (a.order.createdAtMs ?? 0);
    });
    return filtered;
  }, [availableDispatches, riderCoords]);

  const incomingPopup = useMemo(() => {
    if (!isApprovedOnline) return null;
    return (
      nearbyDispatches.find(
        (item) => !declinedOrderIds.includes(item.order.bookingId)
      ) ?? null
    );
  }, [isApprovedOnline, nearbyDispatches, declinedOrderIds]);

  useEffect(() => {
    if (incomingPopup) {
      playRiderDispatchRingtone(incomingPopup.order.bookingId);
    } else {
      stopRiderDispatchRingtone();
    }
  }, [incomingPopup]);

  useEffect(() => {
    return () => {
      stopRiderDispatchRingtone();
    };
  }, []);

  const handleDeclineIncoming = (bookingId: string) => {
    stopRiderDispatchRingtone();
    setDeclinedOrderIds((prev) =>
      prev.includes(bookingId) ? prev : [...prev, bookingId]
    );
  };

  const handleAcceptOrder = async (order: CourierDispatchOrder) => {
    stopRiderDispatchRingtone();
    const accepted = await onAcceptDispatch(order);
    if (accepted) {
      setRecentlyAcceptedId(order.bookingId);
      setDashboardTab('mine');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = regName.trim();
    const cleanPhone = regPhone.replace(/\D/g, '');
    const cleanArea = regArea.trim();
    const cleanBike = regBike.trim().toUpperCase();
    const cleanPassword = regPassword;

    if (!cleanName || cleanPhone.length !== 10 || !cleanArea || cleanBike.length < 2) {
      setFormError(t.validationError);
      return;
    }

    if (cleanPassword.length < 6) {
      setFormError(t.partnerPasswordMinError);
      return;
    }

    const result = await onRegisterPartner({
      name: cleanName,
      phone: cleanPhone,
      area: cleanArea,
      bikeNumber: cleanBike,
      password: cleanPassword,
    });

    if (result.ok && result.partner) {
      setJustRegisteredPartner(result.partner);
      setRegName('');
      setRegPhone('');
      setRegArea('');
      setRegBike('');
      setRegPassword('');
    } else if (result.error) {
      setFormError(result.error);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!loginIdOrPhone.trim() || !loginPassword) {
      setFormError(t.partnerInvalidCredentialsError);
      return;
    }

    const result = await onLoginPartner(loginIdOrPhone, loginPassword);
    if (result.ok) {
      playPartnerDutyRingtone('login');
      setLoginIdOrPhone('');
      setLoginPassword('');
    } else {
      setFormError(result.error || t.partnerInvalidCredentialsError);
    }
  };

  const buildNewPartnerWhatsappHref = (partner: DeliveryPartner) => {
    const msg =
      `🛵 *S Spot Courier - కొత్త డెలివరీ పార్టనర్ ID*\n` +
      `🆔 ID: ${partner.partnerId}\n` +
      `👤 పేరు: ${partner.name}\n` +
      `📞 ఫోన్: ${partner.phone}\n` +
      `📍 ప్రాంతం: ${partner.area}\n` +
      `🏍️ బైక్: ${partner.bikeNumber}`;
    return `https://wa.me/91${CUSTOMER_CARE_PHONE}?text=${encodeURIComponent(msg)}`;
  };

  const buildAcceptOrderWhatsappHref = (
    dispatch: CourierDispatchOrder,
    partner: DeliveryPartner
  ) => {
    const msg =
      `✅ *డెలివరీ ఆర్డర్ యాక్సెప్ట్ చేయబడింది!*\n` +
      `📦 ఆర్డర్ ID: #ORD-${dispatch.orderNumber}\n` +
      `🛵 రైడర్: ${partner.name} (${partner.partnerId})\n` +
      `📞 ఫోన్: ${partner.phone}\n` +
      `📍 రూట్: ${dispatch.pickupLocality} ➔ ${dispatch.dropLocality}\n` +
      `💰 ఛార్జ్: ₹${dispatch.estimatedAmount}`;
    return `https://wa.me/91${CUSTOMER_CARE_PHONE}?text=${encodeURIComponent(msg)}`;
  };

  const showDashboard = Boolean(partnerProfile && isPartnerLoggedIn);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl bg-[#1D6FB8] text-white p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Bike className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {t.partnerPortalTitle}
            </h1>
            <p className="text-xs sm:text-sm text-blue-100 mt-0.5">
              {t.partnerPortalSub}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBackToCustomer}
          className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 self-start sm:self-auto transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{t.backToCustomer}</span>
        </button>
      </section>

      {!showDashboard ? (
        <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
          {/* Auth Tabs: Login / New Registration */}
          <div className="grid grid-cols-2 border-b border-slate-200">
            <button
              type="button"
              onClick={() => {
                setAuthTab('login');
                setFormError('');
              }}
              className={`py-3 text-sm font-bold border-b-2 transition-colors ${
                authTab === 'login'
                  ? 'text-[#1D6FB8] border-[#1D6FB8]'
                  : 'text-slate-500 border-transparent hover:text-slate-800'
              }`}
            >
              {t.partnerLoginTab}
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('register');
                setFormError('');
              }}
              className={`py-3 text-sm font-bold border-b-2 transition-colors ${
                authTab === 'register'
                  ? 'text-[#1D6FB8] border-[#1D6FB8]'
                  : 'text-slate-500 border-transparent hover:text-slate-800'
              }`}
            >
              {t.partnerRegisterTab}
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800 flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          {authTab === 'login' ? (
            <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#1D6FB8] shrink-0" />
                <span>{t.partnerLoginSubNote}</span>
              </p>

              <div>
                <label
                  htmlFor="partner-login-id"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  {t.partnerIdOrPhoneLabel}
                </label>
                <input
                  id="partner-login-id"
                  type="text"
                  required
                  value={loginIdOrPhone}
                  onChange={(e) => {
                    setLoginIdOrPhone(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder={t.partnerIdOrPhonePlaceholder}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D6FB8]"
                />
              </div>

              <div>
                <label
                  htmlFor="partner-login-password"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  {t.partnerPasswordLabel}
                </label>
                <div className="relative">
                  <input
                    id="partner-login-password"
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => {
                      setLoginPassword(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder={t.partnerPasswordPlaceholder}
                    className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D6FB8]"
                  />
                  <button
                    type="button"
                    aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-800"
                  >
                    {showLoginPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmittingPartner}
                className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1D6FB8] hover:bg-[#1557b0] disabled:bg-slate-400 text-white text-sm font-bold transition-colors"
              >
                {t.partnerLoginBtn}
              </button>
            </form>
          ) : (
            <form onSubmit={(e) => void handleRegisterSubmit(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="partner-reg-name"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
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
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D6FB8]"
                />
              </div>

              <div>
                <label
                  htmlFor="partner-reg-phone"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  {t.partnerPhoneLabel}
                </label>
                <input
                  id="partner-reg-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  required
                  value={regPhone}
                  onChange={(e) =>
                    setRegPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
                  }
                  placeholder={t.partnerPhonePlaceholder}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-slate-300 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D6FB8]"
                />
              </div>

              <div>
                <label
                  htmlFor="partner-reg-area"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  {t.partnerAreaLabel}
                </label>
                <input
                  id="partner-reg-area"
                  type="text"
                  required
                  value={regArea}
                  onChange={(e) => setRegArea(e.target.value)}
                  placeholder={t.partnerAreaPlaceholder}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D6FB8]"
                />
              </div>

              <div>
                <label
                  htmlFor="partner-reg-bike"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  {t.partnerBikeLabel}
                </label>
                <input
                  id="partner-reg-bike"
                  type="text"
                  required
                  value={regBike}
                  onChange={(e) => setRegBike(e.target.value.toUpperCase())}
                  placeholder={t.partnerBikePlaceholder}
                  className="w-full h-11 px-3.5 rounded-xl bg-white border border-slate-300 text-sm font-mono uppercase text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D6FB8]"
                />
              </div>

              <div>
                <label
                  htmlFor="partner-reg-password"
                  className="block text-xs font-bold text-slate-700 mb-1.5"
                >
                  {t.partnerPasswordLabel}
                </label>
                <div className="relative">
                  <input
                    id="partner-reg-password"
                    type={showRegPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder={t.partnerPasswordPlaceholder}
                    className="w-full h-11 pl-3.5 pr-11 rounded-xl bg-white border border-slate-300 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D6FB8]"
                  />
                  <button
                    type="button"
                    aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowRegPassword((prev) => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-800"
                  >
                    {showRegPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmittingPartner}
                className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1D6FB8] hover:bg-[#1557b0] disabled:bg-slate-400 text-white text-sm font-bold transition-colors"
              >
                {t.partnerRegisterBtn}
              </button>
            </form>
          )}
        </div>
      ) : (
        /* Partner Delivery Dashboard */
        <div className="space-y-5">
          {/* Partner Welcome Header */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200 text-[#1D6FB8] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">
                  {t.partnerWelcomePrefix} {partnerProfile!.name}!
                </h2>
                <p className="text-xs font-mono text-slate-600 mt-0.5">
                  ID: <strong className="text-[#1D6FB8]">{partnerProfile!.partnerId}</strong> ·{' '}
                  🏍️ {partnerProfile!.bikeNumber} · 📍 {partnerProfile!.area}
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${
                      partnerProfile!.status === 'approved'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : partnerProfile!.status === 'rejected'
                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {partnerProfile!.status === 'approved' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{t.partnerApprovedBadge}</span>
                      </>
                    ) : partnerProfile!.status === 'rejected' ? (
                      <>
                        <XCircle className="w-3.5 h-3.5" />
                        <span>{t.partnerStatusRejected}</span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-3.5 h-3.5" />
                        <span>{t.partnerStatusPending}</span>
                      </>
                    )}
                  </span>

                  {partnerProfile!.status === 'approved' && (
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${
                        riderCoords
                          ? 'bg-blue-50 text-[#1D6FB8] border-blue-200'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      <LocateFixed className="w-3.5 h-3.5" />
                      <span>
                        {riderCoords
                          ? t.partnerGpsLiveBadge
                          : t.partnerGpsSearchingBadge}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                stopRiderDispatchRingtone();
                playPartnerDutyRingtone('logout');
                setJustRegisteredPartner(null);
                setShowPendingMyBookingsNote(false);
                onPartnerLogout();
              }}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{t.partnerDutyOffLogoutBtn}</span>
            </button>
          </div>

          {/* Partner-Only Compact "My Bookings" Card (strictly visible to logged-in Delivery Boys only) */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => {
                if (partnerProfile!.status === 'approved') {
                  setDashboardTab('mine');
                  setMyBookingsFilter('all');
                  window.setTimeout(() => {
                    document
                      .getElementById('partner-my-bookings-panel')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 50);
                } else {
                  setShowPendingMyBookingsNote((prev) => !prev);
                }
              }}
              className="w-full sm:w-auto sm:min-w-[320px] text-left rounded-2xl bg-gradient-to-r from-blue-50 via-white to-emerald-50/70 border border-blue-200/90 hover:border-[#2563EB] p-3.5 sm:p-4 shadow-xs transition-all flex items-center justify-between gap-4 cursor-pointer tap-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0 shadow-xs">
                  <ClipboardList className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-slate-900 leading-tight">
                    My Bookings
                  </p>
                  <p className="text-[11px] font-medium text-slate-600 mt-0.5 truncate">
                    {lang === 'te'
                      ? `అసైన్ అయినవి: ${assignedCount} · పూర్తయినవి: ${completedCount}`
                      : `Assigned: ${assignedCount} · Completed: ${completedCount}`}
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
            </button>

            {showPendingMyBookingsNote && partnerProfile!.status !== 'approved' && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-medium text-amber-950">
                {lang === 'te'
                  ? 'మీ అకౌంట్ అప్రూవల్ పూర్తయిన తర్వాత మీకు అసైన్ అయిన మరియు పూర్తయిన డెలివరీలు ఇక్కడ కనిపిస్తాయి.'
                  : 'Your assigned and completed deliveries will appear here once your partner account is approved.'}
              </div>
            )}
          </div>

          {/* Fallback Hyderabad Zone Selector if GPS is denied or slow in desktop/WebView */}
          {partnerProfile!.status === 'approved' &&
            (riderGpsStatus === 'denied' ||
              riderGpsStatus === 'unsupported' ||
              !riderCoords) && (
              <div className="p-3.5 rounded-2xl bg-blue-50/70 border border-blue-200 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-semibold text-blue-950 flex items-center gap-1.5">
                  <LocateFixed className="w-4 h-4 text-[#1D6FB8]" />
                  {t.partnerGpsManualFallbackTitle}
                </span>
                <div className="flex items-center gap-2">
                  <select
                    value={manualZone || partnerProfile!.area}
                    onChange={(e) => {
                      const val = e.target.value;
                      setManualZone(val);
                      if (val) onSelectManualAreaCoords(val);
                    }}
                    className="h-9 px-3 rounded-lg bg-white border border-blue-200 text-xs font-medium text-slate-800"
                  >
                    <option value="">{t.partnerGpsManualSelectLabel}</option>
                    {HYDERABAD_LOCALITIES.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

          {/* Newly registered WhatsApp Admin notification bar */}
          {justRegisteredPartner && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-emerald-950">
                    {t.partnerRegisteredToast}{' '}
                    <span className="font-mono">{justRegisteredPartner.partnerId}</span>
                  </p>
                </div>
              </div>
              <a
                href={buildNewPartnerWhatsappHref(justRegisteredPartner)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-4 h-4" />
                <span>{t.partnerSendNewIdWhatsappBtn}</span>
              </a>
            </div>
          )}

          {/* Approval Lock: Only Customer Care-approved partners can view & accept deliveries */}
          {partnerProfile!.status === 'pending' ? (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-6 sm:p-7 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-white border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
                  <Clock className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-amber-950">
                    {t.partnerPendingApprovalTitle}
                  </h3>
                  <p className="text-xs sm:text-sm text-amber-900 mt-1 leading-relaxed">
                    {t.partnerPendingApprovalDesc}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <a
                  href={buildNewPartnerWhatsappHref(partnerProfile!)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{t.partnerSendNewIdWhatsappBtn}</span>
                </a>
                <a
                  href={`tel:${CUSTOMER_CARE_PHONE}`}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Phone className="w-4 h-4" />
                  <span>
                    {t.careCallLabel}: {CUSTOMER_CARE_PHONE}
                  </span>
                </a>
              </div>
            </div>
          ) : partnerProfile!.status === 'rejected' ? (
            <div className="bg-rose-50 border border-rose-300 rounded-2xl p-6 sm:p-7 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-white border border-rose-200 text-rose-700 flex items-center justify-center shrink-0">
                  <XCircle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-rose-950">
                    {t.partnerRejectedTitle}
                  </h3>
                  <p className="text-xs sm:text-sm text-rose-900 mt-1 leading-relaxed">
                    {t.partnerRejectedDesc}
                  </p>
                </div>
              </div>

              <a
                href={`tel:${CUSTOMER_CARE_PHONE}`}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Phone className="w-4 h-4" />
                <span>
                  {t.careCallLabel}: {CUSTOMER_CARE_PHONE}
                </span>
              </a>
            </div>
          ) : (
            <>
              {/* Queue Tabs: Available vs My Accepted */}
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-xl">
                <button
                  type="button"
                  onClick={() => setDashboardTab('available')}
                  className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    dashboardTab === 'available'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.partnerAvailableOrdersTitle} ({nearbyDispatches.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDashboardTab('mine')}
                  className={`min-h-[40px] px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    dashboardTab === 'mine'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.partnerMyDeliveriesTitle} ({myDispatches.length})
                </button>
              </div>

              {dashboardTab === 'available' ? (
                nearbyDispatches.length === 0 ? (
                  <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center text-sm text-slate-500">
                    {t.partnerNoAvailableOrders}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {nearbyDispatches.map(({ order, awayKm }) => (
                      <article
                        key={order.bookingId}
                        className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-xs"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-sm font-bold text-slate-900">
                                #ORD-{order.orderNumber} ({order.distanceKm} km)
                              </span>
                              {awayKm !== null && (
                                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-[#1D6FB8] border border-blue-200">
                                  {awayKm} {t.partnerKmAwayLabel}
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-sm font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg">
                              ₹{order.estimatedAmount}
                            </span>
                          </div>

                          <div className="space-y-1.5 text-xs sm:text-sm text-slate-700">
                            <p className="flex items-start gap-2">
                              <span className="text-emerald-600 shrink-0">🟢</span>
                              <span>
                                <strong>{t.partnerPickupLabel}:</strong> {order.pickupLocality}
                              </span>
                            </p>
                            <p className="flex items-start gap-2">
                              <span className="text-rose-600 shrink-0">🔴</span>
                              <span>
                                <strong>{t.partnerDropLabel}:</strong> {order.dropLocality}
                              </span>
                            </p>
                            <p className="flex items-start gap-2">
                              <Package className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                              <span>
                                <strong>{t.partnerItemLabel}:</strong>{' '}
                                {order.itemSummary || order.courierMode}
                              </span>
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={claimingDispatchId === order.bookingId}
                          onClick={() => void handleAcceptOrder(order)}
                          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-400 text-white text-xs sm:text-sm font-bold transition-colors"
                        >
                          {claimingDispatchId === order.bookingId
                            ? t.partnerAcceptingLabel
                            : t.partnerAcceptBtn}
                        </button>
                      </article>
                    ))}
                  </div>
                )
              ) : (
                <div id="partner-my-bookings-panel" className="space-y-4 scroll-mt-20">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-slate-900">
                      {lang === 'te'
                        ? 'నా బుకింగ్స్ (అసైన్ అయినవి & పూర్తయినవి)'
                        : 'My Bookings (Assigned & Completed)'}
                    </h3>
                    <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200">
                      <button
                        type="button"
                        onClick={() => setMyBookingsFilter('all')}
                        className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          myBookingsFilter === 'all'
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {lang === 'te' ? 'అన్నీ' : 'All'} ({myDispatches.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setMyBookingsFilter('accepted')}
                        className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          myBookingsFilter === 'accepted'
                            ? 'bg-white text-[#1D6FB8] shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {lang === 'te' ? 'అసైన్ అయినవి' : 'Assigned'} ({assignedCount})
                      </button>
                      <button
                        type="button"
                        onClick={() => setMyBookingsFilter('completed')}
                        className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          myBookingsFilter === 'completed'
                            ? 'bg-white text-emerald-700 shadow-2xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {lang === 'te' ? 'పూర్తయినవి' : 'Completed'} ({completedCount})
                      </button>
                    </div>
                  </div>

                  {filteredMyDispatches.length === 0 ? (
                    <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center text-sm text-slate-500">
                      {t.partnerNoAcceptedOrders}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {filteredMyDispatches.map((order) => {
                    const fullBooking = acceptedBookings.find(
                      (b) => b.docId === order.bookingId
                    );
                    const pickupAddressText =
                      fullBooking?.pickupLocality || order.pickupLocality;
                    const dropAddressText =
                      fullBooking?.dropLocality || order.dropLocality;
                    const parcelText =
                      fullBooking?.notes || order.itemSummary || order.courierMode;
                    const isJustAccepted = recentlyAcceptedId === order.bookingId;

                    return (
                      <article
                        key={order.bookingId}
                        className={`bg-white rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-xs border ${
                          isJustAccepted
                            ? 'border-emerald-500 ring-2 ring-emerald-200'
                            : 'border-emerald-200'
                        }`}
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-sm font-bold text-slate-900">
                              #ORD-{order.orderNumber} ({order.distanceKm} km)
                            </span>
                            <span className="font-mono text-sm font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-lg">
                              ₹{order.estimatedAmount}
                            </span>
                          </div>

                          {/* Revealed immediately upon accepting: Customer / Sender & Receiver Details */}
                          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2.5 text-xs">
                            <div className="flex items-center gap-1.5 font-extrabold text-emerald-950">
                              <User className="w-4 h-4 text-emerald-700 shrink-0" />
                              <span>{t.partnerCustomerDetailsHeading}</span>
                            </div>

                            {fullBooking ? (
                              <div className="space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-emerald-200 rounded-lg p-2.5">
                                  <div className="min-w-0">
                                    <p className="text-[11px] font-medium text-slate-500">
                                      {t.customerLabel}
                                    </p>
                                    <p className="text-sm font-bold text-slate-900 truncate">
                                      {fullBooking.customer}
                                    </p>
                                    <p className="font-mono text-xs font-semibold text-slate-700 mt-0.5">
                                      {t.partnerSenderReceiverPhoneLabel}: {fullBooking.phone}
                                    </p>
                                  </div>
                                  {fullBooking.phone && (
                                    <a
                                      href={`tel:${fullBooking.phone}`}
                                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                                    >
                                      <Phone className="w-3.5 h-3.5" />
                                      <span>{t.partnerCallCustomerBtn}</span>
                                    </a>
                                  )}
                                </div>

                                <div className="space-y-1.5 text-slate-800">
                                  <p className="flex items-start gap-2">
                                    <span className="text-emerald-600 shrink-0">🟢</span>
                                    <span>
                                      <strong>{t.partnerPickupLabel}:</strong>{' '}
                                      {pickupAddressText}
                                    </span>
                                  </p>
                                  <p className="flex items-start gap-2">
                                    <span className="text-rose-600 shrink-0">🔴</span>
                                    <span>
                                      <strong>{t.partnerDropLabel}:</strong>{' '}
                                      {dropAddressText}
                                    </span>
                                  </p>
                                  {fullBooking.address && (
                                    <p className="flex items-start gap-1.5 text-slate-600">
                                      <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />
                                      <span>
                                        <strong>{t.partnerFullAddressLabel}:</strong>{' '}
                                        {fullBooking.address}
                                      </span>
                                    </p>
                                  )}
                                  {parcelText && (
                                    <p className="flex items-start gap-1.5 text-slate-700">
                                      <Package className="w-3.5 h-3.5 text-orange-600 shrink-0 mt-0.5" />
                                      <span>
                                        <strong>{t.partnerItemLabel}:</strong>{' '}
                                        {parcelText}
                                      </span>
                                    </p>
                                  )}
                                </div>

                                {order.status === 'accepted' && (
                                  <p className="flex items-center gap-1.5 text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 font-semibold">
                                    <KeyRound className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                                    <span>{t.partnerPickupOtpAskLabel}</span>
                                  </p>
                                )}
                              </div>
                            ) : (
                              <div className="space-y-1.5 text-slate-800">
                                <p className="flex items-start gap-2">
                                  <span className="text-emerald-600 shrink-0">🟢</span>
                                  <span>
                                    <strong>{t.partnerPickupLabel}:</strong>{' '}
                                    {pickupAddressText}
                                  </span>
                                </p>
                                <p className="flex items-start gap-2">
                                  <span className="text-rose-600 shrink-0">🔴</span>
                                  <span>
                                    <strong>{t.partnerDropLabel}:</strong>{' '}
                                    {dropAddressText}
                                  </span>
                                </p>
                                <p className="text-[11px] font-medium text-emerald-800">
                                  {t.partnerLoadingCustomerDetails}
                                </p>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="space-y-2 pt-2 border-t border-slate-100">
                          <p className="text-xs font-bold text-emerald-700">
                            {order.status === 'completed'
                              ? t.partnerCompletedBadge
                              : t.partnerAcceptedBadge}
                          </p>

                          <div className="flex flex-wrap items-center gap-2">
                            {order.status === 'accepted' && (
                              <button
                                type="button"
                                disabled={claimingDispatchId === order.bookingId}
                                onClick={() => void onCompleteDispatch(order)}
                                className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#1D6FB8] hover:bg-[#1557b0] disabled:bg-slate-400 text-white text-xs font-bold transition-colors whitespace-nowrap"
                              >
                                {t.partnerMarkDeliveredBtn}
                              </button>
                            )}

                            <a
                              href={buildGoogleMapsDirectionsUrl(
                                riderCoords,
                                typeof order.pickupLat === 'number' &&
                                  typeof order.pickupLng === 'number'
                                  ? { lat: order.pickupLat, lng: order.pickupLng }
                                  : `${pickupAddressText}, Hyderabad`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[42px] px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#1D6FB8] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <Navigation className="w-3.5 h-3.5" />
                              <span>{t.partnerOpenMapsNavBtn}</span>
                            </a>

                            <a
                              href={buildAcceptOrderWhatsappHref(order, partnerProfile!)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[42px] px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              <span>{t.partnerSendWhatsappConfirmBtn}</span>
                            </a>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Full-Screen Live Incoming Order Ringtone Modal (Ola/Uber/Zomato Style) */}
      {incomingPopup && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="incoming-rider-order-title"
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border-2 border-emerald-500 overflow-hidden">
            <div className="bg-gradient-to-r from-[#1D6FB8] to-emerald-700 text-white p-5 text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-white/20 flex items-center justify-center mx-auto animate-bounce">
                <BellRing className="w-8 h-8 text-white" />
              </div>
              <h2
                id="incoming-rider-order-title"
                className="text-xl font-extrabold tracking-tight"
              >
                {t.partnerIncomingModalTitle}
              </h2>
              <p className="text-xs text-blue-100">{t.partnerIncomingModalSub}</p>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between text-xs font-mono font-bold text-slate-600 px-1">
                <span>#ORD-{incomingPopup.order.orderNumber}</span>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800">
                  {incomingPopup.order.courierMode}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-center">
                  <span className="block text-[11px] font-semibold text-blue-900">
                    {t.partnerDistanceLabel}
                  </span>
                  <span className="font-mono text-2xl font-black text-[#1D6FB8]">
                    {incomingPopup.order.distanceKm} km
                  </span>
                  {incomingPopup.awayKm !== null && (
                    <span className="block text-[11px] font-bold text-blue-800 mt-0.5">
                      ({incomingPopup.awayKm} {t.partnerKmAwayLabel})
                    </span>
                  )}
                </div>
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-center flex flex-col justify-center">
                  <span className="block text-[11px] font-semibold text-emerald-800">
                    {t.partnerEarningsLabel}
                  </span>
                  <span className="font-mono text-2xl font-black text-emerald-800">
                    ₹{incomingPopup.order.estimatedAmount}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 text-sm">
                <p className="flex items-start gap-2.5">
                  <span className="text-emerald-600 shrink-0 mt-0.5">🟢</span>
                  <span>
                    <strong className="block text-xs text-slate-500">
                      {t.partnerPickupLabel}
                    </strong>
                    <span className="font-semibold text-slate-900">
                      {incomingPopup.order.pickupLocality}
                    </span>
                  </span>
                </p>
                <p className="flex items-start gap-2.5">
                  <span className="text-rose-600 shrink-0 mt-0.5">🔴</span>
                  <span>
                    <strong className="block text-xs text-slate-500">
                      {t.partnerDropLabel}
                    </strong>
                    <span className="font-semibold text-slate-900">
                      {incomingPopup.order.dropLocality}
                    </span>
                  </span>
                </p>
                {incomingPopup.order.itemSummary && (
                  <p className="flex items-start gap-2.5 text-xs text-slate-700 pt-1 border-t border-slate-200">
                    <Package className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                    <span>{incomingPopup.order.itemSummary}</span>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    handleDeclineIncoming(incomingPopup.order.bookingId)
                  }
                  className="min-h-[54px] px-4 py-3 rounded-2xl bg-rose-50 hover:bg-rose-100 border-2 border-rose-300 text-rose-800 text-sm font-extrabold transition-colors"
                >
                  {t.partnerDeclineActionBtn}
                </button>
                <button
                  type="button"
                  disabled={claimingDispatchId === incomingPopup.order.bookingId}
                  onClick={() => void handleAcceptOrder(incomingPopup.order)}
                  className="min-h-[54px] px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-400 text-white text-sm font-extrabold shadow-lg shadow-emerald-600/30 transition-colors"
                >
                  {claimingDispatchId === incomingPopup.order.bookingId
                    ? t.partnerAcceptingLabel
                    : t.partnerAcceptActionBtn}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
