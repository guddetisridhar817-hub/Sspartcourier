import { useState } from 'react';
import {
  ArrowLeft,
  Bell,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  MapPin,
  Phone,
  Search,
  User,
  VolumeX,
} from 'lucide-react';
import { Booking, BookingStatus, Language } from '../types';
import { TRANSLATIONS } from '../data/sspartData';
import { ServiceIcon } from './ServiceIcon';

interface AdminDashboardViewProps {
  lang: Language;
  bookings: Booking[];
  isRinging: boolean;
  alertsReady: boolean;
  onEnableAlerts: () => void;
  onTestAlert: () => void;
  onStopRingtone: () => void;
  onUpdateStatus: (id: number, status: BookingStatus) => void;
  onCopyPhone: (phone: string) => void;
  onBackToCustomer: () => void;
}

export function AdminDashboardView({
  lang,
  bookings,
  isRinging,
  alertsReady,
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

  const pendingCount = bookings.filter((b) => b.status === 'pending').length;
  const acceptedCount = bookings.filter((b) => b.status === 'accepted').length;
  const totalEstValue = bookings
    .filter((b) => b.status !== 'cancelled')
    .reduce((acc, b) => acc + b.estimatedAmount, 0);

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
      {/* Top Partner Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            {t.adminDashboard}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">{t.adminSub}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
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
            onClick={onBackToCustomer}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-indigo-700 inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.backToCustomer}</span>
          </button>
        </div>
      </div>

      {/* 4-column summary metric strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-indigo-950 text-white rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-indigo-200">{t.totalLeads}</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums mt-1">
            {bookings.length}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-slate-500">{t.pendingLeads}</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-amber-600 mt-1">
            {pendingCount}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-slate-500">{t.acceptedJobs}</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-emerald-700 mt-1">
            {acceptedCount}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <p className="text-xs text-slate-500">{t.estimatedValue}</p>
          <p className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-slate-900 mt-1">
            ₹{totalEstValue}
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
              { id: 'pending', label: t.statusPending },
              { id: 'accepted', label: t.statusAccepted },
              { id: 'completed', label: t.statusCompleted },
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
          {t.newBookings}
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredBookings.map((b) => {
            const isCourier = b.type === 'courier';
            return (
              <article
                key={b.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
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
                          <span className={isCourier ? 'text-orange-700 font-medium' : 'text-indigo-700 font-medium'}>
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
                          <span>{t.statusPending}</span>
                        </span>
                      ) : b.status === 'accepted' ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{t.statusAccepted}</span>
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-slate-600">
                          {b.status === 'completed' ? t.statusCompleted : t.statusCancelled}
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
                      onClick={() => onUpdateStatus(b.id, 'accepted')}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      {t.acceptBtn}
                    </button>
                  )}

                  {b.status === 'accepted' && (
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(b.id, 'completed')}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                    >
                      {t.completeBtn}
                    </button>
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
      </section>
    </div>
  );
}
