import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, LogOut, ShieldCheck, X } from 'lucide-react';
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  type ConfirmationResult,
} from 'firebase/auth';
import { auth } from '../firebase';
import { Language, UserProfile } from '../types';
import { AUTHORIZED_DEV_PHONE, TRANSLATIONS } from '../data/sspartData';
import { SspartLogo } from './SspartLogo';

// Switch to true once Firebase Phone Authentication is enabled in Firebase Console
export const ENABLE_FIREBASE_OTP = false;

export interface CustomerLoginPayload {
  phone: string;
  name: string;
  isDeveloperBypass?: boolean;
}

interface LoginViewProps {
  lang: Language;
  profile?: UserProfile;
  loggedInPhone: string | null;
  onLoginSuccess: (payload: CustomerLoginPayload) => Promise<void> | void;
  onLogout: () => void;
  onBackToHome?: () => void;
  onClose?: () => void;
  isBookingPrompt?: boolean;
}

export function LoginView({
  lang,
  profile,
  loggedInPhone,
  onLoginSuccess,
  onLogout,
  onBackToHome,
  onClose,
  isBookingPrompt = false,
}: LoginViewProps) {
  const t = TRANSLATIONS[lang];
  const [fullName, setFullName] = useState(profile?.name || '');
  const [phoneNumber, setPhoneNumber] = useState(
    loggedInPhone ? loggedInPhone.replace(/\D/g, '').slice(-10) : ''
  );
  const [otpInput, setOtpInput] = useState('');
  const [confirmationResult, setConfirmationResult] =
    useState<ConfirmationResult | null>(null);
  const [otpSentToPhone, setOtpSentToPhone] = useState<string | null>(null);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [switchAccountMode, setSwitchAccountMode] = useState(false);

  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);

  const clearRecaptcha = () => {
    if (recaptchaVerifierRef.current) {
      try {
        recaptchaVerifierRef.current.clear();
      } catch {
        // Ignore cleanup errors on already-disposed verifier
      }
      recaptchaVerifierRef.current = null;
    }
    if (recaptchaContainerRef.current) {
      recaptchaContainerRef.current.innerHTML = '';
    }
  };

  useEffect(() => {
    return () => {
      clearRecaptcha();
    };
  }, []);

  const mapPhoneAuthError = (err: unknown): string => {
    const code =
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      typeof (err as { code?: unknown }).code === 'string'
        ? (err as { code: string }).code
        : '';

    switch (code) {
      case 'auth/operation-not-allowed':
        return t.phoneAuthDisabledMsg;
      case 'auth/unauthorized-domain':
        return t.phoneAuthDomainErrorMsg;
      case 'auth/billing-not-enabled':
        return t.phoneAuthBillingErrorMsg;
      case 'auth/too-many-requests':
        return t.phoneAuthTooManyMsg;
      case 'auth/invalid-phone-number':
        return t.invalidPhoneMsg;
      case 'auth/invalid-verification-code':
        return t.wrongOtpMsg;
      case 'auth/code-expired':
      case 'auth/session-expired':
        return t.otpExpiredMsg;
      default:
        return err instanceof Error && err.message
          ? err.message
          : t.wrongOtpMsg;
    }
  };

  const handleDeveloperBypass = async () => {
    setErrorMsg('');
    setIsVerifyingOtp(true);
    try {
      await onLoginSuccess({
        phone: AUTHORIZED_DEV_PHONE,
        name: fullName.trim() || 'S Spot Developer',
        isDeveloperBypass: true,
      });
      setSwitchAccountMode(false);
    } catch (err) {
      setErrorMsg(mapPhoneAuthError(err));
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleSendOtp = async () => {
    const cleanedPhone = phoneNumber.replace(/\D/g, '').slice(-10);
    if (cleanedPhone === AUTHORIZED_DEV_PHONE) {
      await handleDeveloperBypass();
      return;
    }

    const cleanedName = fullName.trim();
    if (!cleanedName) {
      setErrorMsg(t.invalidNameMsg);
      return;
    }

    if (cleanedPhone.length !== 10) {
      setErrorMsg(t.invalidPhoneMsg);
      return;
    }

    if (!ENABLE_FIREBASE_OTP) {
      setErrorMsg('');
      setIsVerifyingOtp(true);
      try {
        await onLoginSuccess({
          phone: cleanedPhone,
          name: cleanedName,
          isDeveloperBypass: false,
        });
        setSwitchAccountMode(false);
      } catch (err) {
        setErrorMsg(mapPhoneAuthError(err));
      } finally {
        setIsVerifyingOtp(false);
      }
      return;
    }

    if (!recaptchaContainerRef.current) return;

    setErrorMsg('');
    setIsSendingOtp(true);
    setPhoneNumber(cleanedPhone);

    try {
      clearRecaptcha();
      const verifier = new RecaptchaVerifier(auth, recaptchaContainerRef.current, {
        size: 'invisible',
      });
      recaptchaVerifierRef.current = verifier;

      const result = await signInWithPhoneNumber(
        auth,
        `+91${cleanedPhone}`,
        verifier
      );
      setConfirmationResult(result);
      setOtpSentToPhone(cleanedPhone);
      setOtpInput('');
    } catch (err) {
      clearRecaptcha();
      setConfirmationResult(null);
      setOtpSentToPhone(null);
      setErrorMsg(mapPhoneAuthError(err));
    } finally {
      setIsSendingOtp(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPhone = phoneNumber.replace(/\D/g, '').slice(-10);

    // Developer bypass: 9491954341 always proceeds immediately without OTP friction
    if (cleanedPhone === AUTHORIZED_DEV_PHONE) {
      await handleDeveloperBypass();
      return;
    }

    const cleanedName = fullName.trim();
    if (!cleanedName) {
      setErrorMsg(t.invalidNameMsg);
      return;
    }

    if (cleanedPhone.length !== 10) {
      setErrorMsg(t.invalidPhoneMsg);
      return;
    }

    if (!ENABLE_FIREBASE_OTP) {
      setErrorMsg('');
      setIsVerifyingOtp(true);
      try {
        await onLoginSuccess({
          phone: cleanedPhone,
          name: cleanedName,
          isDeveloperBypass: false,
        });
        setSwitchAccountMode(false);
      } catch (err) {
        setErrorMsg(mapPhoneAuthError(err));
      } finally {
        setIsVerifyingOtp(false);
      }
      return;
    }

    if (!confirmationResult || otpSentToPhone !== cleanedPhone) {
      setErrorMsg(t.otpRequiredFirstMsg);
      return;
    }

    const cleanedOtp = otpInput.replace(/\D/g, '');
    if (cleanedOtp.length !== 6) {
      setErrorMsg(t.invalidOtpFormatMsg);
      return;
    }

    setErrorMsg('');
    setIsVerifyingOtp(true);

    try {
      await confirmationResult.confirm(cleanedOtp);
      await onLoginSuccess({
        phone: cleanedPhone,
        name: cleanedName,
        isDeveloperBypass: false,
      });
      setSwitchAccountMode(false);
    } catch (err) {
      setErrorMsg(mapPhoneAuthError(err));
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const isDevPhoneSignedIn =
    loggedInPhone?.replace(/\D/g, '').slice(-10) === AUTHORIZED_DEV_PHONE;
  const showSignedInSummary = Boolean(loggedInPhone) && !switchAccountMode;

  return (
    <div className="max-w-md w-full mx-auto">
      <section className="bento-card p-6 sm:p-8 relative">
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {showSignedInSummary ? (
          <div className="space-y-5">
            <div className="flex items-center gap-3 pr-8">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-emerald-700">
                  {isDevPhoneSignedIn
                    ? 'Developer / Admin Session Active'
                    : t.loggedInAccountLabel}
                </p>
                {profile?.name && (
                  <p className="text-base font-bold text-slate-900 mt-0.5 truncate">
                    {profile.name}
                  </p>
                )}
                <p className="text-xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                  +91 {loggedInPhone}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSwitchAccountMode(true);
                  setFullName('');
                  setPhoneNumber('');
                  setOtpInput('');
                  setConfirmationResult(null);
                  setOtpSentToPhone(null);
                  setErrorMsg('');
                }}
                className="min-h-[46px] flex-1 px-4 py-2.5 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-bold shadow-[0_10px_22px_-8px_rgba(37,99,235,0.45)] transition-colors whitespace-nowrap tap-spring cursor-pointer"
              >
                {t.changeNumberBtn}
              </button>
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  setSwitchAccountMode(false);
                  setConfirmationResult(null);
                  setOtpSentToPhone(null);
                  setOtpInput('');
                }}
                className="min-h-[46px] px-4 py-2.5 rounded-2xl border border-slate-200 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-700 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap tap-spring cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>{t.logoutBtn}</span>
              </button>
            </div>

            {onBackToHome && (
              <button
                type="button"
                onClick={onBackToHome}
                className="w-full min-h-[44px] px-4 py-2 rounded-2xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
              >
                {t.backToCustomer}
              </button>
            )}
          </div>
        ) : (
          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div className="flex items-center gap-3 mb-2 pr-8">
              <SspartLogo className="w-12 h-12 border border-slate-200/80 shadow-2xs shrink-0" />
              <div className="min-w-0">
                <h1 className="text-lg font-extrabold text-slate-900 leading-tight">
                  {isBookingPrompt ? t.bookingSignInPromptTitle : t.loginTitle}
                </h1>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isBookingPrompt ? t.bookingSignInPromptSub : t.loginSub}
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

            {ENABLE_FIREBASE_OTP && otpSentToPhone && (
              <div
                role="status"
                className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800"
              >
                {t.otpSentNotice}{' '}
                <span className="font-mono font-semibold">+91 {otpSentToPhone}</span>
              </div>
            )}

            {/* 1. Name (పేరు) */}
            <div>
              <label
                htmlFor="login-full-name"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                {t.loginNameLabel}
              </label>
              <input
                id="login-full-name"
                type="text"
                maxLength={100}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder={t.loginNamePlaceholder}
                autoComplete="name"
                className="w-full h-12 px-3.5 rounded-2xl bg-slate-50/80 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            {/* 2. Phone Number (ఫోన్ నంబర్) */}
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
                  maxLength={13}
                  value={phoneNumber}
                  onChange={(e) => {
                    const rawDigits = e.target.value.replace(/\D/g, '');
                    const nextDigits =
                      rawDigits.length >= 12 && rawDigits.startsWith('91')
                        ? rawDigits.slice(2, 12)
                        : rawDigits.length >= 11 && rawDigits.startsWith('0')
                        ? rawDigits.slice(1, 11)
                        : rawDigits.slice(0, 10);
                    setPhoneNumber(nextDigits);
                    if (otpSentToPhone && nextDigits !== otpSentToPhone) {
                      setConfirmationResult(null);
                      setOtpSentToPhone(null);
                    }
                    if (errorMsg) setErrorMsg('');
                  }}
                  placeholder={t.loginPhonePlaceholder}
                  autoComplete="tel-national"
                  className="w-full h-12 px-3.5 rounded-2xl bg-slate-50/80 border border-slate-200 text-base font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
            </div>

            {ENABLE_FIREBASE_OTP ? (
              <>
                <button
                  type="button"
                  onClick={() => void handleSendOtp()}
                  disabled={isSendingOtp || isVerifyingOtp}
                  className="w-full min-h-[48px] px-5 py-3 rounded-2xl bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-60 text-white text-sm font-bold shadow-[0_12px_24px_-8px_rgba(234,88,12,0.45)] transition-colors inline-flex items-center justify-center gap-2 tap-spring cursor-pointer"
                >
                  {isSendingOtp && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isSendingOtp ? t.sendingOtpBtn : t.sendOtpBtn}</span>
                </button>

                <div className="pt-1 border-t border-slate-200/80 space-y-3">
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
                      maxLength={6}
                      value={otpInput}
                      onChange={(e) => {
                        setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6));
                        if (errorMsg) setErrorMsg('');
                      }}
                      placeholder={t.otpPlaceholder}
                      autoComplete="one-time-code"
                      className="w-full h-12 px-3.5 rounded-2xl bg-slate-50/80 border border-slate-200 text-base font-mono tracking-[0.25em] tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isVerifyingOtp || isSendingOtp}
                    className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-bold shadow-[0_12px_24px_-8px_rgba(37,99,235,0.45)] transition-colors inline-flex items-center justify-center gap-2 tap-spring cursor-pointer"
                  >
                    {isVerifyingOtp && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>{isVerifyingOtp ? t.verifyingOtpBtn : t.verifyOtpBtn}</span>
                  </button>
                </div>
              </>
            ) : (
              <button
                type="submit"
                disabled={isVerifyingOtp}
                className="w-full min-h-[50px] px-5 py-3 rounded-2xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 text-white text-sm font-bold shadow-[0_12px_24px_-8px_rgba(37,99,235,0.45)] transition-colors inline-flex items-center justify-center gap-2 tap-spring cursor-pointer"
              >
                {isVerifyingOtp && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{t.continueSignInBtn}</span>
              </button>
            )}

            {/* One-tap Developer / Admin Bypass (9491954341) */}
            <div className="pt-2 border-t border-slate-200/80">
              <button
                type="button"
                onClick={() => void handleDeveloperBypass()}
                disabled={isVerifyingOtp || isSendingOtp}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer tap-spring"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{t.devBypassBtn}</span>
              </button>
            </div>

            <div
              ref={recaptchaContainerRef}
              id="sspart-recaptcha-container"
              className="sr-only"
              aria-hidden="true"
            />
          </form>
        )}
      </section>
    </div>
  );
}
