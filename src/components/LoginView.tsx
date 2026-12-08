import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { Language, UserProfile } from '../types';
import { TRANSLATIONS } from '../data/sspartData';
import { SspartLogo } from './SspartLogo';

export interface CustomerLoginPayload {
  phone: string;
  name?: string;
  email?: string;
  address?: string;
}

interface LoginViewProps {
  lang: Language;
  initialPhone?: string;
  profile?: UserProfile;
  loggedInPhone: string | null;
  onLoginSuccess: (payload: CustomerLoginPayload) => void;
  onLogout: () => void;
  onBackToHome: () => void;
}

type LoginStep = 'phone' | 'otp' | 'success';

export function LoginView({
  lang,
  profile,
  loggedInPhone,
  onLoginSuccess,
  onLogout,
  onBackToHome,
}: LoginViewProps) {
  const t = TRANSLATIONS[lang];
  const [step, setStep] = useState<LoginStep>('phone');
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState(
    loggedInPhone ? loggedInPhone.replace(/\D/g, '').slice(-10) : ''
  );
  const [emailInput, setEmailInput] = useState('');
  const [addressInput, setAddressInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [imgError, setImgError] = useState(false);
  const [switchAccountMode, setSwitchAccountMode] = useState(false);

  useEffect(() => {
    if (step !== 'success') return;
    const cleaned = phoneNumber.replace(/\D/g, '').slice(-10);
    const timer = window.setTimeout(() => {
      onLoginSuccess({
        phone: cleaned,
        name: fullName.trim() || undefined,
        email: emailInput.trim() || undefined,
        address: addressInput.trim() || undefined,
      });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [step, phoneNumber, fullName, emailInput, addressInput, onLoginSuccess]);

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = phoneNumber.replace(/\D/g, '');
    if (cleaned.length !== 10) {
      setErrorMsg(t.invalidPhoneMsg);
      return;
    }

    setPhoneNumber(cleaned);
    setGeneratedOtp('1234');
    setOtpInput('');
    setErrorMsg('');
    setStep('otp');
  };

  const handleResendOtp = () => {
    setGeneratedOtp('1234');
    setOtpInput('');
    setErrorMsg('');
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedOtp = otpInput.trim();
    if (cleanedOtp === generatedOtp && generatedOtp.length === 4) {
      setErrorMsg('');
      setStep('success');
    } else {
      setErrorMsg(t.wrongOtpMsg);
    }
  };

  const showSignedInSummary = Boolean(loggedInPhone) && !switchAccountMode && step === 'phone';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left Column: Sspart Courier Brand & Benefits */}
      <section className="lg:col-span-6 bento-card p-6 sm:p-8 flex flex-col justify-between gap-6">
        <div>
          <button
            type="button"
            onClick={onBackToHome}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 transition-colors mb-5 tap-spring"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t.backToCustomer}</span>
          </button>

          <div className="flex items-center gap-3.5 mb-4">
            <SspartLogo className="w-14 h-14 sm:w-16 sm:h-16 shadow-xs border border-slate-200/80" />
            <div className="min-w-0">
              <p className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 leading-tight">
                <span className="text-[#1D6FB8]">S Spot</span>{' '}
                <span className="text-[#EA580C]">Courier</span>
              </p>
              <p className="text-xs font-bold text-[#1D6FB8]">
                sspartcourier.online
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">{t.cityTag}</p>
            </div>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 text-balance leading-tight">
            {t.loginTitle}
          </h1>
          <p className="mt-2.5 text-sm text-slate-600 leading-relaxed max-w-lg">
            {t.loginSub}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-stretch">
          <div className="rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 min-h-[180px]">
            {!imgError ? (
              <img
                src="/src/assets/images/sspart_courier_mockup_1796148794369.jpg"
                alt="Sspart Courier mobile live map and pickup tracking preview"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <div className="w-full h-full min-h-[180px] bg-gradient-to-br from-blue-50 to-orange-50 flex flex-col items-center justify-center p-4 text-center">
                <ShieldCheck className="w-8 h-8 text-[#2563EB] mb-2" />
                <p className="text-xs font-semibold text-slate-800">
                  {t.subtitle}
                </p>
              </div>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/80 flex flex-col justify-between gap-3 text-xs text-slate-600">
            <div className="space-y-2.5">
              <div className="flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                <span>
                  {lang === 'te'
                    ? '10 అంకెల మొబైల్ నెంబర్‌తో వేగవంతమైన OTP వెరిఫికేషన్'
                    : 'Fast 10-digit mobile OTP verification for bookings'}
                </span>
              </div>
              <div className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
                <span>
                  {lang === 'te'
                    ? 'ప్రతి బుకింగ్‌లో మీ నంబర్ మరియు చిరునామా ఆటోమేటిక్‌గా నింపబడతాయి'
                    : 'Auto-fills your verified number across service & courier orders'}
                </span>
              </div>
            </div>
            <p className="font-mono text-[11px] tabular-nums text-slate-500 pt-2 border-t border-slate-200">
              ₹199 Home Reg · ₹30 Base Courier
            </p>
          </div>
        </div>
      </section>

      {/* Right Column: Interactive Phone -> OTP -> Success Card */}
      <section className="lg:col-span-6 bento-card p-6 sm:p-8 flex flex-col justify-center">
        <div className="max-w-md w-full mx-auto">
          {showSignedInSummary ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-xs font-medium text-emerald-700">
                    {t.loggedInAccountLabel}
                  </p>
                  {profile?.name && (
                    <p className="text-base font-bold text-slate-900 mt-0.5">
                      {profile.name}
                    </p>
                  )}
                  <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                    +91 {loggedInPhone}
                  </p>
                  {(profile?.email || profile?.defaultLocality) && (
                    <p className="text-xs text-slate-600 mt-1 break-words">
                      {[profile?.email, profile?.defaultLocality]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setSwitchAccountMode(true);
                    setFullName('');
                    setPhoneNumber('');
                    setEmailInput('');
                    setAddressInput('');
                    setErrorMsg('');
                  }}
                  className="min-h-[46px] flex-1 px-4 py-2.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-bold shadow-[0_10px_22px_-8px_rgba(37,99,235,0.45)] transition-colors whitespace-nowrap tap-spring"
                >
                  {t.changeNumberBtn}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLogout();
                    setSwitchAccountMode(false);
                    setStep('phone');
                  }}
                  className="min-h-[46px] px-4 py-2.5 rounded-2xl border border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap tap-spring"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t.logoutBtn}</span>
                </button>
              </div>
            </div>
          ) : (
            <div>
              {/* Step 1: Mobile Number */}
              {step === 'phone' && (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div className="flex items-center gap-3 mb-2">
                    <SspartLogo className="w-12 h-12 border border-slate-200/80 shadow-2xs" />
                    <div>
                      <h2 className="text-lg font-extrabold text-slate-900 leading-tight">
                        {t.loginTitle}
                      </h2>
                      <p className="text-xs font-semibold text-[#1D6FB8]">
                        S Spot Courier - sspartcourier.online
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {lang === 'te' ? 'స్టెప్ 1 / 2 · మొబైల్ నెంబర్' : 'Step 1 of 2 · Mobile Number'}
                      </p>
                    </div>
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800"
                    >
                      {errorMsg}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="login-full-name"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      {t.fullNameLabel}
                    </label>
                    <input
                      id="login-full-name"
                      type="text"
                      maxLength={100}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="మీ పూర్తి పేరు రాయండి (Enter Full Name)"
                      className="w-full h-12 px-3.5 rounded-2xl bg-slate-50/80 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-phone-number"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      {t.loginPhoneLabel}
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="h-12 px-3.5 rounded-2xl bg-slate-100 border border-slate-200 text-sm font-mono font-semibold text-slate-700 flex items-center shrink-0">
                        +91
                      </span>
                      <input
                        id="login-phone-number"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={phoneNumber}
                        onChange={(e) => {
                          setPhoneNumber(e.target.value.replace(/\D/g, '').slice(0, 10));
                          if (errorMsg) setErrorMsg('');
                        }}
                        placeholder={t.loginPhonePlaceholder}
                        className="w-full h-12 px-3.5 rounded-2xl bg-slate-50/80 border border-slate-200 text-base font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="login-email-input"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        {t.emailLabel}
                      </label>
                      <input
                        id="login-email-input"
                        type="email"
                        maxLength={160}
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder={t.emailPlaceholder}
                        className="w-full h-11 px-3 rounded-2xl bg-slate-50/80 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="login-address-input"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        {t.addressInputLabel}
                      </label>
                      <input
                        id="login-address-input"
                        type="text"
                        maxLength={400}
                        value={addressInput}
                        onChange={(e) => setAddressInput(e.target.value)}
                        placeholder={t.addressInputPlaceholder}
                        className="w-full h-11 px-3 rounded-2xl bg-slate-50/80 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-bold shadow-[0_12px_24px_-8px_rgba(37,99,235,0.45)] transition-colors tap-spring"
                  >
                    {t.sendOtpBtn}
                  </button>
                </form>
              )}

              {/* Step 2: Enter OTP */}
              {step === 'otp' && (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className="flex items-center gap-2.5 mb-2">
                    <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-200 text-[#EA580C] flex items-center justify-center shrink-0">
                      <KeyRound className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        {t.enterOtpLabel}
                      </h2>
                      <p className="text-xs font-mono tabular-nums text-slate-500">
                        +91 {phoneNumber}
                      </p>
                    </div>
                  </div>

                  <div
                    role="status"
                    className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-3"
                  >
                    <p className="text-xs font-medium text-blue-950">
                      {t.otpSentNotice}{' '}
                      <strong className="font-mono text-sm tabular-nums text-[#1D6FB8]">
                        {generatedOtp}
                      </strong>
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpInput(generatedOtp);
                        setErrorMsg('');
                      }}
                      className="min-h-[34px] px-2.5 py-1 rounded-lg bg-white border border-blue-200 text-xs font-semibold text-[#1D6FB8] hover:bg-blue-100 transition-colors whitespace-nowrap shrink-0"
                    >
                      {generatedOtp}
                    </button>
                  </div>

                  {errorMsg && (
                    <div
                      role="alert"
                      className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-800"
                    >
                      {errorMsg}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="login-otp-input"
                      className="block text-sm font-semibold text-slate-800 mb-1.5"
                    >
                      {t.enterOtpLabel}
                    </label>
                    <input
                      id="login-otp-input"
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={otpInput}
                      onChange={(e) => {
                        setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder={t.otpPlaceholder}
                      className="w-full h-12 px-3.5 rounded-2xl bg-slate-50/80 border border-slate-200 text-base font-mono tracking-[0.25em] tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-bold shadow-[0_12px_24px_-8px_rgba(37,99,235,0.45)] transition-colors tap-spring"
                  >
                    {t.verifyOtpBtn}
                  </button>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setStep('phone');
                        setErrorMsg('');
                      }}
                      className="min-h-[40px] px-2 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors"
                    >
                      {t.changeNumberBtn}
                    </button>
                    <button
                      type="button"
                      onClick={handleResendOtp}
                      className="min-h-[40px] px-2 text-xs font-semibold text-[#1D6FB8] hover:text-[#1557b0] inline-flex items-center gap-1 transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{t.resendOtpBtn}</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Step 3: Success */}
              {step === 'success' && (
                <div className="py-8 text-center space-y-3" role="status">
                  <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <h2 className="text-xl font-bold text-emerald-700">
                    {t.loginSuccessTitle}
                  </h2>
                  <p className="text-sm text-slate-600">
                    {t.loginRedirectingMsg}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
