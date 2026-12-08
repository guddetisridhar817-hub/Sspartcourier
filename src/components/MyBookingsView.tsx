import { useState } from 'react';
import {
  Bike,
  CheckCircle2,
  ClipboardList,
  Clock,
  KeyRound,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  RotateCcw,
  Star,
  X,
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
import { SspartLogo } from './SspartLogo';

interface MyBookingsViewProps {
  lang: Language;
  bookings: Booking[];
  lastConfirmedBooking?: Booking | null;
  onDismissConfirmedBanner?: () => void;
  onCancelBooking: (id: number, docId?: string) => void;
  onRateBooking: (booking: Booking) => void;
  onTrackBooking?: (booking: Booking) => void;
  onRebook: (service: ServiceItem) => void;
  onExploreServices: () => void;
}

export function MyBookingsView({
  lang,
  bookings,
  lastConfirmedBooking,
  onDismissConfirmedBanner,
  onCancelBooking,
  onRateBooking,
  onTrackBooking,
  onRebook,
  onExploreServices,
}: MyBookingsViewProps) {
  const t = TRANSLATIONS[lang];
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');

  const buildCareAlertWhatsappHref = (b: Booking) => {
    const svcName = lang === 'te' ? b.serviceTe : b.serviceEn;
    const pickupText = b.pickupLocality || b.address;
    const dropText =
      b.dropLocality || (b.type === 'courier' ? b.address : 'Home Service Visit');
    const msg =
      `🚨 *కొత్త కస్టమర్ బుకింగ్ అలర్ట్! (S Spot Courier)*\n\n` +
      `🆔 ఆర్డర్ ID: #SSP-${b.id}\n` +
      `👤 కస్టమర్: ${b.customer} (${b.phone})\n` +
      `📦 సర్వీస్: ${svcName}\n` +
      `🟢 పికప్: ${pickupText}\n` +
      `🔴 డ్రాప్: ${dropText}\n` +
      `💰 ఛార్జ్: ₹${b.estimatedAmount}\n\n` +
      `⏳ *స్టేటస్: డెలివరీ రైడర్స్‌కు పంపబడింది...*`;
    return `https://wa.me/91${CUSTOMER_CARE_PHONE}?text=${encodeURIComponent(msg)}`;
  };

  const pendingCount = bookings.filter((b) => b.status === 'pending').length;
  const activeAcceptedCount = bookings.filter((b) => b.status === 'accepted').length;
  const completedCount = bookings.filter((b) => b.status === 'completed').length;

  const filtered = bookings.filter((b) =>
    statusFilter === 'all' ? true : b.status === statusFilter
  );

  const renderStatus = (status: BookingStatus) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
            <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
            <span>{t.statusPending}</span>
          </span>
        );
      case 'accepted':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
            <span>{t.statusAccepted}</span>
          </span>
        );
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
            <span>{t.statusCompleted}</span>
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <XCircle className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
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
    <div className="space-y-6 sm:space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <SspartLogo className="w-11 h-11 sm:w-12 sm:h-12 ring-1 ring-slate-200 shadow-xs" />
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
              {t.bookingsHistory}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">{t.bookingsSub}</p>
          </div>
        </div>

        <div className="inline-flex items-center gap-1 p-1.5 bg-white border border-slate-200/90 rounded-2xl shadow-xs self-start sm:self-auto overflow-x-auto max-w-full">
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
              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer tap-spring ${
                statusFilter === tab.id
                  ? 'bg-[#0F172A] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Customer Bookings Summary Strip */}
      {bookings.length > 0 && (
        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <div className="dashboard-stat-card p-3.5 sm:p-4">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">
              {t.statusPending}
            </p>
            <p className="font-mono text-xl sm:text-2xl font-extrabold tabular-nums text-amber-600 mt-0.5">
              {pendingCount}
            </p>
          </div>
          <div className="dashboard-stat-card p-3.5 sm:p-4">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">
              {t.statusAccepted}
            </p>
            <p className="font-mono text-xl sm:text-2xl font-extrabold tabular-nums text-[#2563EB] mt-0.5">
              {activeAcceptedCount}
            </p>
          </div>
          <div className="dashboard-stat-card p-3.5 sm:p-4">
            <p className="text-[11px] sm:text-xs font-medium text-slate-500 truncate">
              {t.statusCompleted}
            </p>
            <p className="font-mono text-xl sm:text-2xl font-extrabold tabular-nums text-emerald-700 mt-0.5">
              {completedCount}
            </p>
          </div>
        </div>
      )}

      {lastConfirmedBooking && (
        <div
          role="status"
          className="p-5 sm:p-6 rounded-3xl bg-emerald-50/90 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#059669] text-white flex items-center justify-center shrink-0 shadow-xs">
              <CheckCircle2 className="w-5 h-5" strokeWidth={2.2} />
            </div>
            <div>
              <p className="text-sm font-bold text-emerald-950 font-mono tabular-nums">
                #SSP-{lastConfirmedBooking.id} ·{' '}
                <span className="font-sans">
                  {lang === 'te'
                    ? lastConfirmedBooking.serviceTe
                    : lastConfirmedBooking.serviceEn}
                </span>{' '}
                (₹{lastConfirmedBooking.estimatedAmount})
              </p>
              <p className="text-xs text-emerald-800 mt-0.5 leading-relaxed">
                {t.bookingDispatchedNote}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={buildCareAlertWhatsappHref(lastConfirmedBooking)}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-4 py-2 rounded-2xl bg-[#059669] hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap tap-spring"
            >
              <MessageCircle className="w-4 h-4" />
              <span>{t.sendCareAlertWhatsappBtn}</span>
            </a>
            {onDismissConfirmedBanner && (
              <button
                type="button"
                onClick={onDismissConfirmedBanner}
                aria-label={t.cancelBtn}
                className="min-h-[44px] min-w-[44px] rounded-2xl border border-emerald-200 bg-white text-emerald-800 hover:bg-emerald-100 flex items-center justify-center tap-spring"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="bento-card p-10 sm:p-14 text-center">
          <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center mx-auto mb-4">
            <ClipboardList className="w-6 h-6" strokeWidth={2} />
          </div>
          <h2 className="text-lg font-extrabold text-slate-900">{t.noBookingsTitle}</h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1.5 max-w-sm mx-auto leading-relaxed">
            {t.noBookingsDesc}
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onExploreServices}
              className="min-h-[46px] px-6 py-2.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-bold shadow-[0_10px_22px_-8px_rgba(37,99,235,0.45)] transition-colors cursor-pointer tap-spring"
            >
              {t.exploreServices}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((b) => {
            const isCourier = b.type === 'courier';
            const serviceObj = SERVICES_LIST.find((s) => s.id === b.serviceId);
            return (
              <article
                key={b.id}
                className="bento-card bento-card-interactive p-6 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                          isCourier
                            ? 'bg-orange-50 text-[#EA580C] border border-orange-200/80'
                            : 'bg-blue-50 text-[#2563EB] border border-blue-200/80'
                        }`}
                      >
                        <ServiceIcon serviceId={b.serviceId} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                          {lang === 'te' ? b.serviceTe : b.serviceEn}
                        </h2>
                        <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          #SSP-{b.id} · {b.createdAt}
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
                    {b.acceptedByPartnerId && (
                      <div className="mt-2 p-3 rounded-2xl bg-blue-50/80 border border-blue-200/80 space-y-1.5 text-xs text-blue-950">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <Bike className="w-4 h-4 text-[#1D6FB8] shrink-0" />
                            <span className="truncate font-semibold">
                              {t.partnerAssignedLabel}: {b.acceptedByName} (
                              <span className="font-mono">{b.acceptedByPartnerId}</span>
                              {b.acceptedByBikeNumber ? ` · ${b.acceptedByBikeNumber}` : ''})
                            </span>
                          </div>
                          {b.acceptedByPhone && (
                            <a
                              href={`tel:${b.acceptedByPhone}`}
                              className="font-mono font-bold tabular-nums text-[#1D6FB8] underline shrink-0"
                            >
                              {b.acceptedByPhone}
                            </a>
                          )}
                        </div>
                        {b.pickupOtp && b.status === 'accepted' && (
                          <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg w-fit">
                            <KeyRound className="w-3.5 h-3.5 text-amber-700" />
                            <span>
                              {t.trackingPickupOtpLabel}:{' '}
                              <span className="font-mono tabular-nums tracking-wider">
                                {b.pickupOtp}
                              </span>
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                    {b.rating && (
                      <div className="mt-2 p-3 rounded-2xl bg-amber-50/80 border border-amber-200/80 space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                          <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                          <span>
                            {t.ratedBadgeLabel}: {b.rating}/5
                          </span>
                        </div>
                        {b.ratingTags && b.ratingTags.length > 0 && (
                          <p className="text-[11px] text-amber-800">
                            {b.ratingTags.join(' · ')}
                          </p>
                        )}
                        {b.ratingComment && (
                          <p className="text-[11px] text-slate-700 italic">
                            "{b.ratingComment}"
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="block text-[11px] text-slate-500">
                      {isCourier ? t.courierFareTag : t.regFeeTag}
                    </span>
                    <span className="font-mono text-base font-extrabold tabular-nums text-slate-900">
                      ₹{b.estimatedAmount}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isCourier && b.status === 'accepted' && b.acceptedByUid && onTrackBooking && (
                      <button
                        type="button"
                        onClick={() => onTrackBooking(b)}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer tap-spring"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>{t.trackingLiveTrackBtn}</span>
                      </button>
                    )}
                    {b.status === 'completed' && !b.rating && b.docId && (
                      <button
                        type="button"
                        onClick={() => onRateBooking(b)}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer tap-spring"
                      >
                        <Star className="w-3.5 h-3.5 fill-white" />
                        <span>{t.rateServiceBtn}</span>
                      </button>
                    )}
                    {isCourier && (
                      <a
                        href={buildCareAlertWhatsappHref(b)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-xs font-semibold text-emerald-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap tap-spring"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>{t.whatsappSendBtn}</span>
                      </a>
                    )}
                    {b.status === 'pending' && (
                      <button
                        type="button"
                        onClick={() => onCancelBooking(b.id, b.docId)}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 hover:bg-rose-50 hover:border-rose-200 hover:text-rose-700 text-xs font-semibold text-slate-600 transition-colors whitespace-nowrap cursor-pointer tap-spring"
                      >
                        {t.cancelBooking}
                      </button>
                    )}
                    {serviceObj && (
                      <button
                        type="button"
                        onClick={() => onRebook(serviceObj)}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 text-xs font-bold text-slate-800 hover:text-[#2563EB] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer tap-spring"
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
