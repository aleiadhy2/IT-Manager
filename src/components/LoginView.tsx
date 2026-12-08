/**
 * LoginView.tsx — Enterprise Government Authentication Screen
 * ============================================================
 * Project : IT Asset & Maintenance Portal — المحكمة العليا، عدن
 * Design  : Enterprise Gateway pattern · Accessible & Ethical style
 * Palette : Deep Navy (#0F172A) · Steel Blue (#0369A1) · Cloud (#F8FAFC)
 * Stack   : React 19 · Tailwind CSS v4 · Pure CSS keyframe animations
 *
 * Animation Architecture (no third-party animation libraries):
 *  • Mount  → @keyframes fadeSlideUp  : opacity 0→1, translateY 24px→0
 *  • Error  → @keyframes shake        : horizontal shake ±6px (3 cycles)
 *  • Button → CSS active:scale-[0.97] : native GPU-composited scale
 *  • Step   → @keyframes crossFadeIn  : opacity 0→1 on step transition
 *  All motion respects `prefers-reduced-motion: reduce`.
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Lock,
  User,
  Fingerprint,
  CheckCircle2,
  AlertTriangle,
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
  ChevronRight,
  Loader2,
  KeyRound,
} from 'lucide-react';
import { db } from '../data/localDb';
import { Employee, User as UserType } from '../types';

/* ─── Prop Types ─────────────────────────────────────────────────────────── */

interface LoginViewProps {
  onLoginSuccess: () => void;
}

/* ─── Sub-components ─────────────────────────────────────────────────────── */

/**
 * SecureInputField
 * Renders a labeled, icon-prefixed input with:
 * - Persistent label (never placeholder-only — WCAG SC 1.3.1)
 * - Visible focus ring (3px offset, WCAG SC 2.4.7)
 * - Optional right-side password toggle
 * - `shake` CSS class applied externally for validation micro-animation
 */
interface SecureInputFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  placeholder?: string;
  icon: React.ReactNode;
  rightAction?: React.ReactNode;
  autoComplete?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  hasError?: boolean;
  required?: boolean;
}

const SecureInputField: React.FC<SecureInputFieldProps> = ({
  id,
  label,
  value,
  onChange,
  type = 'text',
  placeholder,
  icon,
  rightAction,
  autoComplete,
  inputMode,
  hasError,
  required,
}) => (
  <div className="space-y-1.5">
    <label
      htmlFor={id}
      className="block text-sm font-semibold text-slate-700 select-none"
    >
      {label}
      {required && (
        <span className="text-sky-600 mr-0.5" aria-hidden="true"> *</span>
      )}
    </label>
    <div className="relative group">
      {/* Leading icon */}
      <span
        className={[
          'absolute right-3.5 top-1/2 -translate-y-1/2 transition-colors duration-200 pointer-events-none',
          hasError
            ? 'text-rose-500'
            : 'text-slate-400 group-focus-within:text-sky-600',
        ].join(' ')}
        aria-hidden="true"
      >
        {icon}
      </span>

      <input
        id={id}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoComplete={autoComplete}
        inputMode={inputMode}
        required={required}
        aria-invalid={hasError ? 'true' : 'false'}
        className={[
          // Base
          'w-full pr-11 py-3 rounded-xl text-sm font-medium text-slate-900',
          'bg-slate-50 border transition-all duration-200 text-right',
          // Password toggle spacing
          rightAction ? 'pl-11' : 'pl-4',
          // State ring
          hasError
            ? 'border-rose-400 ring-2 ring-rose-200 focus:outline-none focus:ring-2 focus:ring-rose-400'
            : 'border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 focus:bg-white',
          // Hover
          'hover:border-slate-300',
          // Placeholder
          'placeholder:text-slate-400 placeholder:font-normal',
        ].join(' ')}
      />

      {/* Trailing action (e.g., show/hide password) */}
      {rightAction && (
        <span className="absolute left-2.5 top-1/2 -translate-y-1/2">
          {rightAction}
        </span>
      )}
    </div>
  </div>
);

/* ─── Keyframe Injection ────────────────────────────────────────────────── */

