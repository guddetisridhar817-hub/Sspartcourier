import React, { useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  Headphones,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  MapPin,
  Phone,
  Search,
  User,
  VolumeX,
} from 'lucide-react';
import { Booking, BookingStatus, Language } from '../types';
import { CUSTOMER_CARE_PHONE, TRANSLATIONS } from '../data/sspartData';
import { ServiceIcon } from './ServiceIcon';

interface AdminDashboardViewProps {
  lang: Language;
  bookings: Booking[];
  isCareAuthenticated: boolean;
  firebaseUser: FirebaseUser | null;
  isCareAdminGoogle: boolean;
  isRinging: boolean;
  activeAlertBooking: Booking | null;
  alertsReady: boolean;
  onSignInWithGoogle: () => void;
  onCareLogin: (pin: string) => boolean;
  onCareLogout: () => void;
  onEnableAlerts: () => void;
  onTestAlert: () => void;
  onStopRingtone: () => void;
  onUpdateStatus: (id: number, status: BookingStatus, docId?: string) => void;
  onCopyPhone: (phone: string) => void;
  onBackToCustomer: () => void;
}

export function AdminDashboardView({
  lang,
  bookings,
  isCareAuthenticated,
  firebaseUser,
  isCareAdminGoogle,
  isRinging,
  activeAlertBooking,
  alertsReady,
  onSignInWithGoogle,
  onCareLogin,
  onCareLogout,
  onEnableAlerts,
  onTestAlert,
  onStopRingtone,
  onUpdateStatus,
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

  if (!isCareAuthenticated) {
    const handleSendCareOtp = (e: React.FormEvent) => {
      e.preventDefault();
      if (carePhoneInput.trim() !== CUSTOMER_CARE_PHONE) {
        setLoginError(t.careUnauthorizedError);
        return;
      }

      const generatedOtp = Math.floor(1000 + Math.random() * 9000).toString();
      setActualOtp(generatedOtp);
      setEnteredOtp('');
      setOtpSent(true);
      setLoginError('');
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
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200 text-[#1D6FB8] flex items-center justify-center shrink-0">
                <Headphones className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-slate-900">
                  {t.careLoginTitle}
                </h1>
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
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 bg-blue-50/70 border border-blue-200 rounded-2xl p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#1D6FB8] text-white flex items-center justify-center shrink-0">
            <Headphones className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900">
              {t.carePanelTitle}
            </h1>
            <p className="text-xs sm:text-sm font-medium text-emerald-700 mt-0.5 flex flex-wrap items-center gap-2">
              <span>
                {t.careOnlineStatus} ·{' '}
                <span className="font-mono tabular-nums">{CUSTOMER_CARE_PHONE}</span>
              </span>
              {isCareAdminGoogle && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D6FB8]">
                  <Cloud className="w-3.5 h-3.5" />
                  <span>{t.firestoreLiveSyncedLabel}</span>
                </span>
              )}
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
            onClick={onBackToCustomer}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-indigo-700 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.backToCustomer}</span>
          </button>
        </div>
      </div>

      {/* Firestore Google Admin Sync Gate (ensures cross-device onSnapshot attaches only with verified admin auth) */}
      {!isCareAdminGoogle && (
        <div className="p-4 sm:p-5 rounded-2xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-bold text-slate-900">
                {t.careGoogleSyncTitle}
              </p>
              <p className="text-xs text-slate-700 mt-0.5 leading-relaxed">
                {firebaseUser ? t.careWrongGoogleAccount : t.careGoogleSyncSub}
              </p>
              {firebaseUser?.email && (
                <p className="text-xs font-mono text-slate-600 mt-1">
                  {t.googleSignedInAs} {firebaseUser.email}
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onSignInWithGoogle}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1D6FB8] hover:bg-[#1557b0] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <LogIn className="w-4 h-4" />
            <span>
              {firebaseUser ? t.careGoogleSwitchBtn : t.googleSignInBtn}
            </span>
          </button>
        </div>
      )}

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

      {/* 4-column summary metric strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-indigo-950 text-white rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-indigo-200">{t.totalLeads}</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums mt-1">
            {bookings.length}
          </p>
        </div>

        <div className="bg-white border border-amber-200 rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-slate-500">{t.pendingLeads}</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-amber-600 mt-1">
            {pendingCount}
          </p>
        </div>

        <div className="bg-white border border-blue-200 rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-slate-500">{t.acceptedJobs}</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#1D6FB8] mt-1">
            {acceptedCount}
          </p>
        </div>

        <div className="bg-white border border-emerald-200 rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-slate-500">{t.completedLeads}</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-emerald-700 mt-1">
            {completedCount}
          </p>
        </div>
      </div>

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
    </div>
  );
}
