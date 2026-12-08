import { ArrowLeft, ArrowRight, Wrench } from 'lucide-react';
import { Language, ServiceItem } from '../types';
import { SERVICES_LIST, TRANSLATIONS } from '../data/sspartData';
import { ServiceIcon } from './ServiceIcon';
import { SspartLogo } from './SspartLogo';
import { TechnicianDisclaimerCard } from './TechnicianDisclaimerCard';

interface TechniciansViewProps {
  lang: Language;
  onSelectService: (service: ServiceItem) => void;
  onBackToHome: () => void;
}

const TECHNICIAN_DISPLAY_ORDER = [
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

export function TechniciansView({
  lang,
  onSelectService,
  onBackToHome,
}: TechniciansViewProps) {
  const t = TRANSLATIONS[lang];

  const technicianServices = SERVICES_LIST.filter(
    (s) => s.type === 'service'
  ).sort((a, b) => {
    const idxA = TECHNICIAN_DISPLAY_ORDER.indexOf(a.id);
    const idxB = TECHNICIAN_DISPLAY_ORDER.indexOf(b.id);
    return (idxA === -1 ? 999 : idxA) - (idxB === -1 ? 999 : idxB);
  });

  return (
    <div id="technicians-page" className="space-y-6 sm:space-y-7">
      <div className="bento-card p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="relative shrink-0">
            <div className="w-12 h-12 rounded-2xl bg-orange-50 text-[#EA580C] border border-orange-200/80 flex items-center justify-center">
              <Wrench className="w-6 h-6" strokeWidth={2.1} />
            </div>
            <SspartLogo className="w-5 h-5 ring-2 ring-white absolute -bottom-1 -right-1 shadow-xs" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold text-[#1D6FB8]">
              S Spot Courier · sspartcourier.online
            </p>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
              {lang === 'te' ? 'టెక్నీషియన్లు (Technicians)' : 'Home & Professional Technicians'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {lang === 'te'
                ? 'మీ ఇంటి వద్దకే వచ్చే వెరిఫైడ్ టెక్నీషియన్లు · విజిటింగ్ ఛార్జ్: ₹199'
                : 'Verified doorstep technicians across Hyderabad · Visiting Charge: ₹199'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBackToHome}
          className="min-h-[44px] px-4 py-2 rounded-2xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs sm:text-sm font-semibold text-slate-700 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer tap-spring"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          <span>{t.navHome}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {technicianServices.map((service) => (
          <button
            key={service.id}
            type="button"
            onClick={() => onSelectService(service)}
            className="group text-left bento-card bento-card-interactive p-5 sm:p-6 hover:border-orange-300/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] flex flex-col justify-between cursor-pointer tap-spring"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="w-12 h-12 rounded-2xl bg-orange-50 text-[#EA580C] border border-orange-200/80 flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105">
                  <ServiceIcon serviceId={service.id} className="w-6 h-6" />
                </div>
                <span className="text-xs font-medium text-slate-500">
                  {lang === 'te' ? service.etaTe : service.etaEn}
                </span>
              </div>

              <h2 className="mt-4 text-base font-bold text-slate-900 group-hover:text-[#EA580C] transition-colors">
                {lang === 'te' ? service.te : service.en}
              </h2>
              <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                {lang === 'te' ? service.descTe : service.descEn}
              </p>
            </div>

            <div className="mt-5 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
              <span className="text-xs font-bold font-mono tabular-nums text-emerald-700">
                {t.regChargeLabel}
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] group-hover:translate-x-0.5 transition-transform whitespace-nowrap shrink-0">
                {t.bookNow}
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </button>
        ))}
      </div>

      <TechnicianDisclaimerCard lang={lang} />
    </div>
  );
}
