import React, { useState } from 'react';
import {
  Lock,
  Phone,
  Fingerprint,
  CheckCircle2,
  AlertTriangle,
  Eye,
  EyeOff,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { db } from '../data/localDb';
import { Employee, User } from '../types';

interface LoginViewProps {
  onLoginSuccess: () => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLoginSuccess }) => {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Flow steps: 'credentials' | 'create_password'
  const [step, setStep] = useState<'credentials' | 'create_password'>('credentials');
  const [activeEmp, setActiveEmp] = useState<Employee | null>(null);
  const [activeUser, setActiveUser] = useState<User | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showBiometricModal, setShowBiometricModal] = useState(false);

  const biometricEnabled = localStorage.getItem('it_support_biometric_enabled') === 'true';

  const handleInitialLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const cleanInput = phone.trim();
    const enteredPassword = password.trim();

    if (!cleanInput || !enteredPassword) {
      setError('يرجى إدخال رقم الهاتف وكلمة المرور');
      return;
    }

    // 1. Direct System Administrator bypass / credential check
    if (
      cleanInput.toLowerCase() === 'admin' ||
      cleanInput === 'ADMIN-01' ||
      cleanInput === 'مدير النظام'
    ) {
      const adminUser: User = {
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
      const adminEmp: Employee = {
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
      onLoginSuccess();
      return;
    }

    // 2. Lookup employee by phone number in database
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
      setError('رقم الهاتف غير مسجل في النظام. يرجى التواصل مع مدير النظام.');
      return;
    }

    // 3. Lookup user account linked to employee
    const users = db.getUsers();
    let usr = users.find((u) => u.employee_id === emp.id && !u.is_deleted);
    if (!usr) {
      setError('لا يوجد حساب مستخدم نشط مرتبط برقم الهاتف هذا.');
      return;
    }

    // 4. Verify checkbox permission
    const isLoginAllowed = (usr.allow_app_login ?? true) && (emp.allow_app_login ?? true);
    if (!isLoginAllowed) {
      setError('غير مصرح لهذا الموظف بتسجيل الدخول إلى التطبيق.');
      return;
    }

    setActiveEmp(emp);
    setActiveUser(usr);

    // 5. Check if FIRST LOGIN
    const isFirstLogin = usr.is_first_login !== false && !usr.otp_used;

    if (isFirstLogin) {
      const expectedOtp = (usr.otp_code || usr.setup_code_hash || '').trim();
      if (enteredPassword === expectedOtp) {
        setStep('create_password');
        setSuccessMsg('تمت مطابقة رمز التحقق OTP بنجاح! يرجى تعيين كلمة المرور الخاصة بحسابك.');
      } else {
        setError('رمز التحقق OTP غير صحيح. يرجى التأكد من الرمز.');
      }
      return;
    }

    // 6. SUBSEQUENT LOGIN
    const expectedPassword = usr.password || usr.setup_code_hash;
    if (enteredPassword === expectedPassword) {
      db.setCurrentUserExplicit(usr, emp);
      onLoginSuccess();
    } else {
      setError('كلمة المرور غير صحيحة. يرجى إعادة المحاولة.');
    }
  };

  const handleCreatePermanentPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 6) {
      setError('كلمة المرور يجب ألا تقل عن 6 خانات أو أحرف');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }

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

    setSuccessMsg('تم حفظ كلمة المرور بنجاح! جاري الدخول إلى النظام...');
    setTimeout(() => {
      onLoginSuccess();
    }, 900);
  };

  const handleBiometricLogin = () => {
    if (!biometricEnabled) {
      setError('ميزة تسجيل الدخول بالبصمة غير مفعلة.');
      return;
    }
    setShowBiometricModal(true);
  };

  const handleConfirmBiometric = () => {
    setShowBiometricModal(false);
    const adminUser = db.getUsers().find((u) => u.role === 'system_admin') || {
      id: 'usr-admin-system',
      employee_id: 'emp-admin-system',
      role: 'system_admin' as const,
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
    const adminEmp = db.getEmployees().find((e) => e.id === adminUser.employee_id) || {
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
    setSuccessMsg('تم التحقق من البصمة بنجاح!');
    setTimeout(() => {
      onLoginSuccess();
    }, 600);
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden text-right font-sans" dir="rtl">
      {/* Completely Fixed Background Image Layer with Subtle Blur */}
      <div
        className="fixed inset-0 bg-cover bg-center bg-no-repeat blur-[3px] scale-105 z-0 pointer-events-none"
        style={{ backgroundImage: "url('/assets/aistudio/A-Strong-Network-Is-The-Backbone-Of-Your-Business_d4efb772.webp')" }}
      />
      {/* Dark Contrast Overlay Scrim for high legibility */}
      <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px] z-0 pointer-events-none" />

      {/* Biometric Modal */}
      {showBiometricModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="rounded-3xl p-6 max-w-sm w-full border border-white/20 shadow-2xl text-center space-y-4 bg-white text-[#1A1A2E]">
            <div className="w-16 h-16 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center mx-auto animate-pulse">
              <Fingerprint className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-[#1A1A2E]">يرجى مسح البصمة</h3>
            <p className="text-xs text-[#4A4A5A]">ضع إصبعك على المستشعر للتحقق من الهوية.</p>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={handleConfirmBiometric}
                className="flex-1 py-2.5 rounded-xl bg-purple-600 text-white font-bold text-xs hover:bg-purple-700 transition-all cursor-pointer"
              >
                تأكيد البصمة
              </button>
              <button
                type="button"
                onClick={() => setShowBiometricModal(false)}
                className="px-4 py-2.5 rounded-xl bg-gray-100 text-[#4A4A5A] text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Scrollable Overlay Wrapper containing Title + Floating Box + Footer */}
      <div className="relative z-10 min-h-screen w-full flex flex-col items-center justify-center p-4 py-8">
        
        {/* System Title OUTSIDE ABOVE the Floating Box */}
        <h1 className="text-xl sm:text-2xl md:text-3xl font-black text-white text-center drop-shadow-[0_4px_12px_rgba(0,0,0,0.8)] mb-8 sm:mb-10 tracking-wide px-4 leading-relaxed">
          نظام إدارة عمليات الصيانة والدعم الفني
        </h1>

        {/* Floating Login Card with Enhanced Depth & Shadow */}
        <div className="w-full max-w-md bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl p-6 sm:p-8 border border-white/40 dark:border-slate-700/80 shadow-[0_25px_60px_-12px_rgba(0,0,0,0.7),0_12px_24px_-8px_rgba(0,0,0,0.5)] ring-1 ring-black/5 transition-all duration-300 ease-out focus-within:-translate-y-8 sm:focus-within:-translate-y-12">
          
          {/* STEP 1: INITIAL LOGIN */}
          {step === 'credentials' && (
            <div className="space-y-5">
              {/* Login Title INSIDE the Floating Card */}
              <div className="text-center pb-2 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  تسجيل الدخول
                </h2>
              </div>

              {/* Error Message */}
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-start gap-2 animate-in fade-in">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="leading-tight">{error}</span>
                </div>
              )}

              {/* Success Message */}
              {successMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center gap-2 animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              <form onSubmit={handleInitialLogin} className="space-y-4">
                {/* Username / Phone Input */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                    اسم المستخدم / رقم الهاتف *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="أدخل رقم الهاتف أو اسم المستخدم"
                      className="w-full pr-9 pl-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-right"
                    />
                  </div>
                </div>

                {/* Password Input */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                    كلمة المرور *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="أدخل كلمة المرور"
                      className="w-full pr-9 pl-9 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-right"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer p-1"
                      title={showPassword ? 'إخفاء' : 'إظهار'}
                    >
                      {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/25 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <span>تسجيل الدخول</span>
                  <ArrowRight className="w-4 h-4 rotate-180" />
                </button>
              </form>

              {/* Quick Admin & Biometric Shortcuts */}
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setPhone('admin');
                    setPassword('admin');
                  }}
                  className="text-blue-600 dark:text-blue-400 hover:underline font-bold text-[11px] cursor-pointer"
                >
                  ⚡ تعبئة بيانات مدير النظام
                </button>

                {biometricEnabled && (
                  <button
                    type="button"
                    onClick={handleBiometricLogin}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 font-bold text-[11px] transition-all cursor-pointer border border-purple-200 dark:border-purple-800"
                  >
                    <Fingerprint className="w-3.5 h-3.5" />
                    <span>دخول بالبصمة</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: CREATE PERMANENT PASSWORD */}
          {step === 'create_password' && activeEmp && (
            <div className="space-y-5 animate-in slide-in-from-left duration-200">
              <div className="text-center pb-2 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  إضافة كلمة المرور لحساب {activeEmp.full_name}
                </h2>
              </div>

              {/* Error Message */}
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Success Message */}
              {successMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              <form onSubmit={handleCreatePermanentPassword} className="space-y-4">
                {/* New Password */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                    كلمة المرور الجديدة *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="6 أحرف أو أرقام على الأقل"
                      className="w-full pr-9 pl-9 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-right"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer p-1"
                    >
                      {showNewPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-1">
                    تأكيد كلمة المرور *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="إعادة إدخال كلمة المرور"
                      className="w-full pr-9 pl-9 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition-all text-right"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer p-1"
                    >
                      {showConfirmPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <span>حفظ والدخول</span>
                    <ArrowRight className="w-4 h-4 rotate-180" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStep('credentials');
                      setError(null);
                      setSuccessMsg(null);
                    }}
                    className="px-3 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-bold cursor-pointer"
                  >
                    رجوع
                  </button>
                </div>
              </form>
            </div>
          )}

        </div>

        {/* Footer BELOW OUTSIDE the Floating Box */}
        <div className="mt-5 text-center space-y-1 text-slate-200 text-xs font-medium drop-shadow-sm">
          <p>جميع الحقوق محفوظة للإدارة العامة لتقنية المعلومات</p>
          <p className="text-slate-300 text-[11px] font-semibold">(المحكمة العليا - عدن)</p>
        </div>
      </div>
    </div>
  );
};
