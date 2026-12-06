import { useState } from 'react';
import {
  ArrowRight,
  CreditCard,
  Headphones,
  Info,
  MapPin,
  Navigation,
  Package,
  Phone,
  Wrench,
} from 'lucide-react';
import {
  CourierDeliveryMode,
  Language,
  ServiceCategory,
  ServiceItem,
} from '../types';
import {
  CUSTOMER_CARE_PHONE,
  SERVICES_LIST,
  TRANSLATIONS,
} from '../data/sspartData';
import { ServiceIcon } from './ServiceIcon';
import { SafetyPolicyCard } from './SafetyPolicyCard';
import { TechnicianDisclaimerCard } from './TechnicianDisclaimerCard';

interface CustomerHomeViewProps {
  lang: Language;
  onSelectService: (
    service: ServiceItem,
    presetDistanceKm?: number,
    presetRoute?: {
      pickupLabel?: string;
      dropLabel?: string;
      pickupCoord?: { lat: number; lng: number };
      dropCoord?: { lat: number; lng: number };
      courierMode?: CourierDeliveryMode;
    }
  ) => void;
  onOpenCourierFlow: () => void;
  onNotify?: (message: string) => void;
  onOpenMyBookings?: () => void;
}

export function CustomerHomeView({
  lang,
  onSelectService,
  onOpenCourierFlow,
  onNotify,
  onOpenMyBookings,
}: CustomerHomeViewProps) {
  const t = TRANSLATIONS[lang];
  const [filter, setFilter] = useState<'all' | ServiceCategory>('all');
  const [highlightTechnicians, setHighlightTechnicians] = useState(false);
  const [imgError, setImgError] = useState(false);

  const filteredServices = SERVICES_LIST.filter((s) =>
    filter === 'all' ? true : s.type === filter
  );

  const courierService = SERVICES_LIST.find((s) => s.id === 'courier')!;

  const scrollToElement = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectHubOption = (
    option: 'Courier' | 'SpotDelivery' | 'DeliveryBoy' | 'AllTechnicians'
  ) => {
    if (option === 'Courier' || option === 'SpotDelivery') {
      onNotify?.(`${t.spotDeliveryCardTitle} ${t.serviceSelectedToastSuffix}`);
      onOpenCourierFlow();
      return;
    }

    if (option === 'DeliveryBoy') {
      onNotify?.(`${t.deliveryTrackingCardTitle} ${t.serviceSelectedToastSuffix}`);
      onOpenMyBookings?.();
      return;
    }

    setFilter('service');
    setHighlightTechnicians(true);
    onNotify?.(`${t.allTechniciansCardTitle} ${t.serviceSelectedToastSuffix}`);
    window.setTimeout(() => scrollToElement('services-catalog'), 50);
  };

  return (
    <div className="space-y-9 sm:space-y-11">
      {/* 1. Top Section: Deep Midnight Navy Hero + Photo Showcase */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B1120] via-[#0F172A] to-[#172554] text-white p-6 sm:p-8 flex flex-col justify-center shadow-[0_24px_54px_-18px_rgba(11,17,32,0.55)] border border-slate-800/80">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-blue-500/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 -left-20 w-64 h-64 rounded-full bg-emerald-500/15 blur-3xl"
          />

          <div className="relative z-10">
            <div className="flex items-center gap-2 text-xs font-semibold text-sky-300 mb-3">
              <MapPin className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
              <span>{t.cityTag}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-[2.35rem] font-extrabold tracking-tight text-white text-balance leading-[1.14]">
              {t.heroTitle}
            </h1>

            <p className="mt-3.5 text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              {t.heroDesc}
            </p>

            {/* Glassmorphic Customer Care & Direct Action Hub */}
            <div className="mt-6 p-4 sm:p-4.5 bg-white/10 backdrop-blur-xl border border-white/15 rounded-2xl flex flex-col gap-3.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 text-sky-300 flex items-center justify-center shrink-0">
                  <Headphones className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-slate-300 font-medium leading-snug">
                    {t.heroCareSub}
                  </p>
                  <p className="text-sm font-bold text-white leading-snug">
                    {t.heroCareTitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 w-full">
                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full">
                  <a
                    href={`tel:${CUSTOMER_CARE_PHONE}`}
                    className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold font-mono tabular-nums text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 shadow-[0_8px_22px_-6px_rgba(16,185,129,0.6)] tap-spring"
                  >
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span>{CUSTOMER_CARE_PHONE}</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => handleSelectHubOption('Courier')}
                    className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 text-center sm:flex-1 cursor-pointer shadow-[0_8px_22px_-6px_rgba(244,63,94,0.55)] tap-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                  >
                    <Package className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.heroCourierBookBtn}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleSelectHubOption('AllTechnicians')}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-[#EA580C] hover:bg-[#f97316] text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 text-center cursor-pointer shadow-[0_8px_22px_-6px_rgba(234,88,12,0.55)] tap-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
                >
                  <Wrench className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.heroTechnicianBookBtn}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 relative rounded-3xl overflow-hidden border border-slate-200/80 bg-slate-900 min-h-[240px] sm:min-h-[300px] lg:min-h-[320px] shadow-[0_24px_54px_-18px_rgba(15,23,42,0.3)]">
          {!imgError ? (
            <img
              src="/assets/aistudio/file_0000000005288211afd95a4848ce352a_4e5e606f.png"
              alt="Sspot Courier delivery partner and home service technician in red uniform with scooter in Hyderabad"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover object-[55%_center] lg:absolute lg:inset-0"
            />
          ) : (
            <div className="w-full h-full min-h-[260px] bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-6">
              <div className="text-center text-white">
                <Wrench className="w-10 h-10 mx-auto mb-2 opacity-80" />
                <p className="text-sm font-semibold">{t.brand}</p>
                <p className="text-xs text-sky-200 mt-1">{t.cityTag}</p>
              </div>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent pointer-events-none" />
          <div className="absolute bottom-3.5 left-3.5 right-3.5 rounded-2xl bg-slate-950/60 backdrop-blur-md border border-white/15 px-4 py-3 text-white">
            <p className="text-[11px] font-semibold text-sky-300">{t.cityTag}</p>
            <p className="text-sm font-bold mt-0.5">
              {lang === 'te'
                ? 'సేమ్-డే పార్సల్ డెలివరీ · వెరిఫైడ్ టెక్నీషియన్లు'
                : 'Same-Day Parcel Delivery · Verified Technicians'}
            </p>
          </div>
        </div>
      </section>

      {/* 2. Second Section: White Card with Blue & Orange Delivery Scooters Banner */}
      <section
        aria-label="S Spot Courier Hero Banner"
        className="rounded-3xl overflow-hidden bg-white border border-slate-200/80 shadow-[0_20px_50px_-18px_rgba(15,23,42,0.16)]"
      >
        <div className="relative w-full bg-gradient-to-b from-[#d9ecff] via-[#ecf6ff] to-white overflow-hidden">
          <img
            src="/assets/aistudio/1796373661989_e2b78981.png"
            alt="S Spot Courier blue and orange delivery scooters with parcel boxes"
            referrerPolicy="no-referrer"
            className="w-full h-[185px] sm:h-[250px] md:h-[290px] object-contain object-center mx-auto block"
          />
        </div>
        <div className="px-5 pb-5 pt-1 sm:px-7 sm:pb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 bg-white">
          <div className="min-w-0">
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#2563EB]">
              S Spot Courier · Hyderabad
            </p>
            <h2 className="text-base sm:text-xl font-extrabold tracking-tight text-slate-900 mt-0.5">
              {lang === 'te'
                ? 'తక్షణ స్పాట్ కొరియర్ & పార్సల్ డెలివరీ (₹30 నుండి)'
                : 'Instant Spot Courier & Parcel Delivery (From ₹30)'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => handleSelectHubOption('SpotDelivery')}
            className="min-h-[46px] px-5 py-2.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 shadow-[0_10px_24px_-8px_rgba(37,99,235,0.55)] cursor-pointer tap-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
          >
            <Package className="w-4 h-4 shrink-0" />
            <span>
              {lang === 'te' ? 'S Spot Courier బుక్ చేయండి' : 'S Spot Courier'}
            </span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>
      </section>

      {/* Priority Services Bento Hub */}
      <section aria-labelledby="sspart-hub-heading" className="space-y-7">
        <h2
          id="sspart-hub-heading"
          className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900"
        >
          {t.sspartCourierServicesTitle}
        </h2>

        {/* 1. Delivery & Courier Services */}
        <div id="delivery-courier-services" className="space-y-5 scroll-mt-20">
          <div className="flex items-center gap-2.5 text-base sm:text-lg font-bold text-slate-900">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
              <Package className="w-4.5 h-4.5" />
            </div>
            <h3>{t.deliveryCourierSectionTitle}</h3>
          </div>

          {/* Side-by-side Bento Quick Service Cards */}
          <div className="grid grid-cols-2 gap-3.5 sm:gap-4">
            <button
              type="button"
              onClick={() => handleSelectHubOption('Courier')}
              className="text-left bento-card bento-card-interactive p-4 sm:p-5 hover:border-blue-300 cursor-pointer tap-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <div className="w-11 h-11 bg-gradient-to-br from-[#2563EB] to-indigo-600 rounded-2xl flex items-center justify-center text-white mb-3 shadow-[0_8px_18px_-6px_rgba(37,99,235,0.5)]">
                <Package className="w-5 h-5" />
              </div>
              <div className="font-bold text-sm sm:text-base text-slate-900 leading-snug">
                {lang === 'te' ? 'S Spot Courier · పార్సల్' : 'S Spot Courier'}
              </div>
              <div className="text-[11px] sm:text-xs text-slate-500 mt-1">
                {lang === 'te' ? 'లైవ్ మ్యాప్‌తో తక్షణ డెలివరీ' : 'Instant delivery with live map'}
              </div>
            </button>

            <a
              href="https://play.google.com/store/apps/details?id=com.ridego.passenger"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onNotify?.('Instant Spot Delivery & RideGo Mobility')}
              className="block text-left rounded-3xl bg-gradient-to-br from-[#FFFBEB] via-[#FEF9C3]/40 to-white border-2 border-[#facc15] p-4 sm:p-5 shadow-[0_8px_26px_-8px_rgba(234,179,8,0.24)] hover:shadow-[0_18px_36px_-12px_rgba(234,179,8,0.34)] hover:-translate-y-0.5 cursor-pointer tap-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15]"
            >
              <div className="w-11 h-11 bg-white border-2 border-[#facc15] rounded-2xl flex items-center justify-center mb-3 shadow-2xs">
                <span className="font-black text-[10px] text-slate-900 leading-none">
                  Ride<span className="text-[#eab308]">Go</span>
                </span>
              </div>
              <div className="font-extrabold text-[13px] sm:text-base text-slate-900 leading-tight">
                Instant Spot Delivery
                <br />
                &amp; RideGo Mobility
              </div>
              <div className="text-[11px] sm:text-xs text-amber-900/80 font-medium mt-1">
                {lang === 'te' ? 'యాప్ ఓపెన్ చేయండి ↗' : 'Tap to open app ↗'}
              </div>
            </a>
          </div>

          {/* Courier & Parcel Booking Bento Card */}
          <div className="bento-card p-5 sm:p-7 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-12 h-12 bg-blue-50 text-[#2563EB] border border-blue-200/80 rounded-2xl flex items-center justify-center shrink-0">
                  <Package className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-base sm:text-lg font-bold text-slate-900">
                    {t.courierBookingCardTitle}
                  </h4>
                  <p className="text-xs sm:text-sm text-slate-600 mt-0.5 leading-relaxed">
                    {t.courierBookingCardDesc}
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-[#2563EB] whitespace-nowrap shrink-0">
                {lang === 'te' ? 'బుకింగ్' : 'Booking'}
              </span>
            </div>

            <div className="p-4 sm:p-5 bg-slate-50/90 rounded-2xl border border-slate-200/70">
              <div className="flex justify-between items-center gap-2 mb-1.5">
                <span className="font-bold text-slate-900 text-sm sm:text-base">
                  {t.sameDayCardTitle}
                </span>
                <span className="text-sm font-mono font-extrabold tabular-nums text-emerald-700 shrink-0">
                  ₹30+
                </span>
              </div>
              <p className="text-xs text-slate-600 mb-3 leading-relaxed">
                {t.sameDayCardDesc}
              </p>

              <div className="space-y-2 text-xs text-slate-700 border-t border-slate-200/80 pt-3">
                <div className="flex justify-between items-center gap-2">
                  <span>{t.sameDayMinChargeLabel}</span>
                  <span className="font-mono font-bold tabular-nums text-slate-900">
                    ₹30
                  </span>
                </div>
                <div className="flex justify-between items-center gap-2">
                  <span>{t.sameDayExtraChargeLabel}</span>
                  <span className="font-mono font-bold tabular-nums text-slate-900">
                    {t.sameDayExtraRateValue}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
                <CreditCard className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>{t.sameDayPaymentSupported}</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onNotify?.(
                    `${t.sameDayCardTitle} ${t.serviceSelectedToastSuffix}`
                  );
                  onSelectService(courierService, undefined, {
                    courierMode: 'SameDayDelivery',
                  });
                }}
                className="w-full sm:w-auto min-h-[46px] px-6 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-bold text-xs sm:text-sm rounded-2xl shadow-[0_10px_24px_-8px_rgba(37,99,235,0.55)] inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer tap-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <span>
                  {lang === 'te' ? 'సేమ్ డే డెలివరీ బుక్ చేయండి' : 'Book Same Day Delivery'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Sspart Services & Courier Bento Catalog */}
          <div
            id="services-catalog"
            aria-labelledby="services-heading"
            className="scroll-mt-20 pt-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
              <h2 id="services-heading" className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900">
                {t.availableServices}
              </h2>

              <div
                className="inline-flex items-center gap-1 p-1.5 bg-slate-200/70 backdrop-blur-md border border-slate-200/80 rounded-2xl self-start sm:self-auto"
                role="tablist"
                aria-label={t.availableServices}
              >
                <button
                  type="button"
                  onClick={() => {
                    setFilter('all');
                    setHighlightTechnicians(false);
                  }}
                  className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer tap-spring ${
                    filter === 'all'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.filterAll}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilter('courier');
                    setHighlightTechnicians(false);
                    onOpenCourierFlow();
                  }}
                  className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer tap-spring ${
                    filter === 'courier'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.filterCourier}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilter('service');
                    setHighlightTechnicians(false);
                  }}
                  className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer tap-spring ${
                    filter === 'service'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.filterServices}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {filteredServices.map((service) => {
                const isCourier = service.type === 'courier';
                const isHighlighted = highlightTechnicians && !isCourier;

                return (
                  <button
                    key={service.id}
                    type="button"
                    onClick={() =>
                      isCourier ? onOpenCourierFlow() : onSelectService(service)
                    }
                    className={`group text-left bento-card bento-card-interactive p-5 sm:p-6 cursor-pointer tap-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] flex flex-col justify-between ${
                      isHighlighted
                        ? 'border-orange-400 ring-2 ring-orange-200/80'
                        : 'hover:border-blue-300/80'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div
                          className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                            isCourier
                              ? 'bg-blue-50 text-[#2563EB] border border-blue-200/80'
                              : 'bg-orange-50 text-[#EA580C] border border-orange-200/80'
                          }`}
                        >
                          <ServiceIcon serviceId={service.id} className="w-6 h-6" />
                        </div>
                        <span className="text-xs font-medium text-slate-500">
                          {lang === 'te' ? service.etaTe : service.etaEn}
                        </span>
                      </div>

                      <h3 className="mt-4 text-base font-bold text-slate-900 group-hover:text-[#2563EB] transition-colors">
                        {lang === 'te' ? service.te : service.en}
                      </h3>
                      <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {lang === 'te' ? service.descTe : service.descEn}
                      </p>
                    </div>

                    <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-bold font-mono tabular-nums ${
                          isCourier ? 'text-[#2563EB]' : 'text-emerald-700'
                        }`}
                      >
                        {isCourier ? t.courierLabel : t.regChargeLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] group-hover:translate-x-0.5 transition-transform whitespace-nowrap shrink-0">
                        {t.bookNow}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSelectHubOption('DeliveryBoy')}
            className="group w-full text-left rounded-3xl bg-gradient-to-r from-[#0F172A] to-[#1E293B] text-white p-5 sm:p-6 shadow-[0_16px_38px_-14px_rgba(15,23,42,0.45)] hover:-translate-y-0.5 transition-all duration-150 cursor-pointer tap-spring focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 flex items-center justify-between gap-4"
          >
            <div className="flex items-start gap-4 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-blue-400/30 text-sky-300 flex items-center justify-center shrink-0">
                <Navigation className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-base font-bold text-white group-hover:text-sky-300 transition-colors">
                  {t.deliveryTrackingCardTitle}
                </h4>
                <p className="text-xs sm:text-sm text-slate-300 mt-1 leading-relaxed">
                  {t.deliveryTrackingCardDesc}
                </p>
              </div>
            </div>
            <ArrowRight className="w-5 h-5 text-sky-300 shrink-0 group-hover:translate-x-1 transition-transform" />
          </button>
        </div>

        {/* Pricing & Rates Bento Summary */}
        <div className="bento-card p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/75">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">
                  {t.courierRuleTitle}
                </span>
                <span className="font-mono text-sm font-extrabold tabular-nums text-[#2563EB]">
                  ₹30+
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                {t.courierRuleDesc}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/75">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900">
                  {t.homeServiceRuleTitle}
                </span>
                <span className="font-mono text-sm font-extrabold tabular-nums text-[#EA580C]">
                  ₹199
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                {t.homeServiceRuleDesc}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200/80 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-950 leading-relaxed">
              <strong className="font-semibold">{t.noteBannerPrefix}</strong>{' '}
              {t.noteBannerBody}
            </p>
          </div>
        </div>

        <TechnicianDisclaimerCard lang={lang} />
      </section>

      {/* Courier Safety Policy & Restricted Items */}
      <SafetyPolicyCard lang={lang} />

      {/* Customer Care Direct Helpline */}
      <section className="bento-card p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {t.careDirectHelpLabel}
          </p>
          <p className="text-base sm:text-lg font-extrabold text-slate-900 mt-0.5">
            {t.careCallLabel}:{' '}
            <span className="font-mono tabular-nums text-[#2563EB]">
              {CUSTOMER_CARE_PHONE}
            </span>
          </p>
        </div>

        <a
          href={`tel:${CUSTOMER_CARE_PHONE}`}
          className="min-h-[46px] px-6 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shadow-[0_10px_22px_-8px_rgba(5,150,105,0.5)] whitespace-nowrap shrink-0 tap-spring"
        >
          <Phone className="w-4 h-4" />
          <span>
            {t.careCallLabel}: {CUSTOMER_CARE_PHONE}
          </span>
        </a>
      </section>
    </div>
  );
}
