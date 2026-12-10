import { Phone, ShieldCheck } from 'lucide-react';
import { CUSTOMER_CARE_PHONE } from '../data/sspartData';
import type { Language } from '../types';

interface SafetyPolicyCardProps {
  lang: Language;
}

export function SafetyPolicyCard({ lang }: SafetyPolicyCardProps) {
  const isTe = lang === 'te';

  const policies = isTe
    ? [
        'నిషేధిత వస్తువులు అనుమతించబడవు: నగదు, బంగారం/ఆభరణాలు, పేలుడు పదార్థాలు, మద్యం, అక్రమ లేదా ప్రమాదకర వస్తువుల డెలివరీ పూర్తిగా నిషేధించబడింది.',
        'పికప్ OTP ధృవీకరణ: పార్సెల్ హ్యాండ్‌ఓవర్ సమయంలో కస్టమర్ నుండి 4-అంకెల పికప్ OTP తప్పనిసరిగా ధృవీకరించాలి.',
        'రైడర్ భద్రత: బైక్ రైడర్లు తప్పనిసరిగా హెల్మెట్ ధరించి, హైదరాబాద్ ట్రాఫిక్ నియమాలను పాటిస్తూ సురక్షితంగా డెలివరీ చేయాలి.',
        'వెరిఫైడ్ పార్టనర్ ID: ప్రతి డెలివరీ పార్టనర్ SSP-ID మరియు ఫోన్ నంబర్ కస్టమర్ కేర్ ద్వారా ధృవీకరించబడతాయి.',
      ]
    : [
        'Prohibited items policy: Cash, jewelry, flammable/hazardous goods, alcohol, and illegal items are strictly prohibited.',
        'Pickup OTP verification: Riders must verify the 4-digit Pickup OTP with the sender at parcel handover.',
        'Rider road safety: Helmet usage, safe speed, and Hyderabad traffic compliance are mandatory on every trip.',
        'Verified Partner ID: Every active rider is registered with a verified SSP Partner ID and live GPS tracking.',
      ];

  return (
    <section
      aria-label={
        isTe ? 'సేఫ్టీ పాలసీ & మార్గదర్శకాలు' : 'Safety Policy & Guidelines'
      }
      className="bento-card p-5 sm:p-6 space-y-4"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200/80 text-emerald-700 flex items-center justify-center shrink-0">
          <ShieldCheck className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
            {isTe
              ? 'సేఫ్టీ పాలసీ & నిషేధిత వస్తువుల నియమాలు'
              : 'Safety Policy & Parcel Guidelines'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {isTe
              ? 'సురక్షిత పికప్, OTP ధృవీకరణ & 24/7 సపోర్ట్'
              : 'Safe handover, OTP verification & prohibited items'}
          </p>
        </div>
      </div>

      <ul className="space-y-2.5 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
        {policies.map((text, idx) => (
          <li key={idx} className="flex items-start gap-2.5">
            <span className="font-mono text-[11px] font-bold text-emerald-700 tabular-nums mt-0.5 shrink-0">
              0{idx + 1}.
            </span>
            <span>{text}</span>
          </li>
        ))}
      </ul>

      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-semibold text-slate-600">
          {isTe
            ? 'అత్యవసర సహాయం / సేఫ్టీ రిపోర్ట్:'
            : 'Emergency & Safety Support:'}
        </span>
        <a
          href={`tel:${CUSTOMER_CARE_PHONE}`}
          className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-mono text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="tabular-nums">{CUSTOMER_CARE_PHONE}</span>
        </a>
      </div>
    </section>
  );
}
