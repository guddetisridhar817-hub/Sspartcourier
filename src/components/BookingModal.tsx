import React, { useEffect, useState } from 'react';
import { MapPin, X, Info, Check, ShieldCheck } from 'lucide-react';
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
  HYDERABAD_LOCALITIES,
  TIME_SLOTS,
  TRANSLATIONS,
} from '../data/sspartData';
import { ServiceIcon } from './ServiceIcon';

interface BookingModalProps {
  service: ServiceItem | null;
  initialDistanceKm?: number;
  initialPickupLabel?: string;
  initialDropLabel?: string;
  initialCourierMode?: CourierDeliveryMode;
  lang: Language;
  userProfile: UserProfile;
  savedAddresses: SavedAddress[];
  onClose: () => void;
  onConfirm: (booking: Omit<Booking, 'id' | 'status' | 'createdAt'>) => void;
}

export function BookingModal({
  service,
  initialDistanceKm = 5,
  initialPickupLabel,
  initialDropLabel,
  initialCourierMode = 'SpotDelivery',
  lang,
  userProfile,
  savedAddresses,
  onClose,
  onConfirm,
}: BookingModalProps) {
  const t = TRANSLATIONS[lang];
  const [customerName, setCustomerName] = useState(userProfile.name);
  const [phone, setPhone] = useState(userProfile.phone);
  const [address, setAddress] = useState(savedAddresses[0]?.details || '');
  const [pickupLocality, setPickupLocality] = useState(
    initialPickupLabel || userProfile.defaultLocality || HYDERABAD_LOCALITIES[0]
  );
  const [dropLocality, setDropLocality] = useState(
    initialDropLabel || HYDERABAD_LOCALITIES[2]
  );
  const [courierMode, setCourierMode] =
    useState<CourierDeliveryMode>(initialCourierMode);
  const [distanceKm, setDistanceKm] = useState(initialDistanceKm);
  const [timeSlot, setTimeSlot] = useState(TIME_SLOTS[0].id);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setDistanceKm(initialDistanceKm);
    if (initialPickupLabel) setPickupLocality(initialPickupLabel);
    if (initialDropLabel) setDropLocality(initialDropLabel);
    if (initialCourierMode) setCourierMode(initialCourierMode);
    setError('');
  }, [
    service,
    initialDistanceKm,
    initialPickupLabel,
    initialDropLabel,
    initialCourierMode,
  ]);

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
  const estimatedAmount = isCourier ? calculateCourierFare(distanceKm) : 199;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPhone = phone.replace(/\D/g, '');
    if (!customerName.trim() || cleanedPhone.length < 10) {
      setError(t.validationError);
      return;
    }

    if (!isCourier && !address.trim()) {
      setError(t.validationError);
      return;
    }

    const formattedAddress = isCourier
      ? `${pickupLocality} to ${dropLocality} (${distanceKm} km)${
          address.trim() ? ` · ${address.trim()}` : ''
        }`
      : address.trim();

    onConfirm({
      serviceId: service.id,
      serviceTe: service.te,
      serviceEn: service.en,
      customer: customerName.trim(),
      phone: cleanedPhone.slice(-10),
      address: formattedAddress,
      pickupLocality: isCourier ? pickupLocality : undefined,
      dropLocality: isCourier ? dropLocality : undefined,
      courierMode: isCourier ? courierMode : undefined,
      distanceKm: isCourier ? distanceKm : undefined,
      estimatedAmount,
      timeSlot,
      notes: notes.trim() || undefined,
      type: service.type,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl shadow-2xl border border-slate-200 max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3" />

        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                isCourier
                  ? 'bg-orange-50 text-orange-600 border border-orange-200'
                  : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
              }`}
            >
              <ServiceIcon serviceId={service.id} className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="booking-modal-title"
                className="text-base font-bold text-slate-900 truncate"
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

          {isCourier && (
            <div className="p-4 rounded-xl bg-orange-50/60 border border-orange-200 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.serviceTypeLabel}
                </label>
                <select
                  value={courierMode}
                  onChange={(e) =>
                    setCourierMode(e.target.value as CourierDeliveryMode)
                  }
                  className="w-full h-11 px-3 rounded-lg bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  <option value="SpotDelivery">{t.spotDeliveryOption}</option>
                  <option value="Courier">{t.standardCourierOption}</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.pickupLocality}
                  </label>
                  <select
                    value={pickupLocality}
                    onChange={(e) => setPickupLocality(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  >
                    {!HYDERABAD_LOCALITIES.includes(pickupLocality) && (
                      <option value={pickupLocality}>{pickupLocality}</option>
                    )}
                    {HYDERABAD_LOCALITIES.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.dropLocality}
                  </label>
                  <select
                    value={dropLocality}
                    onChange={(e) => setDropLocality(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-orange-500"
                  >
                    {!HYDERABAD_LOCALITIES.includes(dropLocality) && (
                      <option value={dropLocality}>{dropLocality}</option>
                    )}
                    {HYDERABAD_LOCALITIES.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-slate-700">{t.distanceLabel}</span>
                  <span className="font-mono font-semibold tabular-nums text-orange-700">
                    {distanceKm} km · ₹{estimatedAmount}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={35}
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(Number(e.target.value))}
                  className="w-full accent-orange-600 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-slate-500 font-mono tabular-nums mt-0.5">
                  <span>1 km (₹30)</span>
                  <span>15 km (₹150)</span>
                  <span>35 km (₹350)</span>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {t.fullNameLabel}
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full h-11 px-3 rounded-lg bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {t.mobileNumberLabel}
              </label>
              <input
                type="tel"
                required
                inputMode="numeric"
                maxLength={14}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="w-full h-11 px-3 rounded-lg bg-white border border-slate-200 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {t.serviceAddressLabel}
            </label>
            <textarea
              rows={2}
              required={!isCourier}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={
                isCourier
                  ? 'Flat / Landmark for pickup & drop contact'
                  : 'Flat 204, Street, Vanasthalipuram, Hyderabad'
              }
              className="w-full px-3 py-2.5 rounded-lg bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
            {savedAddresses.length > 0 && (
              <div className="mt-2">
                <p className="text-[11px] text-slate-500 mb-1.5">{t.quickFillAddress}</p>
                <div className="flex flex-wrap gap-2">
                  {savedAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => {
                        setAddress(addr.details);
                        if (isCourier) setPickupLocality(addr.locality);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-200 text-xs font-medium text-slate-700 transition-colors whitespace-nowrap"
                    >
                      <MapPin className="w-3.5 h-3.5 text-indigo-600" />
                      <span>
                        {lang === 'te' ? addr.labelTe : addr.labelEn} · {addr.locality}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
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

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {t.notesLabel}
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t.notesPlaceholder}
              className="w-full h-11 px-3 rounded-lg bg-white border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
            />
          </div>

          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-2.5">
            <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-950 leading-relaxed">
              {isCourier ? t.fareFormulaNote : t.inspectionNotice}
            </p>
          </div>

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
              className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              {t.cancelBtn}
            </button>
            <button
              type="submit"
              className={`min-h-[44px] px-5 py-2 rounded-xl text-sm font-semibold text-white transition-colors whitespace-nowrap shrink-0 ${
                isCourier
                  ? 'bg-orange-600 hover:bg-orange-700'
                  : 'bg-indigo-700 hover:bg-indigo-800'
              }`}
            >
              {t.confirmBookingBtn} · ₹{estimatedAmount}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
