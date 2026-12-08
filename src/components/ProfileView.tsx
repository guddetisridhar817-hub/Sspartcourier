import React, { useState } from 'react';
import {
  Bike,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Headphones,
  LogIn,
  LogOut,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { Language, SavedAddress, UserProfile } from '../types';
import { HYDERABAD_LOCALITIES, TRANSLATIONS } from '../data/sspartData';
import { SspartLogo } from './SspartLogo';

interface ProfileViewProps {
  lang: Language;
  profile: UserProfile;
  savedAddresses: SavedAddress[];
  loggedInPhone: string | null;
  onSaveProfile: (updated: UserProfile) => void;
  onAddAddress: (addr: Omit<SavedAddress, 'id'>) => void;
  onRemoveAddress: (id: string) => void;
  onSwitchToPartner: () => void;
  onSwitchToAdmin: () => void;
  onOpenLogin: () => void;
  onLogout: () => void;
}

export function ProfileView({
  lang,
  profile,
  savedAddresses,
  loggedInPhone,
  onSaveProfile,
  onAddAddress,
  onRemoveAddress,
  onSwitchToPartner,
  onSwitchToAdmin,
  onOpenLogin,
  onLogout,
}: ProfileViewProps) {
  const t = TRANSLATIONS[lang];
  const [editingProfile, setEditingProfile] = useState(false);
  const [nameInput, setNameInput] = useState(profile.name);
  const [phoneInput, setPhoneInput] = useState(profile.phone);
  const [emailInput, setEmailInput] = useState(profile.email ?? '');
  const [addressInput, setAddressInput] = useState(profile.defaultLocality ?? '');

  const [showAddAddress, setShowAddAddress] = useState(false);
  const [addrLabel, setAddrLabel] = useState('');
  const [addrLocality, setAddrLocality] = useState(HYDERABAD_LOCALITIES[0]);
  const [addrDetails, setAddrDetails] = useState('');

  const [showSupport, setShowSupport] = useState(false);

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim() || phoneInput.trim().length < 10) return;
    onSaveProfile({
      ...profile,
      name: nameInput.trim(),
      phone: phoneInput.replace(/\D/g, '').slice(-10),
      email: emailInput.trim(),
      defaultLocality: addressInput.trim(),
    });
    setEditingProfile(false);
  };

  const handleAddressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addrLabel.trim() || !addrDetails.trim()) return;
    onAddAddress({
      labelTe: addrLabel.trim(),
      labelEn: addrLabel.trim(),
      locality: addrLocality,
      details: addrDetails.trim(),
    });
    setAddrLabel('');
    setAddrDetails('');
    setShowAddAddress(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left column: Identity card & Admin switch */}
      <div className="lg:col-span-5 space-y-5">
        <section
          id="profile-section"
          className="scroll-mt-24 bento-card p-6 sm:p-7"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <SspartLogo className="w-14 h-14 ring-2 ring-blue-100 shadow-xs" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#2563EB] truncate">{t.profileHeader}</p>
                <h1 className="text-lg font-extrabold text-slate-900 truncate mt-0.5">
                  {profile.name || t.guestCustomerLabel}
                </h1>
                {profile.phone && (
                  <p className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                    +91 {profile.phone}
                  </p>
                )}
                {(profile.email || profile.defaultLocality) && (
                  <p className="text-xs text-slate-600 mt-0.5 truncate">
                    {[profile.email, profile.defaultLocality].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setNameInput(profile.name);
                setPhoneInput(profile.phone);
                setEmailInput(profile.email ?? '');
                setAddressInput(profile.defaultLocality ?? '');
                setEditingProfile((v) => !v);
              }}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 shrink-0 tap-spring"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{t.editProfile}</span>
            </button>
          </div>

          {editingProfile && (
            <form
              onSubmit={handleProfileSubmit}
              className="mt-5 pt-4 border-t border-slate-100 space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.fullNameLabel}
                </label>
                <input
                  type="text"
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="మీ పూర్తి పేరు రాయండి (Enter Full Name)"
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.mobileNumberLabel}
                </label>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={phoneInput}
                  onChange={(e) =>
                    setPhoneInput(e.target.value.replace(/\D/g, '').slice(0, 10))
                  }
                  placeholder="10 అంకెల మొబైల్ నంబర్ (Enter Mobile Number)"
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.emailLabel}
                </label>
                <input
                  type="email"
                  maxLength={160}
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder={t.emailPlaceholder}
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.addressInputLabel}
                </label>
                <input
                  type="text"
                  maxLength={400}
                  value={addressInput}
                  onChange={(e) => setAddressInput(e.target.value)}
                  placeholder={t.addressInputPlaceholder}
                  className="w-full h-11 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProfile(false)}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 py-1.5 rounded-lg bg-indigo-700 text-white text-xs font-semibold hover:bg-indigo-800"
                >
                  {t.saveProfile}
                </button>
              </div>
            </form>
          )}

          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            {loggedInPhone ? (
              <>
                <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {t.loggedInAccountLabel} ·{' '}
                    <span className="font-mono tabular-nums">+91 {loggedInPhone}</span>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onOpenLogin}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 whitespace-nowrap tap-spring"
                  >
                    {t.changeNumberBtn}
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-rose-200 hover:bg-rose-50 text-xs font-semibold text-rose-700 inline-flex items-center gap-1.5 whitespace-nowrap tap-spring"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{t.logoutBtn}</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <span className="text-xs text-slate-500">{t.notSignedInLabel}</span>
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="min-h-[42px] px-4 py-1.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shadow-[0_8px_18px_-6px_rgba(37,99,235,0.45)] tap-spring"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{t.signInWithOtpBtn}</span>
                </button>
              </>
            )}
          </div>
        </section>

        {/* Delivery Partner Portal card */}
        <button
          type="button"
          onClick={onSwitchToPartner}
          className="w-full text-left bg-gradient-to-br from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] text-white rounded-3xl p-6 shadow-[0_14px_30px_-12px_rgba(37,99,235,0.45)] transition-all flex items-center justify-between gap-4 tap-spring"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center shrink-0">
              <Bike className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold">{t.partnerPortalTitle}</h2>
              <p className="text-xs text-blue-100 mt-1 leading-relaxed">
                {t.partnerCardDesc}
              </p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-blue-200 shrink-0" />
        </button>

        {/* Partner / Admin Mode card */}
        <button
          type="button"
          onClick={onSwitchToAdmin}
          className="w-full text-left bg-gradient-to-br from-[#0B1120] via-[#0F172A] to-[#1E293B] hover:from-[#0F172A] hover:to-[#334155] text-white rounded-3xl p-6 shadow-[0_14px_30px_-12px_rgba(15,23,42,0.45)] transition-all flex items-center justify-between gap-4 tap-spring"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-blue-300" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold">{t.techAdminMode}</h2>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                {t.techAdminDesc}
              </p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
        </button>
      </div>

      {/* Right column: Saved Addresses & Customer Support */}
      <div className="lg:col-span-7 space-y-5">
        <section className="bento-card p-6 sm:p-7">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4 text-[#2563EB]" />
              <h2 className="text-base font-extrabold text-slate-900">{t.savedAddresses}</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowAddAddress((v) => !v)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-blue-50 text-xs font-bold text-slate-800 hover:text-[#2563EB] inline-flex items-center gap-1.5 transition-colors tap-spring"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t.addAddress}</span>
            </button>
          </div>

          {showAddAddress && (
            <form
              onSubmit={handleAddressSubmit}
              className="mb-4 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.addressLabelInput}
                  </label>
                  <input
                    type="text"
                    required
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    placeholder={lang === 'te' ? 'ఇల్లు / ఆఫీస్' : 'Home / Shop'}
                    className="w-full h-11 px-3 rounded-lg bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    {t.localityInput}
                  </label>
                  <select
                    value={addrLocality}
                    onChange={(e) => setAddrLocality(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  >
                    {HYDERABAD_LOCALITIES.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {t.fullAddressInput}
                </label>
                <input
                  type="text"
                  required
                  value={addrDetails}
                  onChange={(e) => setAddrDetails(e.target.value)}
                  placeholder={t.fullAddressInput}
                  className="w-full h-11 px-3 rounded-lg bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddAddress(false)}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] px-4 py-1.5 rounded-lg bg-indigo-700 text-white text-xs font-semibold hover:bg-indigo-800"
                >
                  {t.saveAddressBtn}
                </button>
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-100">
            {savedAddresses.map((addr) => (
              <div
                key={addr.id}
                className="py-3.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                    <span>{lang === 'te' ? addr.labelTe : addr.labelEn}</span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-indigo-700">{addr.locality}</span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1">{addr.details}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveAddress(addr.id)}
                  aria-label={t.removeBtn}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Customer Support & Help */}
        <section className="bento-card overflow-hidden">
          <button
            type="button"
            onClick={() => setShowSupport((v) => !v)}
            className="w-full p-6 flex items-center justify-between gap-4 text-left hover:bg-slate-50/80 transition-colors"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-blue-50 text-[#2563EB] flex items-center justify-center shrink-0">
                <Headphones className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-extrabold text-slate-900">{t.supportHelp}</h2>
                <p className="text-xs text-slate-500 mt-0.5">{t.supportDesc}</p>
              </div>
            </div>
            <ChevronDown
              className={`w-5 h-5 text-slate-400 transition-transform ${
                showSupport ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showSupport && (
            <div className="px-6 pb-6 pt-1 border-t border-slate-100 space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <p className="text-xs text-slate-500">{t.helplineLabel}</p>
                  <p className="font-mono text-sm font-bold tabular-nums text-slate-900 mt-0.5">
                    9491954341
                  </p>
                </div>
                <a
                  href="tel:9491954341"
                  className="min-h-[42px] px-4 py-2 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 tap-spring"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{t.callBtn}</span>
                </a>
              </div>

              <div className="space-y-3">
                <div>
                  <h3 className="text-xs font-bold text-slate-900">{t.faq1Q}</h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{t.faq1A}</p>
                </div>
                <div className="pt-3 border-t border-slate-100">
                  <h3 className="text-xs font-bold text-slate-900">{t.faq2Q}</h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{t.faq2A}</p>
                </div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
