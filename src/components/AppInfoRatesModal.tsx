import { useEffect } from 'react';
import { Info, ShieldCheck, X } from 'lucide-react';
import { Language } from '../types';
import { TRANSLATIONS } from '../data/sspartData';
import { SafetyPolicyCard } from './SafetyPolicyCard';
import { TechnicianDisclaimerCard } from './TechnicianDisclaimerCard';

interface AppInfoRatesModalProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
}

export function AppInfoRatesModal({
  isOpen,
  lang,
  onClose,
}: AppInfoRatesModalProps) {
  const t = TRANSLATIONS[lang];

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'te' ? 'యాప్ సమాచారం & రేట్లు' : 'App Info & Rates'}
      onClick={onClose}
      className="fixed inset-0 z-[75] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-3xl bg-[#F8FAFC] rounded-t-3xl sm:rounded-3xl shadow-[0_30px_80px_-15px_rgba(15,23,42,0.55)] border border-slate-200/80 max-h-[92vh] sm:max-h-[88vh] flex flex-col overflow-hidden animate-[slideUpModal_0.22s_cubic-bezier(0.16,1,0.3,1)]"
      >
        {/* Top Midnight Navy Header */}
        <div className="bg-gradient-to-br from-[#0B1120] via-[#0F172A] to-[#172554] text-white px-4 sm:px-6 pt-3 pb-4 sm:py-5 shrink-0">
          <div
            aria-hidden="true"
            className="sm:hidden w-11 h-1.5 rounded-full bg-white/25 mx-auto mb-3"
          />

          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#2563EB] to-emerald-500 text-white flex items-center justify-center shrink-0 shadow-[0_8px_20px_-4px_rgba(37,99,235,0.6)]">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-xl font-extrabold tracking-tight text-white leading-tight">
                  {lang === 'te'
                    ? 'యాప్ సమాచారం & రేట్లు · App Info & Rates'
                    : 'App Info & Rates'}
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5 truncate">
                  {lang === 'te'
                    ? 'కొరియర్ రేట్లు · రిజిస్ట్రేషన్ ₹199 · టెక్నీషియన్ నిబంధనలు & సేఫ్టీ పాలసీ'
                    : 'Courier Rates · Home Service Registration · Terms & Safety Policy'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close App Info and Rates"
              className="min-w-[44px] min-h-[44px] rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer tap-spring"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-6">
          {/* Section 1: Courier & Spot Delivery Rates + Home Service Registration */}
          <section
            aria-label={
              lang === 'te'
                ? 'కొరియర్ & హోమ్ సర్వీస్ రేట్లు'
                : 'Courier & Home Service Rates'
            }
            className="bento-card p-5 sm:p-6 space-y-4"
          >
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
          </section>

          {/* Section 2: Home Technician Service Terms & Liability */}
          <TechnicianDisclaimerCard lang={lang} />

          {/* Section 3: Safety Policy */}
          <SafetyPolicyCard lang={lang} />
        </div>
      </div>
    </div>
  );
}