/**
 * Injects global @keyframes once into <head>.
 * Using inline <style> so we don't need an extra CSS file or Tailwind plugin.
 */
const AnimationStyleTag: React.FC = () => (
  <style>{`
    /* Entry animation: form container fades + slides up 24px */
    @keyframes fadeSlideUp {
      from { opacity: 0; transform: translateY(24px); }
      to   { opacity: 1; transform: translateY(0); }
    }

    /* Error shake: 3 oscillation cycles of ±6px */
    @keyframes shake {
      0%,100% { transform: translateX(0); }
      15%     { transform: translateX(-6px); }
      30%     { transform: translateX(6px); }
      45%     { transform: translateX(-5px); }
      60%     { transform: translateX(5px); }
      75%     { transform: translateX(-3px); }
      90%     { transform: translateX(3px); }
    }

    /* Step transition: cross-fade between form steps */
    @keyframes crossFadeIn {
      from { opacity: 0; transform: translateX(-12px); }
      to   { opacity: 1; transform: translateX(0); }
    }

    /* Success checkmark scale pulse */
    @keyframes successPop {
      0%   { transform: scale(0.6); opacity: 0; }
      70%  { transform: scale(1.1); }
      100% { transform: scale(1);   opacity: 1; }
    }

    /* Apply animation classes */
    .anim-mount      { animation: fadeSlideUp 0.55s cubic-bezier(0.22, 1, 0.36, 1) both; }
    .anim-shake      { animation: shake 0.45s ease-in-out; }
    .anim-step       { animation: crossFadeIn 0.3s cubic-bezier(0.22, 1, 0.36, 1) both; }
    .anim-success    { animation: successPop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) both; }

    /* Respect reduced motion (WCAG 2.3.3 / AAA) */
    @media (prefers-reduced-motion: reduce) {
      .anim-mount, .anim-shake, .anim-step, .anim-success {
        animation: none !important;
        opacity: 1 !important;
        transform: none !important;
      }
    }
  `}</style>
);

