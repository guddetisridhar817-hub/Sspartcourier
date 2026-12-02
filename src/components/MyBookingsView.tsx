import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  LogIn,
  MapPin,
  MessageCircle,
  Phone,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import {
  Booking,
  BookingStatus,
  Language,
  ServiceItem,
} from '../types';
import {
  CUSTOMER_CARE_PHONE,
  SERVICES_LIST,
  TIME_SLOTS,
  TRANSLATIONS,
} from '../data/sspartData';
import { ServiceIcon } from './ServiceIcon';

interface MyBookingsViewProps {
  lang: Language;
  bookings: Booking[];
  firebaseUser: User | null;
  onSignInWithGoogle: () => void;
  onCancelBooking: (id: number, docId?: string) => void;
  onRebook: (service: ServiceItem) => void;
  onExploreServices: () => void;
}

export function MyBookingsView({
  lang,
  bookings,
  firebaseUser,
  onSignInWithGoogle,
  onCancelBooking,
  onRebook,
  onExploreServices,
}: MyBookingsViewProps) {
  const t = TRANSLATIONS[lang];
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');

  const filtered = bookings.filter((b) =>
    statusFilter === 'all' ? true : b.status === statusFilter
  );

  const renderStatus = (status: BookingStatus) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>{t.statusPending}</span>
          </span>
        );
      case 'accepted':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{t.statusAccepted}</span>
          </span>
        );
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{t.statusCompleted}</span>
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <XCircle className="w-3.5 h-3.5 shrink-0" />
            <span>{t.statusCancelled}</span>
          </span>
        );
    }
  };

  const getSlotLabel = (slotId: string) => {
    const slot = TIME_SLOTS.find((s) => s.id === slotId);
    if (!slot) return slotId;
    return lang === 'te' ? slot.te : slot.en;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            {t.bookingsHistory}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">{t.bookingsSub}</p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-xl self-start sm:self-auto overflow-x-auto max-w-full">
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
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-3">
            <ClipboardList className="w-6 h-6" />
          </div>
          <h2 className="text-base font-bold text-slate-900">{t.noBookingsTitle}</h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-sm mx-auto">
            {!firebaseUser ? t.myBookingsSignInPrompt : t.noBookingsDesc}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {!firebaseUser && (
              <button
                type="button"
                onClick={onSignInWithGoogle}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1D6FB8] hover:bg-[#1557b0] text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>{t.googleSignInBtn}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onExploreServices}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-semibold transition-colors"
            >
              {t.exploreServices}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((b) => {
            const isCourier = b.type === 'courier';
            const serviceObj = SERVICES_LIST.find((s) => s.id === b.serviceId);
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
                        <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                          {lang === 'te' ? b.serviceTe : b.serviceEn}
                        </h2>
                        <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          #{b.id} · {b.createdAt}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0">{renderStatus(b.status)}</div>
                  </div>

                  <div className="mt-4 space-y-2 text-xs text-slate-600">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <span className="leading-relaxed text-slate-700">{b.address}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="font-mono tabular-nums">
                        {t.phoneLabel}: {b.phone}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>
                        {t.timeSlotLabel}: {getSlotLabel(b.timeSlot)}
                      </span>
                    </div>
                    {b.notes && (
                      <p className="text-xs text-slate-500 pt-1 italic">"{b.notes}"</p>
                    )}
                  </div>
                </div>

                <div className="pt-3.5 border-t border-slate-100 flex items-center justify-between gap-3">
                  <div>
                    <span className="block text-[11px] text-slate-500">
                      {isCourier ? t.courierFareTag : t.regFeeTag}
                    </span>
                    <span className="font-mono text-sm font-bold tabular-nums text-slate-900">
                      ₹{b.estimatedAmount}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {isCourier && (
                      <a
                        href={`https://wa.me/91${CUSTOMER_CARE_PHONE}?text=${encodeURIComponent(
                          `*Sspart Spot Delivery Booking #${b.id}*\nName: ${b.customer}\nPhone: ${b.phone}\nRoute: ${b.address}\nFare: ₹${b.estimatedAmount}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-semibold text-emerald-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>{t.whatsappSendBtn}</span>
                      </a>
                    )}
                    {b.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => onCancelBooking(b.id, b.docId)}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-xs font-medium text-slate-600 transition-colors whitespace-nowrap"
                      >
                        {t.cancelBooking}
                      </button>
                    )}
                    {serviceObj && (
                      <button
                        type="button"
                        onClick={() => onRebook(serviceObj)}
                        className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-indigo-50 text-xs font-semibold text-slate-800 hover:text-indigo-700 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>{t.rebookService}</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
