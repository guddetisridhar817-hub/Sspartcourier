import { useEffect } from 'react';
import { Package, X } from 'lucide-react';
import { Language } from '../types';
import { HyderabadRouteMap, type RouteSelection } from './HyderabadRouteMap';

interface CourierSpotModalProps {
  isOpen: boolean;
  lang: Language;
  onClose: () => void;
  onNotify?: (message: string) => void;
  onBookCourierRoute: (route: RouteSelection) => void;
}

export function CourierSpotModal({
  isOpen,
  lang,
  onClose,
  onNotify,
  onBookCourierRoute,
}: CourierSpotModalProps) {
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
      aria-label={
        lang === 'te'
          ? 'S Spot Courier · ఇన్‌స్టంట్ స్పాట్ డెలివరీ'
          : 'S Spot Courier · Instant Spot Delivery'
      }
      onClick={onClose}
      className="fixed inset-0 z-[75] bg-slate-950/65 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-5xl bg-[#F8FAFC] rounded-t-3xl sm:rounded-3xl shadow-[0_30px_80px_-15px_rgba(15,23,42,0.55)] border border-slate-200/80 max-h-[94vh] sm:max-h-[90vh] flex flex-col overflow-hidden animate-[slideUpModal_0.22s_cubic-bezier(0.16,1,0.3,1)]"
      >
        {/* Modal Header */}
        <div className="bg-gradient-to-br from-[#0B1120] via-[#0F172A] to-[#172554] text-white px-4 sm:px-6 pt-3 pb-4 sm:py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-[#2563EB] text-white flex items-center justify-center shrink-0 shadow-[0_8px_18px_-4px_rgba(37,99,235,0.65)]">
              <Package className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold tracking-tight text-white truncate">
                {lang === 'te'
                  ? 'S Spot Courier · ఇన్‌స్టంట్ స్పాట్ డెలివరీ'
                  : 'S Spot Courier · Instant Spot Delivery'}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5 truncate">
                {lang === 'te'
                  ? 'పికప్ & డ్రాప్ అడ్రస్ ఎంచుకోండి · కేవలం ₹30 (≤3 కి.మీ) + ₹10/కి.మీ'
                  : 'Select pickup & drop on the map · ₹30 (≤3 km) + ₹10/extra km'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close S Spot Courier"
            className="min-w-[44px] min-h-[44px] rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer tap-spring"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Single Map + Booking Form Scroll Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
          <HyderabadRouteMap
            lang={lang}
            onNotify={onNotify}
            onBookCourierRoute={onBookCourierRoute}
          />
        </div>
      </div>
    </div>
  );
}