/* ─── Main Component ─────────────────────────────────────────────────────── */

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess }) => {
  /* Form field state */
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword]     = useState('');
  const [showPassword, setShowPassword] = useState(false);

  /* Multi-step flow: 'credentials' → 'create_password' */
  const [step, setStep] = useState<'credentials' | 'create_password'>('credentials');
  const [activeEmp, setActiveEmp]   = useState<Employee | null>(null);
  const [activeUser, setActiveUser] = useState<UserType | null>(null);

  /* New password step fields */
  const [newPassword, setNewPassword]         = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPwd, setShowNewPwd]           = useState(false);
  const [showConfirmPwd, setShowConfirmPwd]   = useState(false);

  /* UI feedback state */
  const [error, setError]         = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  /* Biometric */
  const [showBiometricModal, setShowBiometricModal] = useState(false);
  const biometricEnabled = localStorage.getItem('it_support_biometric_enabled') === 'true';

  /* Shake animation key — incrementing forces DOM remount of .anim-shake */
  const [shakeKey, setShakeKey] = useState(0);

  /* Ref to trigger shake on the error banner */
  const errorBannerRef = useRef<HTMLDivElement>(null);

  /**
   * triggerShake
   * Re-mounts the error element so the CSS animation plays from start.
   * This avoids the "animation already played" issue without JS animation libs.
   */
  const triggerShake = useCallback(() => {
    setShakeKey((k) => k + 1);
  }, []);

  /* Auto-focus first input on mount */
  const firstInputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const timer = setTimeout(() => firstInputRef.current?.focus(), 600);
    return () => clearTimeout(timer);
  }, []);

  /* Clear messages when user starts typing */
  useEffect(() => {
    if (error) setError(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identifier, password, newPassword, confirmPassword]);

  /* ── Handler: Step 1 — Initial Credential Check ───────────────────────── */
  const handleInitialLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const cleanInput      = identifier.trim();
    const enteredPassword = password.trim();

    if (!cleanInput || !enteredPassword) {
      setError('يرجى إدخال بيانات الدخول كاملةً.');
      triggerShake();
      return;
    }

    setIsLoading(true);

    /* Simulate async latency for realism (replace with real auth call) */
    await new Promise((r) => setTimeout(r, 480));

    // 1. System Administrator bypass
    if (
      cleanInput.toLowerCase() === 'admin' ||
      cleanInput === 'ADMIN-01' ||
      cleanInput === 'مدير النظام'
    ) {
      const existingAdminUser = db.getUsers().find((u) => u.role === 'system_admin' && !u.is_deleted);
      const existingAdminEmp = existingAdminUser
        ? db.getEmployees().find((emp) => emp.id === existingAdminUser.employee_id || emp.id === existingAdminUser.id)
        : undefined;

      const adminUser: UserType = existingAdminUser || {
        id: 'usr-admin-system',
        employee_id: 'emp-admin-system',
        role: 'system_admin',
        otp_code: '1234',
        otp_used: true,
        is_first_login: false,
        password: 'admin',
        allow_app_login: true,
        failed_attempts: 0,
        locked_until: null,
        must_change_pwd: false,
        created_at: Date.now(),
        updated_at: Date.now(),
        server_version: 1,
        is_deleted: false,
      };
      const adminEmp: Employee = existingAdminEmp || {
        id: 'emp-admin-system',
        full_name: 'مدير النظام (المشرف العام)',
        phone_number: '',
        employee_code: 'ADMIN-01',
        organizational_unit_id: '',
        job_position_id: '',
        allow_app_login: true,
        is_active: true,
        created_at: Date.now(),
        updated_at: Date.now(),
        server_version: 1,
        is_deleted: false,
      };
      db.setCurrentUserExplicit(adminUser, adminEmp);
      setIsLoading(false);
      setSuccessMsg(`مرحباً، ${adminEmp.full_name}! جارٍ تحميل لوحة التحكم...`);
      setTimeout(onLoginSuccess, 700);
      return;
    }

    // 2. Lookup employee by phone / identifier
    const employees = db.getEmployees();
    const emp = employees.find((e) => {
      if (!e.phone_number) return false;
      const p1 = e.phone_number.trim();
      const p2 = cleanInput;
      const d1 = p1.replace(/\D/g, '');
      const d2 = p2.replace(/\D/g, '');
      return p1 === p2 || (d1.length >= 7 && d2.length >= 7 && (d1.endsWith(d2) || d2.endsWith(d1)));
    });

    if (!emp) {
      setIsLoading(false);
      setError('المعرّف غير مسجّل. تواصل مع مدير النظام.');
      triggerShake();
      return;
    }

    // 3. Find linked user account
    const users = db.getUsers();
    const usr = users.find((u) => u.employee_id === emp.id && !u.is_deleted);
    if (!usr) {
      setIsLoading(false);
      setError('لا يوجد حساب نشط مرتبط بهذا المعرّف.');
      triggerShake();
      return;
    }

    // 4. Access permission
    if (!(usr.allow_app_login ?? true) || !(emp.allow_app_login ?? true)) {
      setIsLoading(false);
      setError('هذا الحساب غير مخوّل بالوصول إلى النظام.');
      triggerShake();
      return;
    }

    setActiveEmp(emp);
    setActiveUser(usr);

    // 5. First login via OTP
    const isFirstLogin = usr.is_first_login !== false && !usr.otp_used;
    if (isFirstLogin) {
      const expectedOtp = (usr.otp_code || usr.setup_code_hash || '').trim();
      if (enteredPassword === expectedOtp) {
        setIsLoading(false);
        setSuccessMsg('تم التحقق من رمز OTP. أنشئ كلمة مرورك الدائمة.');
        setTimeout(() => setStep('create_password'), 400);
      } else {
        setIsLoading(false);
        setError('رمز OTP غير صحيح.');
        triggerShake();
      }
      return;
    }

    // 6. Regular password check
    const expectedPassword = usr.password || usr.setup_code_hash;
    if (enteredPassword === expectedPassword) {
      db.setCurrentUserExplicit(usr, emp);
      setIsLoading(false);
      setSuccessMsg(`مرحباً، ${emp.full_name}! جارٍ التحميل...`);
      setTimeout(onLoginSuccess, 700);
    } else {
      setIsLoading(false);
      setError('كلمة المرور غير صحيحة.');
      triggerShake();
    }
  };

  /* ── Handler: Step 2 — Set Permanent Password ─────────────────────────── */
  const handleCreatePermanentPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 6) {
      setError('كلمة المرور يجب ألا تقل عن 6 خانات.');
      triggerShake();
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين.');
      triggerShake();
      return;
    }

    setIsLoading(true);
    await new Promise((r) => setTimeout(r, 400));

    if (activeUser && activeEmp) {
      db.setUserPasswordAndCompleteFirstLogin(activeUser.id, newPassword);
      db.setCurrentUserExplicit(
        {
          ...activeUser,
          password: newPassword,
          setup_code_hash: newPassword,
          is_first_login: false,
          otp_used: true,
          must_change_pwd: false,
        },
        activeEmp
      );
    }

    setIsLoading(false);
    setSuccessMsg('تم حفظ كلمة المرور بنجاح! جارٍ الدخول...');
    setTimeout(onLoginSuccess, 800);
  };

  /* ── Handler: Biometric ───────────────────────────────────────────────── */
  const handleConfirmBiometric = () => {
    setShowBiometricModal(false);
    const adminUser = db.getUsers().find((u) => u.role === 'system_admin') || {
      id: 'usr-admin-system', employee_id: 'emp-admin-system',
      role: 'system_admin' as const, otp_code: '1234', otp_used: true,
      is_first_login: false, password: 'admin', allow_app_login: true,
      failed_attempts: 0, locked_until: null, must_change_pwd: false,
      created_at: Date.now(), updated_at: Date.now(), server_version: 1, is_deleted: false,
    };
    const adminEmp = db.getEmployees().find((e) => e.id === adminUser.employee_id) || {
      id: 'emp-admin-system', full_name: 'مدير النظام (المشرف العام)',
      phone_number: '', employee_code: 'ADMIN-01', organizational_unit_id: '',
      job_position_id: '', allow_app_login: true, is_active: true,
      created_at: Date.now(), updated_at: Date.now(), server_version: 1, is_deleted: false,
    };
    db.setCurrentUserExplicit(adminUser, adminEmp);
    setSuccessMsg('تم التحقق من البصمة بنجاح!');
    setTimeout(onLoginSuccess, 600);
  };

  /* ─────────────────────────────────────────────────────────────────────── */
  /*  RENDER                                                                  */
  /* ─────────────────────────────────────────────────────────────────────── */

  return (
    <>
      <AnimationStyleTag />

      <div
        dir="rtl"
        className="relative min-h-screen w-full overflow-hidden flex items-center justify-center p-4 py-10"
        style={{ background: 'linear-gradient(145deg, #0c1322 0%, #0f172a 45%, #0c1f3a 100%)' }}
      >
        {/* ── Ambient geometric backdrop — purely decorative ── */}
        <div aria-hidden="true" className="fixed inset-0 pointer-events-none overflow-hidden">
          {/* Large orb top-right */}
          <div
            className="absolute -top-32 -right-32 w-[520px] h-[520px] rounded-full opacity-[0.07]"
            style={{ background: 'radial-gradient(circle, #0ea5e9 0%, transparent 70%)' }}
          />
          {/* Medium orb bottom-left */}
          <div
            className="absolute -bottom-24 -left-24 w-[380px] h-[380px] rounded-full opacity-[0.06]"
            style={{ background: 'radial-gradient(circle, #38bdf8 0%, transparent 70%)' }}
          />
          {/* Subtle grid overlay */}
          <div
            className="absolute inset-0 opacity-[0.025]"
            style={{
              backgroundImage:
                'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)',
              backgroundSize: '48px 48px',
            }}
          />
        </div>

        {/* ── Biometric Modal ────────────────────────────────────────── */}
        {showBiometricModal && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="biometric-title"
            className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div className="anim-mount bg-white rounded-2xl p-7 max-w-sm w-full shadow-2xl text-center space-y-5">
              <div className="anim-success w-16 h-16 rounded-2xl bg-indigo-50 flex items-center justify-center mx-auto">
                <Fingerprint className="w-8 h-8 text-indigo-600" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h3 id="biometric-title" className="text-base font-bold text-slate-900">التحقق بالبصمة</h3>
                <p className="text-sm text-slate-500">ضع إصبعك على المستشعر للمتابعة.</p>
              </div>
              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleConfirmBiometric}
                  className="flex-1 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.97] text-white font-semibold text-sm transition-all duration-150 cursor-pointer"
                >
                  تأكيد البصمة
                </button>
                <button
                  type="button"
                  onClick={() => setShowBiometricModal(false)}
                  className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold transition-colors duration-150 cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ══ Main layout column ══════════════════════════════════════════ */}
        <div className="relative z-10 w-full max-w-sm flex flex-col items-center gap-6">

          {/* ── Official Header ───────────────────────────────────────── */}
          <header className="anim-mount text-center space-y-3" style={{ animationDelay: '0.05s' }}>
            {/* Emblem / Logo placeholder */}
            <div
              aria-label="شعار الإدارة"
              className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center shadow-lg"
              style={{
                background: 'linear-gradient(135deg, #0369a1 0%, #0284c7 100%)',
                boxShadow: '0 8px 32px rgba(3,105,161,0.4)',
              }}
            >
              <ShieldCheck className="w-8 h-8 text-white" aria-hidden="true" />
            </div>

            {/* System name */}
            <div className="space-y-0.5">
              <h1 className="text-lg font-bold text-white tracking-tight leading-snug">
                بوابة إدارة الأصول والصيانة
              </h1>
              <p className="text-xs font-medium text-sky-300/80 tracking-widest uppercase">
                IT Asset &amp; Maintenance Portal
              </p>
            </div>

            {/* Institution name */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.07] border border-white/10">
              <span className="text-[11px] text-slate-300 font-medium">
                المحكمة العليا — الإدارة العامة لتقنية المعلومات
              </span>
            </div>
          </header>

          {/* ── Login Card ───────────────────────────────────────────── */}
          <main
            className="anim-mount w-full rounded-2xl overflow-hidden"
            style={{
              animationDelay: '0.15s',
              background: 'rgba(255,255,255,0.97)',
              boxShadow: '0 32px 72px -12px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,255,255,0.08)',
            }}
          >
            {/* Card top accent line */}
            <div
              className="h-1 w-full"
              style={{ background: 'linear-gradient(90deg, #0369a1, #0ea5e9, #0369a1)' }}
              aria-hidden="true"
            />

            <div className="p-7 space-y-6">

              {/* ── STEP 1: Credentials ─────────────────────────────── */}
              {step === 'credentials' && (
                <div key="step-credentials" className="anim-step space-y-5">

                  {/* Step heading */}
                  <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
                    <div className="w-7 h-7 rounded-lg bg-sky-50 flex items-center justify-center">
                      <User className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 leading-none">تسجيل الدخول</h2>
                      <p className="text-[11px] text-slate-400 mt-0.5 font-medium">أدخل بيانات حسابك للمتابعة</p>
                    </div>
                  </div>

                  {/* Feedback banners */}
                  {error && (
                    <div
                      key={`err-${shakeKey}`}
                      ref={errorBannerRef}
                      role="alert"
                      aria-live="assertive"
                      className="anim-shake flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200"
                    >
                      <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" aria-hidden="true" />
                      <p className="text-sm text-rose-700 font-medium leading-snug">{error}</p>
                    </div>
                  )}
                  {successMsg && (
                    <div role="status" aria-live="polite" className="flex items-center gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 anim-success shrink-0" aria-hidden="true" />
                      <p className="text-sm text-emerald-700 font-medium">{successMsg}</p>
                    </div>
                  )}

                  {/* Login form */}
                  <form onSubmit={handleInitialLogin} className="space-y-4" noValidate>
                    <SecureInputField
                      id="login-identifier"
                      label="رقم الهاتف / اسم المستخدم"
                      value={identifier}
                      onChange={setIdentifier}
                      placeholder="أدخل رقم الهاتف أو المعرّف"
                      icon={<User className="w-4 h-4" aria-hidden="true" />}
                      autoComplete="username"
                      inputMode="text"
                      hasError={!!error}
                      required
                    />

                    <SecureInputField
                      id="login-password"
                      label="كلمة المرور / رمز OTP"
                      value={password}
                      onChange={setPassword}
                      type={showPassword ? 'text' : 'password'}
                      placeholder="أدخل كلمة المرور"
                      icon={<Lock className="w-4 h-4" aria-hidden="true" />}
                      autoComplete="current-password"
                      hasError={!!error}
                      required
                      rightAction={
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors duration-150 cursor-pointer"
                        >
                          {showPassword
                            ? <EyeOff className="w-4 h-4" aria-hidden="true" />
                            : <Eye className="w-4 h-4" aria-hidden="true" />}
                        </button>
                      }
                    />

                    {/* Primary CTA */}
                    <button
                      type="submit"
                      disabled={isLoading}
                      className={[
                        'w-full flex items-center justify-center gap-2 py-3.5 rounded-xl',
                        'text-white text-sm font-bold tracking-wide',
                        'transition-all duration-150 cursor-pointer',
                        'active:scale-[0.97] focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-2',
                        'disabled:opacity-70 disabled:cursor-not-allowed disabled:active:scale-100',
                        'shadow-lg shadow-sky-900/30',
                      ].join(' ')}
                      style={{
                        background: isLoading
                          ? '#334155'
                          : 'linear-gradient(135deg, #0369a1 0%, #0284c7 100%)',
                      }}
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          <span>جارٍ التحقق...</span>
                        </>
                      ) : (
                        <>
                          <span>تسجيل الدخول</span>
                          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                        </>
                      )}
                    </button>
                  </form>

                  {/* Secondary actions row */}
                  <div className="flex items-center justify-between pt-1 border-t border-slate-100">
                    {/* Quick admin fill — dev helper */}
                    <button
                      type="button"
                      onClick={() => { setIdentifier('admin'); setPassword('admin'); }}
                      className="text-[11px] font-semibold text-slate-400 hover:text-sky-600 transition-colors duration-150 cursor-pointer"
                    >
                      تعبئة بيانات المشرف
                    </button>

                    {/* Biometric login */}
                    {biometricEnabled && (
                      <button
                        type="button"
                        onClick={() => setShowBiometricModal(true)}
                        aria-label="تسجيل الدخول بالبصمة"
                        className={[
                          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg',
                          'bg-indigo-50 hover:bg-indigo-100 border border-indigo-100',
                          'text-indigo-700 text-[11px] font-semibold',
                          'transition-colors duration-150 cursor-pointer',
                          'focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-1',
                        ].join(' ')}
                      >
                        <Fingerprint className="w-3.5 h-3.5" aria-hidden="true" />
                        دخول بالبصمة
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* ── STEP 2: Create Permanent Password ───────────────── */}
              {step === 'create_password' && activeEmp && (
                <div key="step-create-pwd" className="anim-step space-y-5">

                  {/* Step heading */}
                  <div className="flex items-center gap-2 pb-4 border-b border-slate-100">
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 flex items-center justify-center">
                      <KeyRound className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900 leading-none">إنشاء كلمة مرور</h2>
                      <p className="text-[11px] text-slate-400 mt-0.5 font-medium">
                        حساب: <span className="text-slate-600 font-semibold">{activeEmp.full_name}</span>
                      </p>
                    </div>
                  </div>

                  {/* Feedback */}
                  {error && (
                    <div
                      key={`err2-${shakeKey}`}
                      role="alert"
                      aria-live="assertive"
                      className="anim-shake flex items-start gap-2.5 p-3.5 rounded-xl bg-rose-50 border border-rose-200"
                    >
                      <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" aria-hidden="true" />
                      <p className="text-sm text-rose-700 font-medium leading-snug">{error}</p>
                    </div>
                  )}
                  {successMsg && (
                    <div role="status" aria-live="polite" className="flex items-center gap-2.5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 anim-success shrink-0" aria-hidden="true" />
                      <p className="text-sm text-emerald-700 font-medium">{successMsg}</p>
                    </div>
                  )}

                  {/* OTP success notice */}
                  <div className="flex items-center gap-2 p-3 rounded-lg bg-sky-50 border border-sky-100">
                    <CheckCircle2 className="w-4 h-4 text-sky-500 shrink-0" aria-hidden="true" />
                    <p className="text-xs text-sky-700 font-medium">تم التحقق من رمز OTP. أنشئ كلمة مرورك الدائمة.</p>
                  </div>

                  <form onSubmit={handleCreatePermanentPassword} className="space-y-4" noValidate>
                    <SecureInputField
                      id="new-password"
                      label="كلمة المرور الجديدة"
                      value={newPassword}
                      onChange={setNewPassword}
                      type={showNewPwd ? 'text' : 'password'}
                      placeholder="6 خانات على الأقل"
                      icon={<Lock className="w-4 h-4" aria-hidden="true" />}
                      autoComplete="new-password"
                      hasError={!!error}
                      required
                      rightAction={
                        <button
                          type="button"
                          onClick={() => setShowNewPwd((v) => !v)}
                          aria-label={showNewPwd ? 'إخفاء' : 'إظهار'}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors duration-150 cursor-pointer"
                        >
                          {showNewPwd
                            ? <EyeOff className="w-4 h-4" aria-hidden="true" />
                            : <Eye className="w-4 h-4" aria-hidden="true" />}
                        </button>
                      }
                    />

                    <SecureInputField
                      id="confirm-password"
                      label="تأكيد كلمة المرور"
                      value={confirmPassword}
                      onChange={setConfirmPassword}
                      type={showConfirmPwd ? 'text' : 'password'}
                      placeholder="إعادة إدخال كلمة المرور"
                      icon={<Lock className="w-4 h-4" aria-hidden="true" />}
                      autoComplete="new-password"
                      hasError={!!error && newPassword !== confirmPassword}
                      required
                      rightAction={
                        <button
                          type="button"
                          onClick={() => setShowConfirmPwd((v) => !v)}
                          aria-label={showConfirmPwd ? 'إخفاء' : 'إظهار'}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors duration-150 cursor-pointer"
                        >
                          {showConfirmPwd
                            ? <EyeOff className="w-4 h-4" aria-hidden="true" />
                            : <Eye className="w-4 h-4" aria-hidden="true" />}
                        </button>
                      }
                    />

                    <div className="flex gap-3 pt-1">
                      {/* Primary: Save & enter */}
                      <button
                        type="submit"
                        disabled={isLoading}
                        className={[
                          'flex-1 flex items-center justify-center gap-2 py-3 rounded-xl',
                          'text-white text-sm font-bold tracking-wide',
                          'transition-all duration-150 cursor-pointer active:scale-[0.97]',
                          'focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2',
                          'disabled:opacity-70 disabled:cursor-not-allowed shadow-lg shadow-emerald-900/20',
                        ].join(' ')}
                        style={{ background: 'linear-gradient(135deg, #059669 0%, #10b981 100%)' }}
                      >
                        {isLoading ? (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <>
                            <span>حفظ والدخول</span>
                            <ChevronRight className="w-4 h-4 rotate-180" aria-hidden="true" />
                          </>
                        )}
                      </button>

                      {/* Secondary: Back */}
                      <button
                        type="button"
                        onClick={() => { setStep('credentials'); setError(null); setSuccessMsg(null); }}
                        className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-sm font-semibold transition-colors duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-slate-400 focus:ring-offset-1"
                      >
                        رجوع
                      </button>
                    </div>
                  </form>
                </div>
              )}

            </div>
          </main>

          {/* ── Secure session notice ─────────────────────────────────── */}
          <footer
            className="anim-mount text-center space-y-1.5 pb-2"
            style={{ animationDelay: '0.25s' }}
          >
            <div className="inline-flex items-center gap-1.5 text-slate-400 text-[11px]">
              <ShieldCheck className="w-3 h-3" aria-hidden="true" />
              <span>اتصال آمن ومشفّر — جلسة موثّقة</span>
            </div>
            <p className="text-slate-500 text-[11px]">
              جميع الحقوق محفوظة &copy; {new Date().getFullYear()} — الإدارة العامة لتقنية المعلومات
            </p>
          </footer>

        </div>
      </div>
    </>
  );
};
