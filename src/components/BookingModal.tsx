import React, { useEffect, useState } from 'react';
import { MapPin, X, Info, Check, ShieldCheck, CreditCard, QrCode } from 'lucide-react';
import {
  Booking,
  CourierDeliveryMode,
  Language,
  SavedAddress,
  ServiceItem,
  UserProfile,
} from '../types';
import {
  calculateCourierFare,
  HYDERABAD_CENTER,
  TIME_SLOTS,
  TRANSLATIONS,
} from '../data/sspartData';
import { BOOKING_SCHEMA_LIMITS } from '../firebase';
import { calculateDistanceKm, resolveHyderabadCoords } from '../utils/geo';
import { ServiceIcon } from './ServiceIcon';
import { SspartLogo } from './SspartLogo';
import { TechnicianUpiPaymentCard } from './TechnicianUpiPaymentCard';
import { TechnicianDisclaimerCard } from './TechnicianDisclaimerCard';

interface BookingModalProps {
  service: ServiceItem | null;
  initialDistanceKm?: number;
  initialPickupLabel?: string;
  initialDropLabel?: string;
  initialPickupCoord?: { lat: number; lng: number };
  initialDropCoord?: { lat: number; lng: number };
  initialCourierMode?: CourierDeliveryMode;
  initialNotes?: string;
  lang: Language;
  userProfile: UserProfile;
  savedAddresses: SavedAddress[];
  isSubmitting?: boolean;
  onClose: () => void;
  onConfirm: (
    booking: Omit<Booking, 'id' | 'status' | 'createdAt'>,
    customerMeta?: { email?: string }
  ) => Promise<void> | void;
}

