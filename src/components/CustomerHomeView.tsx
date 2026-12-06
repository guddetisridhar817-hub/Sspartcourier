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
import { HyderabadRouteMap } from './HyderabadRouteMap';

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
  onNotify?: (message: string) => void;
  onOpenMyBookings?: () => void;
}

export function CustomerHomeView({
  lang,
  onSelectService,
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
  const technicianDisplayOrder = [
    'physio',
    'beauty',
    'elec',
    'plumb',
    'ac',
    'carp',
    'wash',
    'dryclean',
    'tuition',
    'carwash',
    'earthmoving',
    'welding',
    'carmech',
    'cctv',
    'driver',
  ];
  const professionalServices = SERVICES_LIST.filter(
    (s) => s.type === 'service'
  ).sort((a, b) => {
    const idxA = technicianDisplayOrder.indexOf(a.id);
    const idxB = technicianDisplayOrder.indexOf(b.id);
    return (idxA === -1 ? 999 : idxA) - (idxB === -1 ? 999 : idxB);
  });

  const scrollToElement = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleSelectHubOption = (
    option: 'Courier' | 'SpotDelivery' | 'DeliveryBoy' | 'AllTechnicians'
  ) => {
    if (option === 'Courier') {
      onNotify?.(`${t.courierBookingCardTitle} ${t.serviceSelectedToastSuffix}`);
      onSelectService(courierService, undefined, { courierMode: 'Courier' });
      return;
    }

    if (option === 'SpotDelivery') {
      onNotify?.(`${t.spotDeliveryCardTitle} ${t.serviceSelectedToastSuffix}`);
      onSelectService(courierService, undefined, { courierMode: 'SpotDelivery' });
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
    <div className="space-y-8">
      {/* Hero Section: Desktop 2-column split with stretched image height */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 sm:p-7 flex flex-col justify-center">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-indigo-700 mb-3">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span>{t.cityTag}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 text-balance leading-tight">
              {t.heroTitle}
            </h1>

            <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              {t.heroDesc}
            </p>

            {/* Customer Care direct call banner directly under main hero headline */}
            <div className="mt-5 p-3 sm:p-3.5 bg-blue-50 border border-blue-200 rounded-xl flex flex-col gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-white border border-blue-200 text-[#1D6FB8] flex items-center justify-center shrink-0">
                  <Headphones className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs text-slate-600 font-semibold leading-snug">
                    {t.heroCareSub}
                  </p>
                  <p className="text-sm font-bold text-blue-950 leading-snug">
                    {t.heroCareTitle}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 w-full">
                <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 w-full">
                  <a
                    href={`tel:${CUSTOMER_CARE_PHONE}`}
                    className="min-h-[42px] px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold font-mono tabular-nums text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span>{CUSTOMER_CARE_PHONE}</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => scrollToElement('delivery-courier-services')}
                    className="min-h-[42px] px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors text-center sm:flex-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
                  >
                    <Package className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.heroCourierBookBtn}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => scrollToElement('technicians-section')}
                  className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#c2410c] text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 transition-colors text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
                >
                  <Wrench className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.heroTechnicianBookBtn}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 min-h-[220px] sm:min-h-[280px] lg:min-h-[300px]">
          {!imgError ? (
            <img
              src="/assets/aistudio/file_0000000005288211afd95a4848ce352a_4e5e606f.png"
              alt="Sspot Courier delivery partner and home service technician in red uniform with scooter in Hyderabad"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover object-[55%_center] lg:absolute lg:inset-0"
            />
          ) : (
            <div className="w-full h-full min-h-[240px] bg-gradient-to-br from-indigo-900 via-indigo-800 to-slate-900 flex items-center justify-center p-6">
              <div className="text-center text-white">
                <Wrench className="w-10 h-10 mx-auto mb-2 opacity-80" />
                <p className="text-sm font-semibold">{t.brand}</p>
                <p className="text-xs text-indigo-200 mt-1">{t.cityTag}</p>
              </div>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-900/20 to-transparent pointer-events-none" />
          <div className="absolute bottom-4 left-4 right-4 text-white">
            <p className="text-xs font-medium text-indigo-200">{t.cityTag}</p>
            <p className="text-sm font-semibold mt-0.5">
              {lang === 'te'
                ? 'సేమ్-డే పార్సల్ డెలివరీ · వెరిఫైడ్ టెక్నీషియన్లు'
                : 'Same-Day Parcel Delivery · Verified Technicians'}
            </p>
          </div>
        </div>
      </section>

      {/* Priority Services Hub: 1. Delivery & Courier (Top 3), 2. All Technician Services (Unified Below) */}
      <section aria-labelledby="sspart-hub-heading" className="space-y-6">
        <h2
          id="sspart-hub-heading"
          className="text-xl sm:text-2xl font-bold text-[#1D6FB8]"
        >
          {t.sspartCourierServicesTitle}
        </h2>

        {/* 1. Delivery & Courier Services (Top) */}
        <div id="delivery-courier-services" className="space-y-3 scroll-mt-20">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Package className="w-5 h-5 text-[#1D6FB8] shrink-0" />
            <h3>{t.deliveryCourierSectionTitle}</h3>
          </div>

          {/* Side-by-side Quick Service Cards: Courier & Parcel + RideGo Mobility */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => handleSelectHubOption('Courier')}
              className="text-left bg-white hover:border-blue-300 border border-slate-200 rounded-2xl p-3.5 sm:p-4 shadow-xs hover:shadow-md transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D6FB8]"
            >
              <div className="w-10 h-10 bg-blue-50 border border-blue-100 rounded-xl flex items-center justify-center text-[#2563eb] mb-2.5">
                <Package className="w-5 h-5" />
              </div>
              <div className="font-bold text-sm text-slate-900 leading-snug">
                {lang === 'te' ? 'కొరియర్ & పార్సల్' : 'Courier & Parcel'}
              </div>
              <div className="text-[11px] sm:text-xs text-slate-600 mt-1">
                {lang === 'te' ? 'వేగవంతమైన డోర్‌స్టెప్ డెలివరీ' : 'Fast doorstep delivery'}
              </div>
            </button>

            <a
              href="https://play.google.com/store/apps/details?id=com.ridego.passenger"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onNotify?.('Instant Spot Delivery & RideGo Mobility')}
              className="block text-left bg-[#fffdf5] hover:bg-amber-50/90 border-2 border-[#facc15] rounded-2xl p-3.5 sm:p-4 shadow-xs hover:shadow-md transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#facc15]"
            >
              <div className="w-10 h-10 bg-white border-2 border-[#facc15] rounded-xl flex items-center justify-center mb-2.5">
                <span className="font-black text-[10px] text-slate-900 leading-none">
                  Ride<span className="text-[#facc15]">Go</span>
                </span>
              </div>
              <div className="font-extrabold text-[13px] sm:text-sm text-slate-800 leading-tight">
                Instant Spot Delivery
                <br />
                &amp; RideGo Mobility
              </div>
              <div className="text-[11px] sm:text-xs text-slate-600 mt-1">
                {lang === 'te' ? 'యాప్ ఓపెన్ చేయండి ↗' : 'Tap to open app ↗'}
              </div>
            </a>
          </div>

          {/* 1. Courier & Parcel Booking (With Same Day Delivery Sub-option & Rate Card) */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <div className="p-3 bg-blue-50 text-[#1D6FB8] border border-blue-200 rounded-xl shrink-0">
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
              <span className="text-xs font-semibold px-2.5 py-1 bg-blue-50 border border-blue-200 text-[#1D6FB8] rounded-lg whitespace-nowrap shrink-0">
                {lang === 'te' ? 'బుకింగ్' : 'Booking'}
              </span>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
              <div className="flex justify-between items-center gap-2 mb-1.5">
                <span className="font-bold text-slate-900 text-sm sm:text-base">
                  {t.sameDayCardTitle}
                </span>
                <span className="text-xs font-mono font-bold tabular-nums px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-lg shrink-0">
                  ₹30+
                </span>
              </div>
              <p className="text-xs text-slate-600 mb-3 leading-relaxed">
                {t.sameDayCardDesc}
              </p>

              <div className="space-y-1.5 text-xs text-slate-700 border-t border-slate-200 pt-2.5">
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
                <CreditCard className="h-4 w-4 text-indigo-600 shrink-0" />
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
                className="w-full sm:w-auto min-h-[42px] px-5 py-2.5 bg-[#1D6FB8] hover:bg-[#1557b0] text-white font-semibold text-xs sm:text-sm rounded-xl transition-colors shadow-xs inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D6FB8]"
              >
                <span>
                  {lang === 'te' ? 'సేమ్ డే డెలివరీ బుక్ చేయండి' : 'Book Same Day Delivery'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* 2. Instant Spot Delivery with Live GPS & Interactive OpenStreetMap */}
          <HyderabadRouteMap
            lang={lang}
            onNotify={onNotify}
            onBookCourierRoute={(route) =>
              onSelectService(courierService, route.distanceKm, {
                pickupLabel: route.pickupLabel,
                dropLabel: route.dropLabel,
                pickupCoord: route.pickupCoord,
                dropCoord: route.dropCoord,
                courierMode: route.courierMode,
              })
            }
          />

          {/* Sspart Services & Courier Catalog */}
          <div
            id="services-catalog"
            aria-labelledby="services-heading"
            className="scroll-mt-20 pt-2"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <h2 id="services-heading" className="text-lg sm:text-xl font-bold text-slate-900">
                {t.availableServices}
              </h2>

              <div
                className="inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-xl self-start sm:self-auto"
                role="tablist"
                aria-label={t.availableServices}
              >
                <button
                  type="button"
                  onClick={() => {
                    setFilter('all');
                    setHighlightTechnicians(false);
                  }}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    filter === 'all'
                      ? 'bg-white text-slate-900 shadow-xs'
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
                  }}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    filter === 'courier'
                      ? 'bg-white text-slate-900 shadow-xs'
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
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    filter === 'service'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.filterServices}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredServices.map((service) => {
                const isCourier = service.type === 'courier';
                const isHighlighted = highlightTechnicians && !isCourier;

                return (
                  <button
                    key={service.id}
                    type="button"
                    onClick={() => onSelectService(service)}
                    className={`group text-left bg-white rounded-2xl p-5 transition-all duration-150 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 flex flex-col justify-between ${
                      isHighlighted
                        ? 'border border-orange-400 ring-2 ring-orange-200'
                        : 'border border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div
                          className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                            isCourier
                              ? 'bg-blue-50 text-[#1D6FB8] border border-blue-200'
                              : 'bg-orange-50 text-[#EA580C] border border-orange-200'
                          }`}
                        >
                          <ServiceIcon serviceId={service.id} className="w-6 h-6" />
                        </div>
                        <span className="text-xs font-medium text-slate-500">
                          {lang === 'te' ? service.etaTe : service.etaEn}
                        </span>
                      </div>

                      <h3 className="mt-4 text-base font-bold text-slate-900 group-hover:text-indigo-700 transition-colors">
                        {lang === 'te' ? service.te : service.en}
                      </h3>
                      <p className="mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {lang === 'te' ? service.descTe : service.descEn}
                      </p>
                    </div>

                    <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-semibold font-mono tabular-nums ${
                          isCourier ? 'text-[#1D6FB8]' : 'text-emerald-700'
                        }`}
                      >
                        {isCourier ? t.courierLabel : t.regChargeLabel}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 group-hover:translate-x-0.5 transition-transform whitespace-nowrap shrink-0">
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
            className="group w-full text-left bg-white border border-slate-200 hover:border-blue-300 rounded-2xl p-5 transition-all duration-150 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D6FB8] flex items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200 text-[#1D6FB8] flex items-center justify-center shrink-0">
                <Navigation className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-base font-bold text-[#1D6FB8] group-hover:text-[#1557b0] transition-colors">
                  {t.deliveryTrackingCardTitle}
                </h4>
                <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                  {t.deliveryTrackingCardDesc}
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#1D6FB8] shrink-0 group-hover:translate-x-0.5 transition-transform" />
          </button>
        </div>

        {/* Pricing & Rates Section (Directly below Delivery & Courier Services) */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  {t.courierRuleTitle}
                </span>
                <span className="font-mono text-sm font-bold tabular-nums text-[#1D6FB8]">
                  ₹30+
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {t.courierRuleDesc}
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">
                  {t.homeServiceRuleTitle}
                </span>
                <span className="font-mono text-sm font-bold tabular-nums text-[#EA580C]">
                  ₹199
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {t.homeServiceRuleDesc}
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-950 leading-relaxed">
              <strong className="font-semibold">{t.noteBannerPrefix}</strong>{' '}
              {t.noteBannerBody}
            </p>
          </div>
        </div>

        {/* 2. Technicians Section (QR shown inside booking flow after selecting Pay Online) */}
        <section
          id="technicians-section"
          className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-4 scroll-mt-20"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-orange-50 border border-orange-200 text-[#EA580C] flex items-center justify-center shrink-0">
                <Wrench className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  {lang === 'te' ? 'టెక్నీషియన్లు (Technicians)' : 'Technicians'}
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  {lang === 'te'
                    ? 'ప్రొఫెషనల్ హోమ్ సర్వీస్ టెక్నీషియన్లు · విజిటింగ్ ఛార్జ్ ₹199'
                    : 'Book professional home service technicians · Visiting Charge ₹199'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleSelectHubOption('AllTechnicians')}
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-orange-200 bg-orange-50 hover:bg-orange-100 text-xs font-semibold text-[#EA580C] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t.allTechniciansCardTitle}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {professionalServices.map((svc) => {
              const title = lang === 'te' ? svc.te : svc.en;
              return (
                <div
                  key={svc.id}
                  onClick={() => {
                    onNotify?.(`${title} ${t.serviceSelectedToastSuffix}`);
                    onSelectService(svc);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onNotify?.(`${title} ${t.serviceSelectedToastSuffix}`);
                      onSelectService(svc);
                    }
                  }}
                  className="p-3.5 sm:p-4 bg-white hover:bg-orange-50/40 rounded-xl border border-slate-200 hover:border-orange-300 flex items-center justify-between gap-3 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C]"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-200 text-[#EA580C] flex items-center justify-center shrink-0">
                      <ServiceIcon serviceId={svc.id} className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h4 className="font-bold text-slate-900 text-xs sm:text-sm leading-snug">
                        {title}
                      </h4>
                      <p className="text-[11px] sm:text-xs text-slate-600 mt-0.5 leading-relaxed">
                        {lang === 'te' ? svc.descTe : svc.descEn}
                      </p>
                      <p className="text-[11px] font-semibold font-mono tabular-nums text-emerald-700 mt-1">
                        {lang === 'te' ? 'విజిటింగ్ ఛార్జ్: ₹199' : 'Visiting Charge: ₹199'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNotify?.(`${title} ${t.serviceSelectedToastSuffix}`);
                      onSelectService(svc);
                    }}
                    className="min-h-[36px] px-3.5 py-1.5 bg-[#1D6FB8] hover:bg-[#1557b0] text-white font-semibold text-xs rounded-lg transition-colors whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
                  >
                    {lang === 'te' ? 'బుక్' : 'Book'}
                  </button>
                </div>
              );
            })}
          </div>

          <TechnicianDisclaimerCard lang={lang} />
        </section>
      </section>

      {/* Courier Safety Policy & Restricted Items */}
      <SafetyPolicyCard lang={lang} />

      {/* Customer Care Direct Helpline */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {t.careDirectHelpLabel}
          </p>
          <p className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
            {t.careCallLabel}:{' '}
            <span className="font-mono tabular-nums text-[#1D6FB8]">
              {CUSTOMER_CARE_PHONE}
            </span>
          </p>
        </div>

        <a
          href={`tel:${CUSTOMER_CARE_PHONE}`}
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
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
