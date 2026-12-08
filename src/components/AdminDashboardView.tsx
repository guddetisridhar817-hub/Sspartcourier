import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellRing,
  Bike,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Search,
  Star,
  User,
  UserCheck,
  Users,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import {
  Booking,
  BookingStatus,
  CustomerRecord,
  DeliveryPartner,
  Language,
} from '../types';
import { CUSTOMER_CARE_PHONE, TRANSLATIONS } from '../data/sspartData';
import { ServiceIcon } from './ServiceIcon';
import { SspartLogo } from './SspartLogo';

interface AdminDashboardViewProps {
  lang: Language;
  bookings: Booking[];
  partners: DeliveryPartner[];
  customers: CustomerRecord[];
  isCareAuthenticated: boolean;
  isRinging: boolean;
  activeAlertBooking: Booking | null;
  alertsReady: boolean;
  onCareLogin: (pin: string) => boolean;
  onCareLogout: () => void;
  onEnableAlerts: () => void;
  onTestAlert: () => void;
  onStopRingtone: () => void;
  onUpdateStatus: (id: number, status: BookingStatus, docId?: string) => void;
  onUpdatePartnerStatus: (uid: string, status: 'approved' | 'rejected') => void;
  onCopyPhone: (phone: string) => void;
  onBackToCustomer: () => void;
}

