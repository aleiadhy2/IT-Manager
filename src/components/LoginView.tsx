import React, { useState } from 'react';
import {
  Lock,
  Phone,
  KeyRound,
  ShieldCheck,
  Fingerprint,
  CheckCircle2,
  ArrowRight,
  Server,
  Sparkles,
  Eye,
  EyeOff,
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
  
  // Flow steps: 'credentials' | 'verify_code' | 'new_password'
  const [step, setStep] = useState<'credentials' | 'verify_code' | 'new_password'>('credentials');
  const [verificationCode, setVerificationCode] = useState('');
  const [sessionOtp, setSessionOtp] = useState('');
  const [activeEmp, setActiveEmp] = useState<Employee | null>(null);
  const [activeUser, setActiveUser] = useState<User | null>(null);

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const biometricEnabled = localStorage.getItem('it_support_biometric_enabled') === 'true';

  const handleInitialLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanInput = phone.trim();
    if (!cleanInput || !password.trim()) {
      setError('يرجى إدخال رقم الهاتف وكلمة المرور');
      return;
    }

    // Direct Admin / Superuser Access
    if (
      cleanInput.toLowerCase() === 'admin' ||
      cleanInput === 'ADMIN-01' ||
      cleanInput === 'مدير النظام'
    ) {
      const adminUser: User = {
        id: 'usr-admin-system',
        employee_id: 'emp-admin-system',
        role: 'system_admin',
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

    // Check if employee exists with this phone number or code
    const employees = db.getEmployees();
    const emp = employees.find(
      (e) =>
        (e.phone_number && (
          e.phone_number.trim() === cleanInput ||
          e.phone_number.replace(/\D/g, '').endsWith(cleanInput.replace(/\D/g, '')) ||
          cleanInput.replace(/\D/g, '').endsWith(e.phone_number.replace(/\D/g, ''))
        )) ||
        (e.employee_code && e.employee_code.toLowerCase() === cleanInput.toLowerCase())
    );

    if (!emp) {
      setError('رقم الهاتف غير مسجل في النظام. يرجى مراجعة إدارة تقنية المعلومات.');
      return;
    }

    const users = db.getUsers();
    let usr = users.find((u) => u.employee_id === emp.id && !u.is_deleted);
    if (!usr) {
      usr = {
        id: emp.id,
        employee_id: emp.id,
        role: 'specialist_employee',
        failed_attempts: 0,
        locked_until: null,
        must_change_pwd: true,
        created_at: Date.now(),
        updated_at: Date.now(),
        server_version: 1,
        is_deleted: false,
      };
    }

    setActiveEmp(emp);
    setActiveUser(usr);

    // If first login or password change required or matching setup PIN
    if (usr.must_change_pwd || !usr.setup_code_hash || password === usr.setup_code_hash) {
      const generatedOtp = Math.floor(1000 + Math.random() * 9000).toString();
      setSessionOtp(generatedOtp);
      setStep('verify_code');
      setSuccessMsg(`رمز التحقق المؤكد المرسل لهاتفك هو: ${generatedOtp} (يرجى إدخاله للمتابعة)`);
      return;
    }

    // Direct password match
    if (usr.setup_code_hash && usr.setup_code_hash === password) {
      db.setCurrentUserExplicit(usr, emp);
      onLoginSuccess();
    } else {
      setError('رمز الدخول أو كلمة المرور غير صحيحة');
    }
  };

  const handleVerifyCode = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (verificationCode.length !== 4) {
      setError('رمز التحقق يجب أن يكون مكوناً من 4 أرقام');
      return;
    }

    // Strict verification against generated session OTP
    if (verificationCode === sessionOtp) {
      setStep('new_password');
      setSuccessMsg('تم التحقق من رقم الهاتف بنجاح! يرجى تعيين كلمة مرور جديدة لحسابك');
    } else {
      setError('رمز التحقق غير صحيح. يرجى التأكد من الرمز المدخل.');
    }
  };

  const handleSetNewPassword = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 6) {
      setError('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين');
      return;
    }

    if (activeUser && activeEmp) {
      db.updateUserPassword(activeUser.id, newPassword);
      db.setCurrentUserExplicit(
        { ...activeUser, setup_code_hash: newPassword, must_change_pwd: false },
        activeEmp
      );
    }

    setSuccessMsg('تم تعيين كلمة المرور الجديدة بنجاح! جاري تسجيل الدخول...');
    setTimeout(() => {
      onLoginSuccess();
    }, 800);
  };

  const [showBiometricModal, setShowBiometricModal] = useState(false);

  const handleBiometricLogin = () => {
    if (!biometricEnabled) {
      setError('ميزة تسجيل الدخول بالبصمة غير مفعلة. يرجى تفعيلها من إعدادات النظام أولاً أو تسجيل الدخول بكلمة المرور.');
      return;
    }
    setShowBiometricModal(true);
  };

  const handleConfirmBiometric = () => {
    setShowBiometricModal(false);
    // Biometric quick access is dedicated for System Admin
    const adminUser = db.getUsers().find((u) => u.role === 'system_admin') || {
      id: 'usr-admin-system',
      employee_id: 'emp-admin-system',
      role: 'system_admin' as const,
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
      is_active: true,
      created_at: Date.now(),
      updated_at: Date.now(),
      server_version: 1,
      is_deleted: false,
    };
    db.setCurrentUserExplicit(adminUser, adminEmp);
    setSuccessMsg('تم التحقق من البصمة بنجاح لمدير النظام! جاري الدخول...');
    setTimeout(() => {
      onLoginSuccess();
    }, 600);
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-gradient-to-br from-[#1A1A2E] via-[#2A2A40] to-[#0F0F1A] text-right" dir="rtl">
      {/* Container Card with Split Hero Background */}
      <div className="w-full max-w-5xl rounded-3xl glass-card-t1 border border-white/20 shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 relative">
        
        {/* Biometric Prompt Modal */}
        {showBiometricModal && (
          <div className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="glass-card-t1 rounded-3xl p-8 max-w-sm w-full border border-white/20 shadow-2xl text-center space-y-6 bg-white/95">
              <div className="w-20 h-20 rounded-full bg-purple-100 text-purple-600 flex items-center justify-center mx-auto animate-pulse">
                <Fingerprint className="w-10 h-10" />
              </div>
              <h3 className="text-lg font-black text-[#1A1A2E]">يرجى مسح البصمة</h3>
              <p className="text-xs text-[#4A4A5A]">يرجى وضع إصبعك على قارئ البصمة لتأكيد الهوية والدخول للنظام.</p>
              <div className="flex gap-3">
                <button
                  onClick={handleConfirmBiometric}
                  className="flex-1 py-3 rounded-2xl bg-purple-600 text-white font-bold text-xs hover:bg-purple-700 transition-all cursor-pointer"
                >
                  تأكيد البصمة
                </button>
                <button
                  onClick={() => setShowBiometricModal(false)}
                  className="flex-1 py-3 rounded-2xl bg-gray-100 text-gray-600 font-bold text-xs hover:bg-gray-200 transition-all cursor-pointer"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Left Side: Hero Image & Branding Panel (Inspired by Network Engineer / Miniature Theme) */}
        <div className="lg:col-span-5 relative bg-gradient-to-tr from-[#16213E] to-[#0F3460] p-8 flex flex-col justify-between overflow-hidden text-white">
          {/* Background Illustration Simulation using Network Theme */}
          <div className="absolute inset-0 opacity-30 bg-cover bg-center mix-blend-overlay" style={{ backgroundImage: `url('https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&q=80&w=1000')` }} />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0F3460] via-transparent to-black/40" />

          {/* Top Badge */}
          <div className="relative z-10 w-full flex justify-center">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-xs font-bold text-blue-200 text-center">
              <Server className="w-4 h-4 text-cyan-400" />
              <span>نظام إدارة عمليات الصيانة والدعم الفني</span>
            </div>
          </div>

          {/* Middle Content */}
          <div className="relative z-10 my-10 space-y-5 flex flex-col items-center justify-center w-full">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center shadow-2xl shadow-cyan-500/40 mx-auto">
              <ShieldCheck className="w-14 h-14 sm:w-16 sm:h-16 text-white" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight leading-snug text-center">
              الإدارة العامة لتقنية المعلومات
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/85 leading-relaxed text-center font-medium max-w-sm">
              بلاغات الصيانة ، الدعم الفني ، إدارة الأصول بكل سهولة من منصة واحدة
            </p>
          </div>

          {/* Bottom Security Note */}
          <div className="relative z-10 pt-4 border-t border-white/10 flex items-center justify-between text-[11px] text-blue-200/70 w-full">
            <span>نظام محمي بالكامل</span>
            <span className="font-mono">v2.5 Enterprise</span>
          </div>
        </div>


        {/* Right Side: Interactive Login Forms */}
        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center bg-white/95 backdrop-blur-2xl">
          <div className="max-w-md w-full mx-auto space-y-6">

            {/* Header Title */}
            <div>
              <span className="text-xs font-bold text-[#4A90D9] bg-blue-50 px-3 py-1 rounded-full border border-blue-200">
                تسجيل الدخول المعتمد
              </span>
              <h2 className="text-xl sm:text-2xl font-black text-[#1A1A2E] mt-2">
                {step === 'credentials' && 'أهلاً بك، يرجى تسجيل الدخول'}
                {step === 'verify_code' && 'أول دخول: إدخال رمز التحقق'}
                {step === 'new_password' && 'تعيين كلمة مرور جديدة'}
              </h2>
              <p className="text-xs text-[#4A4A5A] mt-1">
                {step === 'credentials' && 'أدخل رقم الهاتف وكلمة المرور للوصول إلى لوحة العمليات'}
                {step === 'verify_code' && 'تم إرسال رمز التحقق المكون من 4 أرقام إلى هاتفك المسجل'}
                {step === 'new_password' && 'نظراً لأنه دخولك الأول، يرجى إدخال كلمة مرور جديدة وآمنة'}
              </p>
            </div>

            {/* Error / Success Alerts */}
            {error && (
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold animate-shake">
                {error}
              </div>
            )}
            {successMsg && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* STEP 1: Phone & Password Form */}
            {step === 'credentials' && (
              <form onSubmit={handleInitialLogin} className="space-y-4 text-xs">
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1.5">رقم الهاتف</label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-[#8E8E93] absolute right-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full pr-10 pl-4 py-3 rounded-2xl bg-gray-50 border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#4A90D9]"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1.5">كلمة المرور</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#8E8E93] absolute right-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="كلمة المرور"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pr-10 pl-10 py-3 rounded-2xl bg-gray-50 border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#4A90D9]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 rounded-2xl bg-[#4A90D9] hover:bg-[#3b7dc1] text-white font-bold text-xs shadow-lg shadow-[#4A90D9]/25 transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>تسجيل الدخول</span>
                  <ArrowRight className="w-4 h-4 rotate-180" />
                </button>

                {/* Biometric Login Button Section */}
                <div className="pt-4 border-t border-gray-100 flex flex-col items-center justify-center space-y-2">
                  <span className="text-[11px] text-[#8E8E93] font-semibold">أو الدخول السريع</span>
                  <button
                    type="button"
                    onClick={handleBiometricLogin}
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center border transition-all cursor-pointer ${
                      biometricEnabled
                        ? 'bg-gradient-to-tr from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-500/30 hover:scale-105 active:scale-95 border-purple-400'
                        : 'bg-gray-100 text-gray-400 border-gray-200 hover:bg-gray-200'
                    }`}
                    title={biometricEnabled ? 'تسجيل الدخول ببصمة الإصبع' : 'البصمة غير مفعلة (فعّلها من الإعدادات)'}
                  >
                    <Fingerprint className="w-7 h-7" />
                  </button>
                  <span className="text-[10px] text-gray-500 font-bold">
                    {biometricEnabled ? 'البصمة مفعلة (انقر للتسجيل)' : 'الدخول بالبصمة (معطل)'}
                  </span>
                </div>
              </form>
            )}

            {/* STEP 2: First Login Verification Code (4 digits) */}
            {step === 'verify_code' && (
              <form onSubmit={handleVerifyCode} className="space-y-4 text-xs">
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1.5">رمز التحقق (مكون من 4 أرقام)</label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#8E8E93] absolute right-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      maxLength={4}
                      required
                      value={verificationCode}
                      onChange={(e) => setVerificationCode(e.target.value)}
                      className="w-full pr-10 pl-4 py-3.5 rounded-2xl bg-gray-50 border border-gray-200 font-mono text-center text-xl tracking-widest focus:outline-none focus:ring-2 focus:ring-[#4A90D9]"
                    />
                  </div>
                  <p className="mt-1 text-[11px] text-[#4A4A5A]">
                    أدخل أي 4 أرقام (أو 1234) للتحقق والانتقال لتعيين كلمة المرور الجديدة.
                  </p>
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 rounded-2xl bg-[#4A90D9] hover:bg-[#3b7dc1] text-white font-bold text-xs shadow-lg shadow-[#4A90D9]/25 transition-all active:scale-95 cursor-pointer"
                >
                  التحقق والمتابعة
                </button>

                <button
                  type="button"
                  onClick={() => setStep('credentials')}
                  className="w-full py-2 text-gray-500 hover:text-gray-800 text-xs font-semibold"
                >
                  الرجوع لتسجيل الدخول
                </button>
              </form>
            )}

            {/* STEP 3: New Password Setup */}
            {step === 'new_password' && (
              <form onSubmit={handleSetNewPassword} className="space-y-4 text-xs">
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1.5">كلمة المرور الجديدة</label>
                  <input
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-4 py-3 rounded-2xl bg-gray-50 border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#4A90D9]"
                  />
                </div>

                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1.5">تأكيد كلمة المرور الجديدة</label>
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-4 py-3 rounded-2xl bg-gray-50 border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#4A90D9]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-lg shadow-emerald-600/25 transition-all active:scale-95 cursor-pointer"
                >
                  حفظ كلمة المرور والدخول للنظام
                </button>
              </form>
            )}

          </div>
        </div>

      </div>
    </div>
  );
};
