import { useCallback, useEffect, useRef, useState } from 'react';
import { Bike, ChevronLeft, ChevronRight } from 'lucide-react';
import dispatchEarnBanner from '../assets/images/sspot_dispatch_earn_banner_1796825838342.jpg';
import hyderabadRiderBanner from '../assets/images/sspot_hyderabad_rider_banner_1796825836870.jpg';
import type { Language } from '../types';

interface PromoSlide {
  id: string;
  imageSrc: string;
  titleEn: string;
  titleTe: string;
  subtitleEn: string;
  subtitleTe: string;
}

const PROMO_SLIDES: PromoSlide[] = [
  {
    id: 'hyderabad-rider',
    imageSrc: hyderabadRiderBanner,
    titleEn: 'S Spot Hyderabad Rider Network',
    titleTe: 'S Spot హైదరాబాద్ రైడర్ నెట్‌వర్క్',
    subtitleEn: 'Fast parcel dispatch across Charminar, HITEC City & all zones',
    subtitleTe: 'హైదరాబాద్ అంతటా వేగవంతమైన పార్సెల్ డెలివరీ ఆర్డర్లు',
  },
  {
    id: 'live-route-dispatch',
    imageSrc: dispatchEarnBanner,
    titleEn: 'Bike & Cycle Express Dispatch',
    titleTe: 'బైక్ & సైకిల్ ఎక్స్‌ప్రెస్ డిస్పాచ్',
    subtitleEn: 'Live GPS pins, instant ringtone alerts & turn-by-turn routes',
    subtitleTe: 'లైవ్ GPS పిన్స్, తక్షణ రింగ్‌టోన్ అలర్ట్స్ & రూట్ మ్యాప్స్',
  },
  {
    id: 'scooter-fleet',
    imageSrc: '/assets/aistudio/1796373661989_e2b78981.png',
    titleEn: 'Priority Same-Day Parcel Fleet',
    titleTe: 'సూపర్ ఫాస్ట్ సేమ్-డే పార్సెల్ ఫ్లీట్',
    subtitleEn: 'Zero wait time — accept nearby bookings and start earning',
    subtitleTe: 'సమీపంలోని బుకింగ్స్ వెంటనే యాక్సెప్ట్ చేసి డెలివరీ చేయండి',
  },
  {
    id: 'street-team',
    imageSrc: '/assets/aistudio/file_0000000005288211afd95a4848ce352a_4e5e606f.png',
    titleEn: 'Verified S Spot Courier Partners',
    titleTe: 'వెరిఫైడ్ S Spot కొరియర్ పార్ట్నర్స్',
    subtitleEn: 'Dedicated Hyderabad rider support · Care: 9491954341',
    subtitleTe: 'హైదరాబాద్ రైడర్ సపోర్ట్ · కస్టమర్ కేర్: 9491954341',
  },
];

interface PartnerPromoCarouselProps {
  lang: Language;
}

export function PartnerPromoCarousel({ lang }: PartnerPromoCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});
  const touchStartXRef = useRef<number | null>(null);

  const goNext = useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % PROMO_SLIDES.length);
  }, []);

  const goPrev = useCallback(() => {
    setActiveIndex(
      (prev) => (prev - 1 + PROMO_SLIDES.length) % PROMO_SLIDES.length
    );
  }, []);

  useEffect(() => {
    if (isPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(goNext, 4500);
    return () => window.clearInterval(timer);
  }, [isPaused, goNext]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
    setIsPaused(true);
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const startX = touchStartXRef.current;
    const endX = e.changedTouches[0]?.clientX ?? null;
    touchStartXRef.current = null;
    setIsPaused(false);
    if (startX === null || endX === null) return;
    const delta = startX - endX;
    if (Math.abs(delta) > 40) {
      if (delta > 0) goNext();
      else goPrev();
    }
  };

  return (
    <section
      aria-label={
        lang === 'te'
          ? 'హైదరాబాద్ డెలివరీ పార్టనర్ ప్రోమో బ్యానర్లు'
          : 'Hyderabad Delivery Partner Promo Banners'
      }
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-slate-950 shadow-[0_18px_44px_-18px_rgba(15,23,42,0.3)] select-none"
    >
      {/* Horizontal Sliding Track */}
      <div
        className="flex transition-transform duration-500 ease-out"
        style={{ transform: `translateX(-${activeIndex * 100}%)` }}
      >
        {PROMO_SLIDES.map((slide) => {
          const isBroken = Boolean(brokenIds[slide.id]);
          const title = lang === 'te' ? slide.titleTe : slide.titleEn;
          const subtitle = lang === 'te' ? slide.subtitleTe : slide.subtitleEn;

          return (
            <div
              key={slide.id}
              className="relative w-full shrink-0 h-44 sm:h-56 md:h-64 bg-gradient-to-br from-slate-950 via-[#0f172a] to-[#172554]"
            >
              {!isBroken ? (
                <img
                  src={slide.imageSrc}
                  alt={title}
                  referrerPolicy="no-referrer"
                  loading="eager"
                  decoding="async"
                  onError={() =>
                    setBrokenIds((prev) => ({ ...prev, [slide.id]: true }))
                  }
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-white/90">
                  <Bike className="w-10 h-10 text-[#fb923c]" />
                  <span className="text-sm font-bold">{title}</span>
                </div>
              )}

              {/* Measured Scrim for Crisp Headline Legibility */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent"
              />

              <div className="absolute bottom-3.5 left-4 right-16 sm:bottom-5 sm:left-6 sm:right-24 text-white space-y-0.5">
                <h2 className="text-sm sm:text-lg font-extrabold tracking-tight leading-snug drop-shadow-sm">
                  {title}
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-200/95 line-clamp-1">
                  {subtitle}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Left / Right Controls */}
      <button
        type="button"
        onClick={goPrev}
        aria-label={lang === 'te' ? 'మునుపటి బ్యానర్' : 'Previous banner'}
        className="absolute left-2.5 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] rounded-full bg-slate-950/55 hover:bg-slate-950/80 border border-white/20 text-white inline-flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      <button
        type="button"
        onClick={goNext}
        aria-label={lang === 'te' ? 'తదుపరి బ్యానర్' : 'Next banner'}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] rounded-full bg-slate-950/55 hover:bg-slate-950/80 border border-white/20 text-white inline-flex items-center justify-center backdrop-blur-sm transition-colors cursor-pointer"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      {/* Slide Indicator Dots */}
      <div className="absolute bottom-3.5 right-4 sm:bottom-5 sm:right-6 flex items-center gap-1.5">
        {PROMO_SLIDES.map((slide, idx) => (
          <button
            key={slide.id}
            type="button"
            onClick={() => setActiveIndex(idx)}
            aria-label={`Slide ${idx + 1}`}
            className={`h-2 rounded-full transition-all duration-200 cursor-pointer ${
              idx === activeIndex
                ? 'w-5 bg-[#fb923c]'
                : 'w-2 bg-white/50 hover:bg-white/80'
            }`}
          />
        ))}
      </div>
    </section>
  );
}
