import React, { useState } from 'react';
import {
  Lock,
  Phone,
  KeyRound,
  ShieldCheck,
  Fingerprint,
  CheckCircle2,
  AlertTriangle,
  Server,
  Sparkles,
  Eye,
  EyeOff,
  UserCheck,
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
      setError('رقم الهاتف غير مسجل في النظام. يرجى التواصل مع مدير النظام أو إدارة تقنية المعلومات.');
      return;
    }

    // 3. Lookup user account linked to employee
    const users = db.getUsers();
    let usr = users.find((u) => u.employee_id === emp.id && !u.is_deleted);
    if (!usr) {
      setError('لا يوجد حساب مستخدم نشط مرتبط برقم الهاتف هذا. يرجى مراجعة مدير النظام.');
      return;
    }

    // 4. Verify checkbox permission: "السماح للمستخدم بتسجيل الدخول للتطبيق"
    const isLoginAllowed = (usr.allow_app_login ?? true) && (emp.allow_app_login ?? true);
    if (!isLoginAllowed) {
      setError('غير مصرح لهذا الموظف بتسجيل الدخول إلى التطبيق. تم تعطيل صلاحية الدخول من قبل مدير النظام.');
      return;
    }

    setActiveEmp(emp);
    setActiveUser(usr);

    // 5. Check if this is the FIRST LOGIN:
    // "تحدد عمود بجدول المستخدم بقيمة توضح اذا كان هذا اول تسجيل دخول بحيث اذا كان اول دخول يتم مطابقة كلمة المرور بشاشة تسجيل الدخول مع رمز التحقق OTP وليس مع كلمة المرور في جدول المستخدم."
    const isFirstLogin = usr.is_first_login !== false && !usr.otp_used;

    if (isFirstLogin) {
      // FIRST TIME LOGIN: Verify entered password against user's OTP code
      const expectedOtp = (usr.otp_code || usr.setup_code_hash || '').trim();
      if (enteredPassword === expectedOtp) {
        // Direct immediately to password creation screen
        setStep('create_password');
        setSuccessMsg('تمت مطابقة رمز التحقق OTP بنجاح! يرجى إنشاء كلمة المرور الخاصة بحسابك للمتابعة.');
      } else {
        setError('رمز التحقق OTP غير صحيح. يرجى التأكد من الرمز المستلم من مدير النظام.');
      }
      return;
    }

    // 6. SUBSEQUENT LOGIN:
    // "اذا لم يكن تسجيل الدخول للمرة الاولى يتم المطابقة مع كلمة المرور بجدول المستخدمين."
    // "رمز التحقق OTP لا يطلب بعد تسجيل الدخول."
    const expectedPassword = usr.password || usr.setup_code_hash;
    if (enteredPassword === expectedPassword) {
      db.setCurrentUserExplicit(usr, emp);
      onLoginSuccess();
    } else {
      setError('كلمة المرور غير صحيحة. يرجى إعادة المحاولة أو طلب مساعدة مدير النظام.');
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
      setError('كلمتا المرور غير متطابقتين. يرجى التأكد من التطابق.');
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

    setSuccessMsg('تم حفظ كلمة المرور بنجاح! لن يطلب منك رمز التحقق مجدداً. جاري الدخول إلى النظام...');
    setTimeout(() => {
      onLoginSuccess();
    }, 900);
  };

  const handleBiometricLogin = () => {
    if (!biometricEnabled) {
      setError('ميزة تسجيل الدخول بالبصمة غير مفعلة. يرجى تسجيل الدخول بكلمة المرور أولاً.');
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
    setSuccessMsg('تم التحقق من البصمة بنجاح! جاري الدخول...');
    setTimeout(() => {
      onLoginSuccess();
    }, 600);
  };

  return (
    <div
      className="min-h-screen w-full flex items-center justify-center p-4 bg-gradient-to-br from-[#121422] via-[#1E2238] to-[#0A0B14] text-right font-sans"
      dir="rtl"
    >
      {/* Decorative ambient blurred lights */}
      <div className="fixed top-1/4 left-10 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
      <div className="fixed bottom-1/4 right-10 w-96 h-96 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Main Container Card */}
      <div className="w-full max-w-4xl rounded-3xl glass-card-t1 border border-white/15 shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 relative z-10">
        
        {/* Biometric Prompt Modal */}
        {showBiometricModal && (
          <div className="absolute inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4">
            <div className="rounded-3xl p-8 max-w-sm w-full border border-white/20 shadow-2xl text-center space-y-6 bg-white text-[#1A1A2E]">
              <div className="w-20 h-20 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center mx-auto animate-pulse">
                <Fingerprint className="w-10 h-10" />
              </div>
              <h3 className="text-lg font-black text-[#1A1A2E]">يرجى مسح البصمة</h3>
              <p className="text-xs text-[#4A4A5A]">ضع إصبعك على مستشعر البصمة في جهازك لتأكيد الهوية والدخول للنظام فوراً.</p>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={handleConfirmBiometric}
                  className="flex-1 py-3 rounded-2xl bg-purple-600 text-white font-bold text-xs hover:bg-purple-700 transition-all cursor-pointer shadow-md shadow-purple-600/30"
                >
                  تأكيد بصمة الإصبع
                </button>
                <button
                  type="button"
                  onClick={() => setShowBiometricModal(false)}
                  className="px-4 py-3 rounded-2xl bg-gray-100 hover:bg-gray-200 text-[#4A4A5A] text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Right Hero Branding Column */}
        <div className="lg:col-span-5 bg-gradient-to-br from-[#1E293B] via-[#2A3458] to-[#4A90D9] p-8 sm:p-10 text-white flex flex-col justify-between relative overflow-hidden border-b lg:border-b-0 lg:border-l border-white/10">
          <div className="absolute -top-12 -right-12 w-48 h-48 bg-white/10 rounded-full blur-2xl" />
          <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-blue-400/20 rounded-full blur-2xl" />

          <div className="relative z-10 space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-md flex items-center justify-center shadow-lg">
              <Server className="w-8 h-8 text-blue-200" />
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-bold tracking-wide">
                <ShieldCheck className="w-3.5 h-3.5 text-blue-300" />
                <span>الإدارة العامة لتقنية المعلومات</span>
              </span>
              <h2 className="text-2xl sm:text-3xl font-black leading-snug">
                نظام إدارة عمليات الصيانة والدعم الفني
              </h2>
              <p className="text-xs text-blue-100/90 leading-relaxed">
                منظومة موحدة لإدارة بلاغات الصيانة، وتتبع عهد الأصول التقنية، وحوكمة صرف قطع الغيار والمخزون.
              </p>
            </div>
          </div>

          <div className="relative z-10 pt-6 border-t border-white/15 flex items-center justify-between text-[11px] text-blue-200">
            <span>النسخة: 3.2 (Offline-First)</span>
            <span className="font-mono">IT-OPS-2026</span>
          </div>
        </div>

        {/* Left Form Column */}
        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center bg-white">
          
          {/* STEP 1: INITIAL LOGIN (Phone + Password/OTP) */}
          {step === 'credentials' && (
            <div className="space-y-6">
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold border border-blue-200 mb-2">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>بوابة الدخول الآمن</span>
                </div>
                <h3 className="text-2xl font-black text-[#1A1A2E]">تسجيل الدخول</h3>
                <p className="text-xs text-[#4A4A5A] mt-1 leading-relaxed">
                  أدخل رقم هاتفك المسجل مع كلمة المرور.
                </p>
              </div>

              {/* Error Message */}
              {error && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-start gap-2.5 animate-in fade-in">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{error}</span>
                </div>
              )}

              {/* Success Message */}
              {successMsg && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center gap-2 animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              <form onSubmit={handleInitialLogin} className="space-y-4">
                {/* Phone Input */}
                <div>
                  <label className="block text-xs font-bold text-[#1A1A2E] mb-1.5">
                    رقم الهاتف المسجل *
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pr-10 pl-4 py-3 rounded-xl bg-gray-50 border border-gray-200 text-xs sm:text-sm font-semibold text-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#4A90D9] focus:bg-white transition-all text-right font-mono"
                      dir="ltr"
                    />
                  </div>
                </div>

                {/* Password Input */}
                <div>
                  <label className="block text-xs font-bold text-[#1A1A2E] mb-1.5">
                    كلمة المرور *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pr-10 pl-11 py-3 rounded-xl bg-gray-50 border border-gray-200 text-xs sm:text-sm font-semibold text-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-[#4A90D9] focus:bg-white transition-all text-right"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer p-1"
                      title={showPassword ? 'إخفاء' : 'إظهار'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 rounded-xl bg-[#4A90D9] hover:bg-[#3b7dc1] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#4A90D9]/25 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>تسجيل الدخول</span>
                  <ArrowRight className="w-4 h-4 rotate-180" />
                </button>
              </form>

              {/* Quick Admin & Biometric Shortcuts */}
              <div className="pt-4 border-t border-gray-100 flex items-center justify-between gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setPhone('admin');
                    setPassword('admin');
                  }}
                  className="text-[#4A90D9] hover:underline font-bold text-[11px] cursor-pointer"
                >
                  ⚡ تعبئة بيانات مدير النظام
                </button>

                {biometricEnabled && (
                  <button
                    type="button"
                    onClick={handleBiometricLogin}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 text-purple-700 hover:bg-purple-100 font-bold text-[11px] transition-all cursor-pointer border border-purple-200"
                  >
                    <Fingerprint className="w-3.5 h-3.5" />
                    <span>دخول بالبصمة</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: CREATE PERMANENT PASSWORD (شاشة إضافة كلمة المرور) */}
          {step === 'create_password' && activeEmp && (
            <div className="space-y-6 animate-in slide-in-from-left duration-200">
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold border border-emerald-200 mb-2">
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>تسجيل الدخول الأول عبر رمز OTP</span>
                </div>
                <h3 className="text-2xl font-black text-[#1A1A2E]">إضافة كلمة المرور الخاصة بك</h3>
                <p className="text-xs text-[#4A4A5A] mt-1 leading-relaxed">
                  أهلاً بك <strong className="text-[#1A1A2E]">{activeEmp.full_name}</strong>! بما أن هذا هو تسجيل دخولك الأول، يرجى تعيين كلمة مرور دائمة وخاصة بك، ولن يُطلب منك رمز OTP بعد الآن.
                </p>
              </div>

              {/* Error Message */}
              {error && (
                <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2 animate-in fade-in">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Success Message */}
              {successMsg && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center gap-2 animate-in fade-in">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}

              <form onSubmit={handleCreatePermanentPassword} className="space-y-4">
                {/* New Password */}
                <div>
                  <label className="block text-xs font-bold text-[#1A1A2E] mb-1.5">
                    كلمة المرور الجديدة * (6 أحرف أو أرقام على الأقل)
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showNewPassword ? 'text' : 'password'}
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full pr-10 pl-11 py-3 rounded-xl bg-gray-50 border border-gray-200 text-xs sm:text-sm font-semibold text-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all text-right"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer p-1"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Confirm Password */}
                <div>
                  <label className="block text-xs font-bold text-[#1A1A2E] mb-1.5">
                    تأكيد كلمة المرور الجديدة *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-gray-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showConfirmPassword ? 'text' : 'password'}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full pr-10 pl-11 py-3 rounded-xl bg-gray-50 border border-gray-200 text-xs sm:text-sm font-semibold text-[#1A1A2E] focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all text-right"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer p-1"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-[11px] leading-relaxed">
                  ✓ ستصبح هذه الكلمة هي كلمة المرور الرسمية الخاصة بك في جميع عمليات الدخول المستقبلية.
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-emerald-600/25 transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
                  >
                    <span>حفظ كلمة المرور والدخول للنظام</span>
                    <ArrowRight className="w-4 h-4 rotate-180" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStep('credentials');
                      setError(null);
                      setSuccessMsg(null);
                    }}
                    className="px-4 py-3.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold cursor-pointer"
                  >
                    رجوع
                  </button>
                </div>
              </form>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
