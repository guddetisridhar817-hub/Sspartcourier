import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { Language } from '../types';
import { TRANSLATIONS } from '../data/sspartData';

interface TechnicianDisclaimerCardProps {
  lang: Language;
  compact?: boolean;
}

export function TechnicianDisclaimerCard({
  lang,
  compact = false,
}: TechnicianDisclaimerCardProps) {
  const t = TRANSLATIONS[lang];

  return (
    <section
      aria-label={t.techTermsTitle}
      className={`rounded-2xl border border-amber-200 bg-amber-50/70 ${
        compact ? 'p-3.5 sm:p-4 space-y-3' : 'p-5 sm:p-6 space-y-4'
      }`}
    >
      <div className="flex items-start gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-white border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
          <ShieldAlert className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-xs sm:text-sm font-bold text-amber-950">
            {t.techTermsTitle}
          </h3>
          <p className="text-[11px] font-medium text-amber-800">
            {t.techTermsKicker}
          </p>
        </div>
      </div>

      <div className="space-y-3">
        <div className="p-3 rounded-xl bg-white border border-amber-200/80 space-y-1">
          <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span>1. {t.techPlatformRoleTitle}</span>
          </p>
          {lang === 'te' && (
            <p className="text-xs text-slate-800 leading-relaxed">
              {t.techPlatformRoleTe}
            </p>
          )}
          <p className="text-xs text-slate-600 leading-relaxed">
            {t.techPlatformRoleEn}
          </p>
        </div>

        <div className="p-3 rounded-xl bg-white border border-amber-200/80 space-y-1">
          <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
            <span>2. {t.techCustomerLiabilityTitle}</span>
          </p>
          {lang === 'te' && (
            <p className="text-xs text-slate-800 leading-relaxed">
              {t.techCustomerLiabilityTe}
            </p>
          )}
          <p className="text-xs text-slate-600 leading-relaxed">
            {t.techCustomerLiabilityEn}
          </p>
        </div>
      </div>
    </section>
  );
}
