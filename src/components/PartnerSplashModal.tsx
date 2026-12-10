import { useEffect, useState } from 'react';
import { ArrowRight, Bike, Languages, X } from 'lucide-react';
import { PARTNER_TRANSLATIONS } from '../data/sspartData';
import type { Language } from '../types';
import { SSPART_LOGO_URL } from './SspartLogo';

interface PartnerSplashModalProps {
  open: boolean;
  lang: Language;
  isPartnerLoggedIn: boolean;
  onToggleLang: () => void;
  onClose: () => void;
}

export function PartnerSplashModal({
  open,
  lang,
  isPartnerLoggedIn,
  onToggleLang,
  onClose,
}: PartnerSplashModalProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const t = PARTNER_TRANSLATIONS[lang];

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="partner-splash-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-md animate-[splashBackdropIn_200ms_ease-out]"
    >
      {/* Subtle Glowing Brand Border (Orange + Navy-Blue) */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[420px] rounded-[30px] p-[1.5px] bg-gradient-to-br from-[#fb923c]/85 via-[#1D6FB8]/75 to-[#EA580C]/85 shadow-[0_24px_80px_-14px_rgba(234,88,12,0.38),0_12px_40px_-10px_rgba(29,111,184,0.48)] animate-[splashCardIn_300ms_cubic-bezier(0.16,1,0.3,1)]"
      >
        <div className="relative overflow-hidden rounded-[28.5px] bg-gradient-to-b from-slate-950/95 via-[#0f172a]/95 to-[#0b1530]/95 backdrop-blur-2xl px-6 pt-16 pb-7 sm:px-8 sm:pt-18 sm:pb-8 text-center text-white">
          {/* Ambient Brand Glows */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 -right-16 w-56 h-56 rounded-full bg-[#EA580C]/20 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-20 -left-16 w-56 h-56 rounded-full bg-[#1D6FB8]/25 blur-3xl"
          />

          {/* Top Controls inside Modal: Language Toggle (left) & Close Button (right) */}
          <button
            type="button"
            onClick={onToggleLang}
            className="absolute top-3.5 left-3.5 z-20 min-h-[40px] px-3.5 rounded-full bg-white/10 hover:bg-white/15 active:scale-95 border border-white/15 text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 transition-all duration-150 whitespace-nowrap cursor-pointer"
          >
            <Languages className="w-3.5 h-3.5 text-[#fb923c] shrink-0" />
            <span>{t.langToggle}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'te' ? 'మూసివేయండి' : 'Close welcome popup'}
            className="absolute top-3.5 right-3.5 z-20 min-h-[44px] min-w-[44px] rounded-full bg-white/10 hover:bg-white/20 active:scale-95 border border-white/15 text-slate-200 hover:text-white inline-flex items-center justify-center transition-all duration-150 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Center Mascot Badge Showcase */}
          <div className="relative z-10 flex flex-col items-center">
            <div className="relative mb-6">
              {/* Soft Pulsing Aura */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-4 rounded-full bg-gradient-to-tr from-[#EA580C]/45 via-[#fb923c]/25 to-[#1D6FB8]/45 blur-xl animate-[mascotGlowPulse_3s_ease-in-out_infinite]"
              />

              {/* Circular Floating Mascot Frame */}
              <div className="relative w-40 h-40 sm:w-44 sm:h-44 rounded-full p-1.5 bg-gradient-to-br from-[#fb923c] via-white/30 to-[#1D6FB8] shadow-[0_14px_40px_-8px_rgba(234,88,12,0.5)] animate-[mascotFloat_3.6s_ease-in-out_infinite]">
                <div className="w-full h-full rounded-full bg-white p-1 overflow-hidden flex items-center justify-center">
                  {imgFailed ? (
                    <div className="w-full h-full rounded-full bg-slate-900 flex flex-col items-center justify-center text-white gap-1">
                      <Bike className="w-10 h-10 text-[#fb923c]" />
                      <span className="text-xs font-bold">{t.appShortName}</span>
                    </div>
                  ) : (
                    <img
                      src={SSPART_LOGO_URL}
                      alt={t.splashTitle}
                      referrerPolicy="no-referrer"
                      loading="eager"
                      decoding="async"
                      onError={() => setImgFailed(true)}
                      className="w-full h-full rounded-full object-contain select-none"
                    />
                  )}
                </div>
              </div>
            </div>

            {/* Clean Bilingual Typography */}
            <div className="space-y-2.5">
              <h2
                id="partner-splash-title"
                className="text-2xl sm:text-[26px] font-extrabold tracking-tight text-white leading-tight text-balance"
              >
                {t.splashTitle}
              </h2>
              <p className="text-sm text-slate-300/95 leading-relaxed max-w-xs mx-auto">
                {t.splashSubtitle}
              </p>
            </div>

            {/* Primary CTA Button */}
            <div className="w-full pt-6">
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[52px] px-5 rounded-2xl bg-gradient-to-r from-[#EA580C] via-[#f97316] to-[#1D6FB8] hover:brightness-110 active:scale-[0.985] text-white font-bold text-sm sm:text-base shadow-[0_14px_32px_-8px_rgba(234,88,12,0.5)] transition-all duration-150 inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <span>
                  {isPartnerLoggedIn
                    ? t.splashDashboardBtn
                    : t.splashActionBtn}
                </span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
