import { Clock, ShieldCheck } from 'lucide-react';
import { Language } from '../types';
import { TRANSLATIONS } from '../data/sspartData';

interface SafetyPolicyCardProps {
  lang: Language;
}

export function SafetyPolicyCard({ lang }: SafetyPolicyCardProps) {
  const t = TRANSLATIONS[lang];

  const items = [
    {
      title: t.restrictedCashTitle,
      desc: t.restrictedCashDesc,
    },
    {
      title: t.restrictedAlcoholTitle,
      desc: t.restrictedAlcoholDesc,
    },
    {
      title: t.restrictedHazardousTitle,
      desc: t.restrictedHazardousDesc,
    },
  ];

  return (
    <section
      aria-labelledby="safety-policy-heading"
      className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-blue-50 border border-blue-200 text-[#1D6FB8] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2
              id="safety-policy-heading"
              className="text-lg font-bold text-slate-900"
            >
              {t.safetyPolicyTitle}
            </h2>
            <p className="text-xs font-medium text-slate-500">
              {t.safetyPolicyKicker}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
          <Clock className="w-3.5 h-3.5 text-[#1D6FB8] shrink-0" />
          <span>{t.verifiedAtPickupNote}</span>
        </div>
      </div>

      <div className="mt-4">
        <h3 className="text-sm sm:text-base font-bold text-[#1D6FB8] mb-3">
          {t.restrictedItemsHeading}
        </h3>

        <div className="divide-y divide-slate-100">
          {items.map((item) => (
            <div key={item.title} className="py-3.5 first:pt-1 last:pb-0">
              <p className="text-sm font-bold text-slate-900">{item.title}</p>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
