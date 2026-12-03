import React, { useEffect, useState } from 'react';
import { CheckCircle2, MessageCircle, Star, X } from 'lucide-react';
import { Booking, Language } from '../types';
import { CUSTOMER_CARE_PHONE, TRANSLATIONS } from '../data/sspartData';

interface RatingModalProps {
  booking: Booking | null;
  lang: Language;
  isSubmitting?: boolean;
  onClose: () => void;
  onSubmitRating: (
    booking: Booking,
    payload: {
      rating: number;
      ratingTags: string[];
      ratingComment: string;
    }
  ) => Promise<void>;
}

const RATING_LABELS: Record<Language, Record<number, string>> = {
  te: {
    1: 'చాలా అసంతృప్తిగా ఉంది 😞',
    2: 'బాగోలేదు 😕',
    3: 'పర్వాలేదు 🙂',
    4: 'చాలా బాగుంది 😊',
    5: 'అద్భుతం! ఎక్సలెంట్ 🌟',
  },
  en: {
    1: 'Very Dissatisfied 😞',
    2: 'Needs Improvement 😕',
    3: 'Okay 🙂',
    4: 'Very Good 😊',
    5: 'Awesome! Excellent 🌟',
  },
};

const QUICK_TAGS: { te: string; en: string }[] = [
  { te: 'సమయానికి వచ్చారు', en: 'On Time' },
  { te: 'మంచి ప్రవర్తన', en: 'Polite Behavior' },
  { te: 'సురక్షిత డెలివరీ', en: 'Safe Delivery' },
];

export function RatingModal({
  booking,
  lang,
  isSubmitting = false,
  onClose,
  onSubmitRating,
}: RatingModalProps) {
  const t = TRANSLATIONS[lang];
  const [selectedRating, setSelectedRating] = useState<number>(0);
  const [hoveredRating, setHoveredRating] = useState<number>(0);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setSelectedRating(0);
    setHoveredRating(0);
    setSelectedTags([]);
    setComment('');
    setError('');
  }, [booking?.id, booking?.docId]);

  useEffect(() => {
    if (!booking) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [booking, onClose]);

  if (!booking) return null;

  const serviceTitle = lang === 'te' ? booking.serviceTe : booking.serviceEn;
  const activeStars = hoveredRating || selectedRating;

  const toggleTag = (tagLabel: string) => {
    setSelectedTags((prev) =>
      prev.includes(tagLabel)
        ? prev.filter((item) => item !== tagLabel)
        : prev.length < 5
        ? [...prev, tagLabel]
        : prev
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedRating < 1 || selectedRating > 5) {
      setError(t.ratingErrorSelectStar);
      return;
    }
    setError('');
    await onSubmitRating(booking, {
      rating: selectedRating,
      ratingTags: selectedTags.slice(0, 5),
      ratingComment: comment.trim().slice(0, 400),
    });
  };

  const whatsappShareText = encodeURIComponent(
    `⭐ *Sspart - కొత్త రేటింగ్ (Customer Rating)*\n` +
      `బుకింగ్ ID: #${booking.id}\n` +
      `సర్వీస్: ${serviceTitle}\n` +
      `రేటింగ్: ${selectedRating || 5}/5 ⭐\n` +
      `ట్యాగ్స్: ${selectedTags.join(', ') || 'లేవు'}\n` +
      `కామెంట్: ${comment.trim() || 'లేదు'}`
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rating-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 relative text-center space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t.cancelBtn}
          className="absolute top-3 right-3 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-900 hover:bg-slate-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{t.ratingCompletedBadge}</span>
        </div>

        <div>
          <h2
            id="rating-modal-title"
            className="text-lg sm:text-xl font-bold text-slate-900"
          >
            {t.ratingModalTitle}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            {lang === 'te' ? 'బుకింగ్ ID' : 'Booking ID'}:{' '}
            <span className="font-mono font-semibold tabular-nums">#{booking.id}</span>{' '}
            · {serviceTitle} ({booking.customer})
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div
              className="flex items-center justify-center gap-2 py-1"
              onMouseLeave={() => setHoveredRating(0)}
            >
              {[1, 2, 3, 4, 5].map((value) => {
                const isActive = value <= activeStars;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => {
                      setSelectedRating(value);
                      if (error) setError('');
                    }}
                    onMouseEnter={() => setHoveredRating(value)}
                    aria-label={`${value} star`}
                    className="p-1.5 rounded-lg hover:scale-110 transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <Star
                      className={`w-9 h-9 transition-colors ${
                        isActive
                          ? 'text-amber-400 fill-amber-400'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <p className="text-xs sm:text-sm font-semibold text-slate-700 min-h-[20px] mt-1">
              {selectedRating > 0
                ? RATING_LABELS[lang][selectedRating]
                : t.ratingSelectPrompt}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {QUICK_TAGS.map((tag) => {
              const label = lang === 'te' ? tag.te : tag.en;
              const isSelected = selectedTags.includes(label);
              return (
                <button
                  key={tag.en}
                  type="button"
                  onClick={() => toggleTag(label)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors ${
                    isSelected
                      ? 'bg-[#1D6FB8] text-white border-[#1D6FB8]'
                      : 'bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200/70'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div>
            <textarea
              rows={3}
              maxLength={400}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={t.ratingCommentPlaceholder}
              className="w-full p-3 border border-slate-200 rounded-xl text-sm bg-white text-slate-900 resize-none focus:outline-none focus:ring-2 focus:ring-[#1D6FB8]"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5"
            >
              {error}
            </p>
          )}

          <div className="space-y-2.5">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#1D6FB8] hover:bg-[#1557b0] text-white text-sm font-bold transition-colors disabled:opacity-60"
            >
              {isSubmitting ? t.ratingSubmittingBtn : t.ratingSubmitBtn}
            </button>

            {selectedRating > 0 && (
              <a
                href={`https://wa.me/91${CUSTOMER_CARE_PHONE}?text=${whatsappShareText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>{t.ratingSendWhatsappBtn}</span>
              </a>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