export function BookingModal({
  service,
  initialDistanceKm,
  initialPickupLabel,
  initialDropLabel,
  initialPickupCoord,
  initialDropCoord,
  initialCourierMode = 'SpotDelivery',
  initialNotes = '',
  lang,
  userProfile,
  savedAddresses,
  isSubmitting = false,
  onClose,
  onConfirm,
}: BookingModalProps) {
  const t = TRANSLATIONS[lang];

  // Empty default customer input states across all sections
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [dropAddress, setDropAddress] = useState('');

  const [courierMode, setCourierMode] =
    useState<CourierDeliveryMode>(initialCourierMode);
  const [distanceInput, setDistanceInput] = useState<string>('');
  const [hasManualDistanceEdit, setHasManualDistanceEdit] = useState<boolean>(false);
  const [paymentPreference, setPaymentPreference] = useState<'online_card' | 'cod'>('online_card');
  const [techPaymentMethod, setTechPaymentMethod] = useState<'cash' | 'online'>('cash');
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0].id);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setCustomerName(userProfile?.name || '');
    setCustomerPhone(userProfile?.phone || '');
    setCustomerEmail(userProfile?.email || '');
    setPickupAddress(initialPickupLabel || '');
    setDropAddress(initialDropLabel || '');
    setDistanceInput(
      typeof initialDistanceKm === 'number' && initialDistanceKm > 0
        ? String(initialDistanceKm)
        : ''
    );
    setHasManualDistanceEdit(
      typeof initialDistanceKm === 'number' && initialDistanceKm > 0
    );
    setCourierMode(initialCourierMode || 'SpotDelivery');
    setPaymentPreference('online_card');
    setTechPaymentMethod('cash');
    setTimeSlot(TIME_SLOTS[0].id);
    setNotes(initialNotes || '');
    setError('');
  }, [
    service,
    initialDistanceKm,
    initialPickupLabel,
    initialDropLabel,
    initialCourierMode,
    initialNotes,
  ]);

  // Auto-calculate estimated road distance when pickup & drop resolve to distinct Hyderabad zones
  useEffect(() => {
    if (!service || service.type !== 'courier' || hasManualDistanceEdit) return;
    if (!pickupAddress.trim() || !dropAddress.trim()) return;

    const pCoord = resolveHyderabadCoords(pickupAddress);
    const dCoord = resolveHyderabadCoords(dropAddress);
    const isFallbackCenter = (c: { lat: number; lng: number }) =>
      c.lat === HYDERABAD_CENTER.lat && c.lng === HYDERABAD_CENTER.lng;

    if (
      (!isFallbackCenter(pCoord) || !isFallbackCenter(dCoord)) &&
      (pCoord.lat !== dCoord.lat || pCoord.lng !== dCoord.lng)
    ) {
      const straightKm = calculateDistanceKm(
        pCoord.lat,
        pCoord.lng,
        dCoord.lat,
        dCoord.lng
      );
      const roadEstimateKm = Math.max(
        1,
        Math.min(200, Math.round(straightKm * 1.25 * 10) / 10)
      );
      setDistanceInput(String(roadEstimateKm));
    }
  }, [service, pickupAddress, dropAddress, hasManualDistanceEdit]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (service) {
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [service, onClose]);

  if (!service) return null;

  const isCourier = service.type === 'courier';
  const parsedDistance = Number(distanceInput);
  const effectiveDistanceKm =
    distanceInput.trim() !== '' && !Number.isNaN(parsedDistance) && parsedDistance > 0
      ? Math.max(1, Math.min(200, Math.round(parsedDistance * 10) / 10))
      : 1;
  const extraKmUnits =
    effectiveDistanceKm > 3 ? Math.ceil(effectiveDistanceKm - 3) : 0;
  const perExtraKmRate = 8;
  const estimatedAmount = isCourier
    ? calculateCourierFare(effectiveDistanceKm, courierMode)
    : 199;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPhone = customerPhone.replace(/\D/g, '');
    if (!customerName.trim() || cleanedPhone.length < 10) {
      setError(t.validationError);
      return;
    }

    if (isCourier && (!pickupAddress.trim() || !dropAddress.trim())) {
      setError(t.validationError);
      return;
    }

    if (!isCourier && !dropAddress.trim()) {
      setError(t.validationError);
      return;
    }

    const cleanPickup = pickupAddress.trim();
    const cleanDrop = dropAddress.trim();
    const pickupCoord =
      isCourier && initialPickupCoord && cleanPickup === (initialPickupLabel || '').trim()
        ? initialPickupCoord
        : resolveHyderabadCoords(cleanPickup);
    const dropCoord =
      isCourier && initialDropCoord && cleanDrop === (initialDropLabel || '').trim()
        ? initialDropCoord
        : resolveHyderabadCoords(cleanDrop);

    const formattedAddress = isCourier
      ? `${cleanPickup} → ${cleanDrop} (${effectiveDistanceKm} km)`
      : cleanDrop;

    const paymentTag = isCourier
      ? paymentPreference === 'online_card'
        ? '[Pay: Instant Online / Card / UPI]'
        : '[Pay: Cash at Pickup / Delivery]'
      : techPaymentMethod === 'online'
      ? '[Pay: Online UPI (₹199 Visiting Charge)]'
      : '[Pay: Cash on Visit (₹199)]';
    const combinedNotes = [paymentTag, notes.trim()]
      .filter(Boolean)
      .join(' · ')
      .slice(0, BOOKING_SCHEMA_LIMITS.notesMax);

    await onConfirm({
      serviceId: service.id,
      serviceTe: service.te,
      serviceEn: service.en,
      customer: customerName.trim().slice(0, BOOKING_SCHEMA_LIMITS.customerMax),
      phone: cleanedPhone.slice(-10),
      address: formattedAddress.slice(0, BOOKING_SCHEMA_LIMITS.addressMax),
      pickupLocality: isCourier
        ? cleanPickup.slice(0, BOOKING_SCHEMA_LIMITS.localityMax)
        : undefined,
      dropLocality: isCourier
        ? cleanDrop.slice(0, BOOKING_SCHEMA_LIMITS.localityMax)
        : undefined,
      pickupLat: isCourier ? pickupCoord.lat : undefined,
      pickupLng: isCourier ? pickupCoord.lng : undefined,
      dropLat: isCourier ? dropCoord.lat : undefined,
      dropLng: isCourier ? dropCoord.lng : undefined,
      courierMode: isCourier ? courierMode : undefined,
      distanceKm: isCourier ? effectiveDistanceKm : undefined,
      estimatedAmount,
      timeSlot: timeSlot.slice(0, BOOKING_SCHEMA_LIMITS.timeSlotMax),
      notes: combinedNotes || undefined,
      type: service.type,
    }, {
      email: customerEmail.trim() || undefined,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-[0_24px_60px_-15px_rgba(15,23,42,0.35)] border border-slate-200/90 max-h-[92vh] flex flex-col overflow-hidden animate-[slideUpModal_0.22s_cubic-bezier(0.16,1,0.3,1)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3" />

        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-100 bg-slate-50/60">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <div
                className={`w-11 h-11 rounded-2xl flex items-center justify-center ${
                  isCourier
                    ? 'bg-blue-50 text-[#2563EB] border border-blue-200/80'
                    : 'bg-orange-50 text-[#EA580C] border border-orange-200/80'
                }`}
              >
                <ServiceIcon serviceId={service.id} className="w-5 h-5" />
              </div>
              <SspartLogo className="w-5 h-5 ring-2 ring-white absolute -bottom-1 -right-1 shadow-xs" />
            </div>
            <div className="min-w-0">
              <h2
                id="booking-modal-title"
                className="text-base font-extrabold text-slate-900 truncate"
              >
                {lang === 'te' ? service.te : service.en}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t.bookingModalTitle} ·{' '}
                <span className="font-mono font-semibold tabular-nums text-slate-700">
                  ₹{estimatedAmount}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancelBtn}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
          {error && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800"
            >
              {error}
            </div>
          )}

          {/* Courier & Instant Spot Delivery: ₹30 up to 3 km + ₹8/extra km ONLY — no QR/₹199 */}
          {isCourier && (
            <div className="p-4 rounded-xl bg-blue-50/50 border border-blue-200 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.serviceTypeLabel}
                </label>
                <select
                  value={courierMode}
                  onChange={(e) =>
                    setCourierMode(e.target.value as CourierDeliveryMode)
                  }
                  className="w-full h-11 px-3 rounded-lg bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D6FB8]"
                >
                  <option value="SpotDelivery">{t.spotDeliveryOption}</option>
                  <option value="SameDayDelivery">{t.sameDayOption}</option>
                  <option value="Courier">{t.standardCourierOption}</option>
                </select>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3 text-xs">
                  <label htmlFor="modal-distance-num" className="font-medium text-slate-700">
                    {t.distanceInputLabel}
                  </label>
                  <input
                    id="modal-distance-num"
                    type="number"
                    min={1}
                    max={200}
                    step="0.1"
                    value={distanceInput}
                    placeholder={t.distancePlaceholder}
                    onChange={(e) => {
                      setHasManualDistanceEdit(true);
                      setDistanceInput(e.target.value);
                    }}
                    className="w-36 h-9 px-2.5 rounded-lg border border-blue-200 bg-white text-sm font-mono font-bold tabular-nums text-[#1D6FB8] placeholder:font-sans placeholder:font-normal placeholder:text-xs placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1D6FB8]"
                  />
                </div>
                <input
                  type="range"
                  min={1}
                  max={35}
                  step={0.5}
                  value={Math.min(35, effectiveDistanceKm)}
                  onChange={(e) => {
                    setHasManualDistanceEdit(true);
                    setDistanceInput(e.target.value);
                  }}
                  className="w-full accent-[#1D6FB8] cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                  <span>1–3 km (₹30)</span>
                  <span>15 km (₹{calculateCourierFare(15, courierMode)})</span>
                  <span>35 km (₹{calculateCourierFare(35, courierMode)})</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-white border border-blue-200 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="block text-[11px] font-medium text-slate-500">
                      {t.distanceLabel}
                    </span>
                    <span className="font-mono text-base font-extrabold tabular-nums text-[#1D6FB8]">
                      {effectiveDistanceKm} km
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-right">
                    <span className="block text-[11px] font-medium text-emerald-800">
                      {courierMode === 'SameDayDelivery'
                        ? t.sameDayRateBreakdownLabel
                        : courierMode === 'Courier'
                        ? t.courierPerKmChargeLabel
                        : t.totalDeliveryChargeLabel}
                    </span>
                    <span className="font-mono text-lg font-extrabold tabular-nums text-emerald-900">
                      ₹{estimatedAmount}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-600 font-mono">
                  {extraKmUnits === 0
                    ? `${
                        courierMode === 'SameDayDelivery'
                          ? t.sameDayFareRuleSub
                          : t.courierPerKmSub
                      } (≤ 3 km → ₹30)`
                    : `₹30 + (${extraKmUnits} extra km × ₹${perExtraKmRate}) = ₹${estimatedAmount}`}
                </p>
              </div>
            </div>
          )}

          {/* Unified Empty Form Fields for All Sections */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700">
                Full Name
              </label>
              <input
                type="text"
                required
                maxLength={BOOKING_SCHEMA_LIMITS.customerMax}
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="మీ పూర్తి పేరు రాయండి (Enter Full Name)"
                className="w-full p-3 border border-slate-200 rounded-xl mt-1 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D6FB8]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">
                10-Digit Mobile Number
              </label>
              <input
                type="tel"
                inputMode="numeric"
                required
                maxLength={10}
                value={customerPhone}
                onChange={(e) =>
                  setCustomerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
                }
                placeholder="10 అంకెల మొబైల్ నంబర్ (Enter Mobile Number)"
                className="w-full p-3 border border-slate-200 rounded-xl mt-1 text-sm font-mono tabular-nums bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D6FB8]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700">
                {t.emailLabel}
              </label>
              <input
                type="email"
                maxLength={BOOKING_SCHEMA_LIMITS.emailMax}
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder={t.emailPlaceholder}
                className="w-full p-3 border border-slate-200 rounded-xl mt-1 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D6FB8]"
              />
            </div>

            {isCourier && (
              <div>
                <label className="block text-xs font-bold text-slate-700">
                  Pickup Address & Landmark
                </label>
                <textarea
                  rows={2}
                  required
                  maxLength={BOOKING_SCHEMA_LIMITS.localityMax}
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  placeholder="పికప్ అడ్రస్ మరియు ల్యాండ్‌మార్క్ రాయండి (Enter Pickup Address)"
                  className="w-full p-3 border border-slate-200 rounded-xl mt-1 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D6FB8]"
                />
                {savedAddresses.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {savedAddresses.map((addr) => (
                      <button
                        key={`pickup-${addr.id}`}
                        type="button"
                        onClick={() =>
                          setPickupAddress(`${addr.locality} · ${addr.details}`)
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-blue-50 text-[11px] font-medium text-slate-700 transition-colors"
                      >
                        <MapPin className="w-3 h-3 text-[#1D6FB8]" />
                        <span>{lang === 'te' ? addr.labelTe : addr.labelEn}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700">
                {isCourier
                  ? 'Drop / Delivery Address & Landmark'
                  : 'Doorstep Address & Landmark'}
              </label>
              <textarea
                rows={2}
                required
                maxLength={
                  isCourier
                    ? BOOKING_SCHEMA_LIMITS.localityMax
                    : BOOKING_SCHEMA_LIMITS.addressMax
                }
                value={dropAddress}
                onChange={(e) => setDropAddress(e.target.value)}
                placeholder={
                  isCourier
                    ? 'డెలివరీ అడ్రస్ మరియు ల్యాండ్‌మార్క్ రాయండి (Enter Drop Address)'
                    : 'ఇంటి చిరునామా మరియు ల్యాండ్‌మార్క్ రాయండి (Enter Doorstep Address)'
                }
                className="w-full p-3 border border-slate-200 rounded-xl mt-1 text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D6FB8]"
              />
              {savedAddresses.length > 0 && (
                <div className="mt-1.5">
                  <p className="text-[11px] text-slate-500 mb-1">
                    {t.quickFillAddress}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {savedAddresses.map((addr) => (
                      <button
                        key={`drop-${addr.id}`}
                        type="button"
                        onClick={() =>
                          setDropAddress(
                            isCourier
                              ? `${addr.locality} · ${addr.details}`
                              : addr.details
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-200 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap"
                      >
                        <MapPin className="w-3.5 h-3.5 text-indigo-600" />
                        <span>
                          {lang === 'te' ? addr.labelTe : addr.labelEn} ·{' '}
                          {addr.locality}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              {t.timeSlotLabel}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {TIME_SLOTS.map((slot) => {
                const active = timeSlot === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setTimeSlot(slot.id)}
                    className={`min-h-[42px] px-3 py-2 rounded-lg border text-left text-xs font-medium transition-colors flex items-center justify-between gap-2 ${
                      active
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">{lang === 'te' ? slot.te : slot.en}</span>
                    {active && <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {!isCourier && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {t.paymentMethodLabel}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setTechPaymentMethod('online')}
                    className={`min-h-[46px] px-3 py-2.5 rounded-xl border text-left text-xs font-semibold transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      techPaymentMethod === 'online'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-900 ring-1 ring-emerald-500'
                        : 'border-slate-200 bg-white text-slate-800 hover:bg-orange-50/50 hover:border-orange-300'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <QrCode className="w-4 h-4 shrink-0 text-emerald-700" />
                      <span>
                        {lang === 'te'
                          ? 'Pay Online (₹199 విజిటింగ్ ఛార్జ్)'
                          : 'Pay Online (₹199 Visiting Charge)'}
                      </span>
                    </span>
                    {techPaymentMethod === 'online' && (
                      <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setTechPaymentMethod('cash')}
                    className={`min-h-[46px] px-3 py-2.5 rounded-xl border text-left text-xs font-semibold transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      techPaymentMethod === 'cash'
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>
                      {lang === 'te'
                        ? 'విజిట్ సమయంలో నగదు చెల్లింపు (₹199)'
                        : 'Pay Cash on Visit (₹199)'}
                    </span>
                    {techPaymentMethod === 'cash' && (
                      <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                    )}
                  </button>
                </div>
              </div>

              {techPaymentMethod === 'online' && (
                <TechnicianUpiPaymentCard lang={lang} compact />
              )}
            </div>
          )}

          {isCourier && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                {t.paymentMethodLabel}
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentPreference('online_card')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-colors flex items-center justify-between gap-2 ${
                    paymentPreference === 'online_card'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <CreditCard className="w-4 h-4 shrink-0 text-emerald-700" />
                    <span className="truncate">{t.paymentOnlineCardOption}</span>
                  </span>
                  {paymentPreference === 'online_card' && (
                    <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentPreference('cod')}
                  className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-semibold transition-colors flex items-center justify-between gap-2 ${
                    paymentPreference === 'cod'
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate">{t.paymentCodOption}</span>
                  {paymentPreference === 'cod' && (
                    <Check className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  )}
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {t.notesLabel}
            </label>
            <input
              type="text"
              maxLength={BOOKING_SCHEMA_LIMITS.notesMax}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.notesPlaceholder}
              className="w-full h-11 px-3 rounded-lg bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>

          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-950 leading-relaxed">
              {isCourier
                ? courierMode === 'SameDayDelivery'
                  ? t.sameDayFareRuleSub
                  : courierMode === 'Courier'
                  ? t.courierPerKmSub
                  : t.spotFareRuleSub
                : t.inspectionNotice}
            </p>
          </div>

          {!isCourier && <TechnicianDisclaimerCard lang={lang} compact />}

          {isCourier && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#1D6FB8] shrink-0 mt-0.5" />
              <div className="text-xs text-slate-700 leading-relaxed">
                <p className="font-semibold text-slate-900">
                  {t.safetyPolicyTitle} · {t.restrictedItemsHeading}
                </p>
                <p className="mt-0.5 text-slate-600">
                  {t.restrictedCashTitle}, {t.restrictedAlcoholTitle}, {t.restrictedHazardousTitle}.{' '}
                  <span className="text-slate-500">{t.verifiedAtPickupNote}</span>
                </p>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="min-h-[46px] px-4 py-2 rounded-2xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 tap-spring"
            >
              {t.cancelBtn}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className={`min-h-[46px] px-5 py-2 rounded-2xl text-sm font-bold text-white shadow-sm transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 tap-spring ${
                isCourier
                  ? courierMode === 'SameDayDelivery'
                    ? 'bg-[#2563EB] hover:bg-[#1D4ED8]'
                    : 'bg-[#EA580C] hover:bg-orange-700'
                  : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
              }`}
            >
              {isSubmitting
                ? t.savingBookingLabel
                : `${
                    isCourier
                      ? courierMode === 'SameDayDelivery'
                        ? t.bookNow
                        : courierMode === 'Courier'
                        ? t.bookCourierBtnLabel
                        : t.instantBookAtBtn
                      : t.confirmBookingBtn
                  } (₹${estimatedAmount})`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