export function AdminDashboardView({
  lang,
  bookings,
  partners,
  customers,
  isCareAuthenticated,
  isRinging,
  activeAlertBooking,
  alertsReady,
  onCareLogin,
  onCareLogout,
  onEnableAlerts,
  onTestAlert,
  onStopRingtone,
  onUpdateStatus,
  onUpdatePartnerStatus,
  onCopyPhone,
  onBackToCustomer,
}: AdminDashboardViewProps) {
  const t = TRANSLATIONS[lang];
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | BookingStatus>('all');
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [carePhoneInput, setCarePhoneInput] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [actualOtp, setActualOtp] = useState('');
  const [enteredOtp, setEnteredOtp] = useState('');
  const [loginError, setLoginError] = useState('');
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const customersSectionRef = useRef<HTMLElement | null>(null);
  const [showCustomerView, setShowCustomerView] = useState(false);

  const handleToggleCustomerView = () => {
    setShowCustomerView((prev) => {
      const next = !prev;
      if (next) {
        window.setTimeout(() => {
          customersSectionRef.current?.scrollIntoView({
            behavior: 'smooth',
            block: 'start',
          });
        }, 60);
      }
      return next;
    });
  };

  const registeredCustomers = useMemo(() => {
    const normalizePhone = (raw?: string): string => {
      const digits = (raw ?? '').replace(/\D/g, '');
      return digits.length >= 10 ? digits.slice(-10) : '';
    };

    const pickEarlierMs = (...vals: Array<number | undefined>): number | undefined => {
      const valid = vals.filter((v): v is number => typeof v === 'number' && v > 0);
      return valid.length > 0 ? Math.min(...valid) : undefined;
    };

    const byKey = new Map<string, CustomerRecord>();

    for (const candidate of customers) {
      const cleanPhone = normalizePhone(candidate.phone);
      const cleanName = candidate.name.trim();
      const cleanEmail = (candidate.email ?? '').trim();
      const isRegisteredEntry =
        cleanPhone.length === 10 ||
        Boolean(cleanEmail) ||
        (Boolean(cleanName) &&
          (candidate.source === 'login' ||
            candidate.source === 'profile' ||
            candidate.source === 'booking'));

      if (!isRegisteredEntry) continue;

      const key = cleanPhone ? `phone:${cleanPhone}` : `uid:${candidate.uid}`;
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, {
          ...candidate,
          phone: cleanPhone || candidate.phone,
        });
        continue;
      }

      const candidateIsNewer =
        (candidate.lastActiveMs ?? 0) >= (existing.lastActiveMs ?? 0);
      byKey.set(key, {
        uid: candidate.uid || existing.uid,
        name:
          (candidateIsNewer ? cleanName : existing.name.trim()) ||
          cleanName ||
          existing.name,
        phone: cleanPhone || existing.phone,
        email:
          (candidateIsNewer ? cleanEmail : (existing.email ?? '').trim()) ||
          cleanEmail ||
          existing.email ||
          '',
        location:
          (candidateIsNewer ? candidate.location : existing.location) ||
          candidate.location ||
          existing.location,
        pickupAddress:
          (candidateIsNewer
            ? candidate.pickupAddress
            : existing.pickupAddress) ||
          candidate.pickupAddress ||
          existing.pickupAddress,
        lat: candidate.lat ?? existing.lat,
        lng: candidate.lng ?? existing.lng,
        source: candidateIsNewer
          ? candidate.source || existing.source
          : existing.source || candidate.source,
        createdAtLabel:
          existing.createdAtLabel || candidate.createdAtLabel,
        registeredAtMs: pickEarlierMs(
          candidate.registeredAtMs,
          existing.registeredAtMs
        ),
        lastActiveMs: Math.max(
          candidate.lastActiveMs ?? 0,
          existing.lastActiveMs ?? 0
        ),
      });
    }

    return Array.from(byKey.values()).sort(
      (a, b) =>
        (b.registeredAtMs ?? b.lastActiveMs ?? 0) -
        (a.registeredAtMs ?? a.lastActiveMs ?? 0)
    );
  }, [customers]);

  useEffect(() => {
    if (!isCareAuthenticated) {
      if (wakeLockRef.current !== null) {
        void wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
      return;
    }

    let cancelled = false;

    const requestWakeLock = async () => {
      try {
        if ('wakeLock' in navigator && !cancelled) {
          wakeLockRef.current = await navigator.wakeLock.request('screen');
        }
      } catch {
        // Screen Wake Lock may be disallowed by iframe Permissions-Policy or battery saver; ignore gracefully
      }
    };

    void requestWakeLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void requestWakeLock();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLockRef.current !== null) {
        void wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
    };
  }, [isCareAuthenticated]);

  if (!isCareAuthenticated) {
    const handleSendCareOtp = (e: React.FormEvent) => {
      e.preventDefault();
      const cleanedCarePhone = carePhoneInput.replace(/\D/g, '').slice(-10);
      if (cleanedCarePhone !== CUSTOMER_CARE_PHONE) {
        setLoginError(t.careUnauthorizedError);
        return;
      }

      const ok = onCareLogin(CUSTOMER_CARE_PHONE);
      if (ok) {
        setLoginError('');
        setCarePhoneInput('');
        setEnteredOtp('');
        setActualOtp('');
        setOtpSent(false);
      } else {
        setLoginError(t.careUnauthorizedError);
      }
    };

    const handleVerifyCareOtp = (e: React.FormEvent) => {
      e.preventDefault();
      if (enteredOtp.trim() === actualOtp && actualOtp.length === 4) {
        const ok = onCareLogin(CUSTOMER_CARE_PHONE);
        if (ok) {
          setLoginError('');
          setCarePhoneInput('');
          setEnteredOtp('');
          setActualOtp('');
          setOtpSent(false);
        } else {
          setLoginError(t.careUnauthorizedError);
        }
      } else {
        setLoginError(t.wrongOtpMsg);
      }
    };

    return (
      <div className="max-w-lg mx-auto py-8">
        <div className="bento-card p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <SspartLogo className="w-13 h-13 ring-1 ring-slate-200 shadow-xs" />
              <div className="min-w-0">
                <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 truncate">
                  {t.careLoginTitle}
                </h1>
                <p className="text-xs font-bold text-[#1D6FB8]">
                  S Spot Courier - sspartcourier.online
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {t.careLoginSub}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onBackToCustomer}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{t.backToCustomer}</span>
            </button>
          </div>

          {loginError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800 flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{loginError}</span>
            </div>
          )}

          {!otpSent ? (
            <form onSubmit={handleSendCareOtp} className="space-y-4">
              <div>
                <label
                  htmlFor="care-phone-input"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  {t.carePhoneLabel}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="care-phone-input"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    required
                    value={carePhoneInput}
                    onChange={(e) => {
                      setCarePhoneInput(
                        e.target.value.replace(/\D/g, '').slice(0, 10)
                      );
                      if (loginError) setLoginError('');
                    }}
                    placeholder={t.carePinPlaceholder}
                    className="w-full h-12 pl-10 pr-4 rounded-xl bg-white border border-slate-300 text-base font-mono tracking-wider tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D6FB8]"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#1D6FB8] hover:bg-[#1557b0] text-white text-sm font-bold transition-colors"
              >
                {t.careSendOtpBtn}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyCareOtp} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-center space-y-1">
                <p className="text-xs text-blue-900">
                  {t.careOtpSentInfo}{' '}
                  <strong className="font-mono tabular-nums">
                    {CUSTOMER_CARE_PHONE}
                  </strong>
                </p>
                <p className="text-xs text-[#1D6FB8] font-medium">
                  {t.careOtpTestHint}{' '}
                  <strong className="font-mono text-sm tracking-widest tabular-nums text-blue-950">
                    {actualOtp}
                  </strong>
                </p>
              </div>

              <div>
                <label
                  htmlFor="care-otp-input"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  {t.careEnterOtpLabel}
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="care-otp-input"
                    type="tel"
                    inputMode="numeric"
                    maxLength={4}
                    required
                    value={enteredOtp}
                    onChange={(e) => {
                      setEnteredOtp(
                        e.target.value.replace(/\D/g, '').slice(0, 4)
                      );
                      if (loginError) setLoginError('');
                    }}
                    placeholder={t.otpPlaceholder}
                    className="w-full h-12 pl-10 pr-4 rounded-xl bg-white border border-slate-300 text-center text-lg font-mono font-bold tracking-[0.35em] tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors"
              >
                {t.careVerifyLoginBtn}
              </button>

              <button
                type="button"
                onClick={() => {
                  setOtpSent(false);
                  setEnteredOtp('');
                  setActualOtp('');
                  setLoginError('');
                }}
                className="w-full min-h-[40px] text-xs font-medium text-slate-600 hover:text-slate-900 underline text-center"
              >
                {t.careBackToPhoneBtn}
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const pendingCount = bookings.filter((b) => b.status === 'pending').length;
  const acceptedCount = bookings.filter((b) => b.status === 'accepted').length;
  const completedCount = bookings.filter((b) => b.status === 'completed').length;
  const pendingPartnersCount = partners.filter((p) => p.status === 'pending').length;

  const filteredBookings = bookings.filter((b) => {
    const matchesStatus =
      filterStatus === 'all' ? true : b.status === filterStatus;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q ||
      b.customer.toLowerCase().includes(q) ||
      b.phone.includes(q) ||
      b.address.toLowerCase().includes(q) ||
      b.serviceEn.toLowerCase().includes(q) ||
      b.serviceTe.toLowerCase().includes(q);
    return matchesStatus && matchesQuery;
  });

  const handleCopy = (id: number, phone: string) => {
    onCopyPhone(phone);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-6">
      {/* Top Customer Care Panel Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 rounded-3xl bg-gradient-to-br from-[#0B1120] via-[#0F172A] to-[#172554] text-white p-5 sm:p-6 shadow-[0_20px_48px_-18px_rgba(15,23,42,0.5)]">
        <div className="flex items-center gap-3.5 min-w-0">
          <SspartLogo className="w-12 h-12 sm:w-14 sm:h-14 ring-2 ring-white/90 shadow-md" />
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold text-white truncate">
              {t.carePanelTitle}
            </h1>
            <p className="text-xs font-bold text-sky-300">
              S Spot Courier - sspartcourier.online
            </p>
            <p className="text-xs sm:text-sm font-medium text-emerald-300 mt-0.5 flex flex-wrap items-center gap-2">
              <span>
                {t.careOnlineStatus} ·{' '}
                <span className="font-mono tabular-nums">{CUSTOMER_CARE_PHONE}</span>
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-200">
                <Cloud className="w-3.5 h-3.5" />
                <span>{t.firestoreLiveSyncedLabel}</span>
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <button
            type="button"
            onClick={onEnableAlerts}
            className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              alertsReady
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
            }`}
          >
            <Bell className="w-4 h-4" />
            <span>{alertsReady ? t.alertsEnabledLabel : t.enableAlertsBtn}</span>
          </button>

          <button
            type="button"
            onClick={onTestAlert}
            className="min-h-[42px] px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <BellRing className="w-4 h-4" />
            <span>{t.testAlertBtn}</span>
          </button>

          {isRinging && (
            <button
              type="button"
              onClick={onStopRingtone}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
            >
              <VolumeX className="w-4 h-4" />
              <span>{t.stopRingtoneBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onCareLogout}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.careLogoutBtn}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleCustomerView}
            aria-pressed={showCustomerView}
            className={`min-h-[42px] px-4 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              showCustomerView
                ? 'border-indigo-300 bg-indigo-50 text-indigo-800 ring-2 ring-indigo-300/60'
                : 'border-slate-200 bg-white hover:bg-slate-50 text-indigo-700'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>{t.careRegisteredCustomersBtn}</span>
          </button>

          <button
            type="button"
            onClick={onBackToCustomer}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-indigo-700 inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.careBackHomeBtn}</span>
          </button>
        </div>
      </div>

      {/* Incoming Booking Ringtone Alert Box (ONLY shown inside Customer Care panel) */}
      {isRinging && (
        <div
          role="alert"
          className="p-4 sm:p-5 rounded-2xl bg-rose-600 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md"
        >
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0">
              <BellRing className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm sm:text-base font-bold">{t.incomingAlertTitle}</p>
              <p className="text-xs sm:text-sm text-rose-100 mt-0.5">
                {activeAlertBooking
                  ? `${
                      lang === 'te'
                        ? activeAlertBooking.serviceTe
                        : activeAlertBooking.serviceEn
                    } · ${activeAlertBooking.customer} (${activeAlertBooking.phone}) — ${activeAlertBooking.address}`
                  : t.ringingStatus}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {activeAlertBooking && activeAlertBooking.status === 'pending' && (
              <button
                type="button"
                onClick={() =>
                  onUpdateStatus(
                    activeAlertBooking.id,
                    'accepted',
                    activeAlertBooking.docId
                  )
                }
                className="min-h-[42px] px-4 py-2 rounded-xl bg-white text-rose-700 hover:bg-rose-50 text-xs font-bold whitespace-nowrap"
              >
                {t.acceptAndSilenceBtn}
              </button>
            )}
            <button
              type="button"
              onClick={onStopRingtone}
              className="min-h-[42px] px-3.5 py-2 rounded-xl bg-rose-800 hover:bg-rose-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <VolumeX className="w-4 h-4" />
              <span>{t.stopRingtoneBtn}</span>
            </button>
          </div>
        </div>
      )}

      {/* కస్టమర్ వ్యూ: Shown only when clicked — displays newly added & registered Firestore customers */}
      {showCustomerView && (
        <section
          id="registered-customers-section"
          ref={customersSectionRef}
          aria-labelledby="customers-list-heading"
          className="scroll-mt-24 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-xs"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h2
                  id="customers-list-heading"
                  className="text-base sm:text-lg font-bold text-slate-900"
                >
                  {t.careCustomersListTitle}
                </h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  {t.careCustomersListSub}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
              <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-indigo-950 text-white text-xs sm:text-sm font-bold whitespace-nowrap">
                <span>{t.careTotalCustomersLabel}:</span>
                <span className="font-mono tabular-nums text-emerald-300">
                  {registeredCustomers.length}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowCustomerView(false)}
                aria-label={t.cancelBtn}
                className="min-h-[38px] min-w-[38px] p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {registeredCustomers.length === 0 ? (
            <div className="border border-dashed border-slate-200 rounded-xl p-6 text-center text-xs sm:text-sm text-slate-500">
              {t.careCustomersEmpty}
            </div>
          ) : (
            <>
              {/* Desktop Read-Only Table: Name, Phone/Contact Info, Registration Date & Time */}
              <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-xs font-semibold">
                    <tr>
                      <th className="py-3 px-4">{t.careColCustomerName}</th>
                      <th className="py-3 px-4">{t.careColPhone}</th>
                      <th className="py-3 px-4 whitespace-nowrap">
                        {t.careColJoinDate}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {registeredCustomers.map((customer) => {
                      const cleanPhone = customer.phone
                        .replace(/\D/g, '')
                        .slice(-10);
                      const hasPhone = cleanPhone.length === 10;
                      const displayName =
                        customer.name.trim() || t.careGuestVisitorLabel;
                      const displayEmail = (customer.email ?? '').trim();
                      const displayAddress =
                        customer.pickupAddress.trim() ||
                        customer.location.trim();
                      const joinTimestampMs =
                        typeof customer.registeredAtMs === 'number' &&
                        customer.registeredAtMs > 0
                          ? customer.registeredAtMs
                          : customer.lastActiveMs;
                      const formattedJoinTime =
                        customer.createdAtLabel?.trim() ||
                        (typeof joinTimestampMs === 'number' && joinTimestampMs > 0
                          ? new Date(joinTimestampMs).toLocaleString([], {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '-');

                      return (
                        <tr
                          key={`${customer.uid}-${cleanPhone}`}
                          className="hover:bg-slate-50/70 transition-colors"
                        >
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            <div className="flex items-center gap-2">
                              <User className="w-4 h-4 text-[#1D6FB8] shrink-0" />
                              <span>{displayName}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4 space-y-1.5">
                            {hasPhone ? (
                              <div className="flex flex-wrap items-center gap-2">
                                <a
                                  href={`tel:${cleanPhone}`}
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#1D6FB8] font-mono font-bold tabular-nums inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                                >
                                  <Phone className="w-3.5 h-3.5 shrink-0" />
                                  <span>{cleanPhone}</span>
                                </a>
                                <a
                                  href={`https://wa.me/91${cleanPhone}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                                >
                                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>{t.careWhatsappBtn}</span>
                                </a>
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">
                                {t.careNoPhoneLabel}
                              </span>
                            )}
                            {displayEmail && (
                              <div className="flex items-center gap-1.5 text-xs text-slate-700 font-medium">
                                <Mail className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                                <span className="truncate max-w-xs">{displayEmail}</span>
                              </div>
                            )}
                            {displayAddress && displayAddress.toLowerCase() !== 'hyderabad' && (
                              <div className="flex items-start gap-1.5 text-xs text-slate-600">
                                <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0 mt-0.5" />
                                <span className="line-clamp-2 max-w-xs">{displayAddress}</span>
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap">
                            {formattedJoinTime}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List */}
              <div className="md:hidden space-y-3">
                {registeredCustomers.map((customer) => {
                  const cleanPhone = customer.phone
                    .replace(/\D/g, '')
                    .slice(-10);
                  const hasPhone = cleanPhone.length === 10;
                  const displayName =
                    customer.name.trim() || t.careGuestVisitorLabel;
                  const displayEmail = (customer.email ?? '').trim();
                  const displayAddress =
                    customer.pickupAddress.trim() ||
                    customer.location.trim();
                  const joinTimestampMs =
                    typeof customer.registeredAtMs === 'number' &&
                    customer.registeredAtMs > 0
                      ? customer.registeredAtMs
                      : customer.lastActiveMs;
                  const formattedJoinTime =
                    customer.createdAtLabel?.trim() ||
                    (typeof joinTimestampMs === 'number' && joinTimestampMs > 0
                      ? new Date(joinTimestampMs).toLocaleString([], {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '-');

                  return (
                    <article
                      key={`m-${customer.uid}-${cleanPhone}`}
                      className="rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <User className="w-4 h-4 text-[#1D6FB8] shrink-0" />
                          <span className="text-sm font-bold text-slate-900 truncate">
                            {displayName}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-500 font-mono tabular-nums shrink-0">
                          {formattedJoinTime}
                        </span>
                      </div>

                      {displayEmail && (
                        <div className="flex items-center gap-1.5 text-xs text-slate-700 font-medium">
                          <Mail className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          <span className="truncate">{displayEmail}</span>
                        </div>
                      )}

                      {displayAddress && displayAddress.toLowerCase() !== 'hyderabad' && (
                        <div className="flex items-start gap-1.5 text-xs text-slate-600">
                          <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0 mt-0.5" />
                          <span>{displayAddress}</span>
                        </div>
                      )}

                      <div className="pt-1 flex flex-wrap items-center gap-2">
                        {hasPhone ? (
                          <>
                            <a
                              href={`tel:${cleanPhone}`}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#1D6FB8] text-white font-mono text-xs font-bold tabular-nums inline-flex items-center gap-1.5"
                            >
                              <Phone className="w-3.5 h-3.5 shrink-0" />
                              <span>{cleanPhone}</span>
                            </a>
                            <a
                              href={`https://wa.me/91${cleanPhone}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>{t.careWhatsappBtn}</span>
                            </a>
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">
                            {t.careNoPhoneLabel}
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </section>
      )}

      {!showCustomerView && (
      <>

      {/* 4-column summary metric strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="rounded-2xl bg-[#0F172A] text-white p-4 sm:p-5 shadow-xs">
          <p className="text-xs text-slate-300">{t.totalLeads}</p>
          <p className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums mt-1">
            {bookings.length}
          </p>
        </div>

        <div className="dashboard-stat-card p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">{t.pendingLeads}</p>
          <p className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums text-amber-600 mt-1">
            {pendingCount}
          </p>
        </div>

        <div className="dashboard-stat-card p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">{t.acceptedJobs}</p>
          <p className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums text-[#2563EB] mt-1">
            {acceptedCount}
          </p>
        </div>

        <div className="dashboard-stat-card p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">{t.completedLeads}</p>
          <p className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums text-emerald-700 mt-1">
            {completedCount}
          </p>
        </div>
      </div>

      {/* Delivery Partner Approvals Queue */}
      <section
        aria-labelledby="partner-approvals-heading"
        className="bento-card p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-[#1D6FB8] flex items-center justify-center shrink-0">
              <Bike className="w-5 h-5" />
            </div>
            <div>
              <h2
                id="partner-approvals-heading"
                className="text-base font-bold text-slate-900"
              >
                {t.carePartnerApprovalsTitle} ({partners.length})
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {t.carePartnerApprovalsSub}
              </p>
            </div>
          </div>

          {pendingPartnersCount > 0 && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-50 border border-amber-300 text-amber-800 text-xs font-bold self-start sm:self-auto whitespace-nowrap">
              <Clock className="w-3.5 h-3.5" />
              <span>
                {pendingPartnersCount} {t.partnerStatusPending}
              </span>
            </span>
          )}
        </div>

        {partners.length === 0 ? (
          <div className="border border-dashed border-slate-200 rounded-xl p-6 text-center text-xs sm:text-sm text-slate-500">
            {t.carePartnerPendingEmpty}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {[...partners]
              .sort((a, b) => {
                const rank = { pending: 0, approved: 1, rejected: 2 } as const;
                return rank[a.status] - rank[b.status];
              })
              .map((p) => {
                const cardBorder =
                  p.status === 'pending'
                    ? 'border-amber-300 bg-amber-50/40'
                    : p.status === 'approved'
                    ? 'border-emerald-200 bg-emerald-50/25'
                    : 'border-rose-200 bg-rose-50/30';

                return (
                  <article
                    key={p.uid}
                    className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${cardBorder}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {p.name}
                        </p>
                        <p className="text-xs font-mono text-[#1D6FB8] font-semibold mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span>{p.partnerId}</span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Bike className="w-3.5 h-3.5 shrink-0" />
                            <span>{p.bikeNumber}</span>
                          </span>
                        </p>
                        <p className="text-xs text-slate-600 mt-1 flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
                            <span>{p.area}</span>
                          </span>
                          <span className="text-slate-300" aria-hidden="true">
                            ·
                          </span>
                          <a
                            href={`tel:${p.phone}`}
                            className="font-mono font-semibold tabular-nums text-slate-800 underline inline-flex items-center gap-1"
                          >
                            <Phone className="w-3 h-3 shrink-0" />
                            <span>{p.phone}</span>
                          </a>
                        </p>
                      </div>

                      <span
                        className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                          p.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : p.status === 'rejected'
                            ? 'bg-rose-50 text-rose-800 border-rose-200'
                            : 'bg-amber-100 text-amber-900 border-amber-300'
                        }`}
                      >
                        {p.status === 'approved' ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t.partnerStatusApproved}</span>
                          </>
                        ) : p.status === 'rejected' ? (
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
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200/70">
                      {p.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => onUpdatePartnerStatus(p.uid, 'approved')}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>{t.careApprovePartnerBtn}</span>
                        </button>
                      )}

                      {p.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => onUpdatePartnerStatus(p.uid, 'rejected')}
                          className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>{t.careRejectPartnerBtn}</span>
                        </button>
                      )}

                      <a
                        href={`tel:${p.phone}`}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{t.callBtn}</span>
                      </a>
                    </div>
                  </article>
                );
              })}
          </div>
        )}
      </section>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full h-11 pl-10 pr-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
          />
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-xl self-start md:self-auto overflow-x-auto max-w-full">
          {(
            [
              { id: 'all', label: t.statusAll },
              { id: 'pending', label: t.careStatusNew },
              { id: 'accepted', label: t.careStatusAccepted },
              { id: 'completed', label: t.careStatusCompleted },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                filterStatus === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Leads Queue */}
      <section aria-labelledby="leads-heading">
        <h2 id="leads-heading" className="text-base font-bold text-slate-900 mb-3">
          {t.newBookings} ({filteredBookings.length})
        </h2>

        {filteredBookings.length === 0 ? (
          <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center text-sm text-slate-500">
            {t.careWaitingEmpty}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {filteredBookings.map((b) => {
              const isCourier = b.type === 'courier';
              const cardStyle =
                b.status === 'pending'
                  ? 'bg-amber-50/50 border-amber-300'
                  : b.status === 'accepted'
                  ? 'bg-blue-50/30 border-blue-200'
                  : b.status === 'completed'
                  ? 'bg-emerald-50/40 border-emerald-300'
                  : 'bg-white border-slate-200';
              return (
                <article
                  key={b.id}
                  className={`rounded-2xl p-5 flex flex-col justify-between gap-4 border ${cardStyle}`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                            isCourier
                              ? 'bg-orange-50 text-orange-600 border border-orange-200'
                              : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                          }`}
                        >
                          <ServiceIcon serviceId={b.serviceId} className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                            {lang === 'te' ? b.serviceTe : b.serviceEn}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            <span
                              className={
                                isCourier
                                  ? 'text-orange-700 font-medium'
                                  : 'text-indigo-700 font-medium'
                              }
                            >
                              {isCourier ? 'Courier' : 'Service'}
                            </span>
                            {' · '}
                            <span className="font-mono tabular-nums">#{b.id}</span>
                            {' · '}
                            <span className="font-mono font-semibold tabular-nums text-slate-700">
                              ₹{b.estimatedAmount}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0">
                        {b.status === 'pending' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                            <Clock className="w-3.5 h-3.5" />
                            <span>{t.careStatusNew}</span>
                          </span>
                        ) : b.status === 'accepted' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D6FB8]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t.careStatusAccepted}</span>
                          </span>
                        ) : b.status === 'completed' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{t.careStatusCompleted}</span>
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-slate-500">
                            {t.statusCancelled}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 space-y-2 text-xs text-slate-600">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-slate-400 shrink-0" />
                        <span className="font-medium text-slate-800">
                          {t.customerLabel}: {b.customer}
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="font-mono tabular-nums">{b.phone}</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                        <span className="leading-relaxed">
                          {t.addressLabel}: {b.address}
                        </span>
                      </div>
                      {b.acceptedByPartnerId && (
                        <div className="flex items-center gap-2 text-xs font-semibold text-[#1D6FB8]">
                          <Bike className="w-4 h-4 shrink-0" />
                          <span>
                            {t.partnerAssignedLabel}: {b.acceptedByName} (
                            <span className="font-mono">{b.acceptedByPartnerId}</span>)
                            {b.acceptedByPhone ? ` · ${b.acceptedByPhone}` : ''}
                          </span>
                        </div>
                      )}
                      {b.rating && (
                        <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 space-y-0.5">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                            <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                            <span>
                              {b.rating}/5
                              {b.ratingTags && b.ratingTags.length > 0
                                ? ` · ${b.ratingTags.join(' · ')}`
                                : ''}
                            </span>
                          </div>
                          {b.ratingComment && (
                            <p className="text-[11px] text-slate-700 italic">
                              "{b.ratingComment}"
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="pt-3.5 border-t border-slate-100 flex flex-wrap items-center gap-2">
                    {b.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(b.id, 'accepted', b.docId)}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#1D6FB8] hover:bg-[#1557b0] text-white text-xs font-semibold transition-colors whitespace-nowrap"
                      >
                        {t.acceptBtn}
                      </button>
                    )}

                    {(b.status === 'pending' || b.status === 'accepted') && (
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(b.id, 'completed', b.docId)}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{t.careMarkCompletedBtn}</span>
                      </button>
                    )}

                    {b.status === 'completed' && (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 px-1 py-1.5">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{t.careStatusCompleted}</span>
                      </span>
                    )}

                    <a
                      href={`tel:${b.phone}`}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-indigo-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>{t.callBtn}</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => handleCopy(b.id, b.phone)}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      {copiedId === b.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{t.copyPhone}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
      </>
      )}
    </div>
  );
}
