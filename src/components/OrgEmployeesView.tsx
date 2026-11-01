import React, { useState } from 'react';
import {
  Users,
  Plus,
  Search,
  KeyRound,
  CheckCircle2,
  X,
  Edit2,
  Trash2,
  ShieldCheck,
  BookUser,
} from 'lucide-react';
import { db } from '../data/localDb';
import { Employee, UserRole } from '../types';

export const OrgEmployeesView: React.FC = () => {
  const currentUser = db.getCurrentUser();
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [showAddEmpModal, setShowAddEmpModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [provisionedCodeModal, setProvisionedCodeModal] = useState<{ name: string; code: string } | null>(null);

  // Form State
  const [empName, setEmpName] = useState('');
  const [empPhone, setEmpPhone] = useState('');
  const [empCode, setEmpCode] = useState('');
  const [empUnitId, setEmpUnitId] = useState('');
  const [empJobId, setEmpJobId] = useState('');
  const [empRole, setEmpRole] = useState<UserRole>('specialist_employee');
  const [canCreateAssets, setCanCreateAssets] = useState(false);
  const [canEditExistingAssets, setCanEditExistingAssets] = useState(false);
  const [generateNewPin, setGenerateNewPin] = useState(false);
  const [showPermissionPrompt, setShowPermissionPrompt] = useState(false);

  const requestAndPickContact = async () => {
    setShowPermissionPrompt(false);
    localStorage.setItem('contacts_permission_granted', 'true');

    if ('contacts' in navigator && 'ContactsManager' in window) {
      try {
        const props = ['name', 'tel'];
        const opts = { multiple: false };
        const contacts = await (navigator as any).contacts.select(props, opts);
        if (contacts && contacts.length > 0) {
          const selected = contacts[0];
          if (selected.tel && selected.tel.length > 0) {
            const rawPhone = selected.tel[0];
            const cleanPhone = rawPhone.replace(/[^\d+]/g, '');
            setEmpPhone(cleanPhone);
          }
          if (!empName && selected.name && selected.name.length > 0) {
            setEmpName(selected.name[0]);
          }
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          alert('تعذر فتح جهات الاتصال: ' + (err.message || 'خطأ غير معروف'));
        }
      }
    } else {
      alert('خاصية الوصول إلى جهات الاتصال مدعومة على متصفحات الهواتف الذكية (Android/iOS). يرجى إدخال الرقم يدوياً.');
    }
  };

  const handlePickContactClick = () => {
    const granted = localStorage.getItem('contacts_permission_granted');
    if (granted === 'true') {
      requestAndPickContact();
    } else {
      setShowPermissionPrompt(true);
    }
  };

  const employees = db.getEmployees();
  const orgUnits = db.getOrgUnits();
  const jobPositions = db.getJobPositions();
  const assets = db.getAssets();

  const filteredEmployees = employees.filter((emp) => {
    const matchesSearch =
      emp.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.employee_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      emp.phone_number.includes(searchQuery);
    const matchesRole = roleFilter === 'all' || emp.user?.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const handleSaveEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!empName.trim() || !empPhone.trim()) return;

    try {
      if (editingEmployee) {
        db.saveEmployee(
          {
            id: editingEmployee.id,
            employee_code: empCode.trim() || editingEmployee.employee_code,
            full_name: empName.trim(),
            phone_number: empPhone.trim(),
            organizational_unit_id: empUnitId || orgUnits[0]?.id || '',
            job_position_id: empJobId || jobPositions[0]?.id || '',
          },
          empRole,
          {
            can_create_assets: canCreateAssets,
            can_edit_existing_assets: canEditExistingAssets,
          }
        );
        
        if (generateNewPin) {
          const newPin = db.resetEmployeePin(editingEmployee.id);
          setProvisionedCodeModal({ name: empName, code: newPin });
        }
        
        setShowAddEmpModal(false);
        setEditingEmployee(null);
        setGenerateNewPin(false);
      } else {
        const result = db.saveEmployee(
          {
            employee_code: empCode.trim() || `EMP-${Math.floor(1000 + Math.random() * 9000)}`,
            full_name: empName.trim(),
            phone_number: empPhone.trim(),
            organizational_unit_id: empUnitId || orgUnits[0]?.id || '',
            job_position_id: empJobId || jobPositions[0]?.id || '',
          },
          empRole,
          {
            can_create_assets: canCreateAssets,
            can_edit_existing_assets: canEditExistingAssets,
          }
        );
        setShowAddEmpModal(false);
        setEmpName('');
        setEmpPhone('');
        setEmpCode('');
        setCanCreateAssets(false);
        setCanEditExistingAssets(false);
        setProvisionedCodeModal({ name: result.employee.full_name, code: result.setupCode });
      }
    } catch (err: any) {
      alert(err.message || 'حدث خطأ أثناء حفظ بيانات الموظف');
    }
  };

  const openEditEmployee = (emp: Employee & { user?: any }) => {
    setEditingEmployee(emp);
    const cleanPhone =
      !emp.phone_number ||
      emp.phone_number === '+966500000000' ||
      emp.phone_number === '+96650000000'
        ? ''
        : emp.phone_number;
    const cleanName =
      !emp.full_name || emp.full_name === 'موظف جديد'
        ? ''
        : emp.full_name;
    setEmpName(cleanName);
    setEmpPhone(cleanPhone);
    setEmpCode(emp.employee_code);
    setEmpUnitId(emp.organizational_unit_id || '');
    setEmpJobId(emp.job_position_id || '');
    setEmpRole(emp.user?.role || 'specialist_employee');
    setCanCreateAssets(emp.user?.can_create_assets ?? false);
    setCanEditExistingAssets(emp.user?.can_edit_existing_assets ?? false);
    setGenerateNewPin(false);
    setShowAddEmpModal(true);
  };

  const handleDeleteEmployee = () => {
    if (!editingEmployee) return;
    if (currentUser?.role !== 'system_admin') {
      alert('عذراً، صلاحية حذف الموظفين مقتصرة على مدير النظام فقط');
      return;
    }
    if (confirm(`هل أنت متأكد من رغبتك في حذف الموظف "${editingEmployee.full_name}" وحسابه نهائياً؟`)) {
      try {
        db.deleteEmployee(editingEmployee.id);
        setShowAddEmpModal(false);
        setEditingEmployee(null);
      } catch (err: any) {
        alert(err.message || 'حدث خطأ أثناء حذف الموظف');
      }
    }
  };

  const getRoleBadge = (role?: string) => {
    switch (role) {
      case 'system_admin':
        return <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold bg-purple-100 text-purple-800 border border-purple-200">مدير النظام</span>;
      case 'approval_authority':
        return <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold bg-blue-100 text-blue-800 border border-blue-200">سلطة الاعتماد</span>;
      case 'support_engineer':
        return <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold bg-cyan-100 text-cyan-800 border border-cyan-200">مهندس دعم</span>;
      case 'network_engineer':
        return <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold bg-teal-100 text-teal-800 border border-teal-200">مهندس شبكات</span>;
      default:
        return <span className="px-2.5 py-0.5 rounded-lg text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200">أخصائي موظف</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="glass-card-t2 rounded-3xl p-6 sm:p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border border-white/80 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100/90 text-blue-800 border border-blue-200 text-xs font-bold mb-2">
            <Users className="w-3.5 h-3.5 text-blue-700" />
            <span>سجل الموظفين والصلاحيات (Employees & Accounts)</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A2E] tracking-tight">
            إدارة الموظفين والحسابات والعهد
          </h2>
          <p className="text-xs sm:text-sm text-[#4A4A5A] mt-1">
            عرض القائمة المنسقة بصفوف احترافية ونظيفة، إدارة رموز الوصول، وتتبع عهد الأصول التقنية
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setEditingEmployee(null);
              setEmpName('');
              setEmpPhone('');
              setEmpCode('');
              setEmpUnitId(orgUnits[0]?.id || '');
              setEmpJobId(jobPositions[0]?.id || '');
              setEmpRole('specialist_employee');
              setCanCreateAssets(false);
              setCanEditExistingAssets(false);
              setShowAddEmpModal(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#4A90D9] hover:bg-[#3b7dc1] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#4A90D9]/20 transition-all active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة موظف جديد</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="glass-card-t1 rounded-2xl p-4 border border-white/80 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-md">
          <Search className="w-4 h-4 text-[#8E8E93] absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="البحث بالاسم، الرقم الوظيفي، أو رقم الجوال..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pr-9 pl-4 py-2 rounded-xl bg-white/70 border border-white/60 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#4A90D9]"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-bold text-[#8E8E93]">الدور:</span>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-bold text-[#1A1A2E] cursor-pointer"
            >
              <option value="all">كافة الأدوار</option>
              <option value="system_admin">مدير النظام</option>
              <option value="approval_authority">سلطة الاعتماد</option>
              <option value="support_engineer">مهندس دعم</option>
              <option value="network_engineer">مهندس شبكات</option>
              <option value="specialist_employee">أخصائي موظف</option>
            </select>
          </div>

          <span className="bg-white px-3 py-1.5 rounded-xl border border-gray-100 font-bold text-xs text-[#1A1A2E] shadow-xs">
            العدد: {filteredEmployees.length}
          </span>
        </div>
      </div>

      {/* REFINED PROFESSIONAL LIST VIEW (جدول عارض القوائم المحترف بارتفاع صفوف مثالي وبيانات مركزة) */}
      <div className="glass-card-t1 rounded-3xl border border-white/80 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-white/80 border-b border-gray-100 text-[11px] font-extrabold text-[#8E8E93] uppercase tracking-wider">
                <th className="py-2.5 px-4 w-[42%]">الموظف والرقم الوظيفي</th>
                <th className="py-2.5 px-4">المسمى الوظيفي</th>
                <th className="py-2.5 px-4">الصلاحية (RBAC)</th>
                <th className="py-2.5 px-4 text-center w-[130px]">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100/80 text-xs">
              {filteredEmployees.map((emp: any) => {
                return (
                  <tr
                    key={emp.id}
                    className="hover:bg-blue-50/40 transition-colors group"
                  >
                    {/* Employee & Code */}
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-7 h-7 rounded-xl bg-gradient-to-tr from-[#4A90D9] to-blue-600 text-white flex items-center justify-center font-bold text-xs shadow-xs shrink-0">
                          {emp.full_name.charAt(0)}
                        </div>
                        <div>
                          <span className="font-bold text-[#1A1A2E] block text-xs sm:text-sm">{emp.full_name}</span>
                          <span className="font-mono text-[10px] text-[#4A90D9] bg-blue-50 px-1.5 py-0.2 rounded font-bold">
                            {emp.employee_code}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Position */}
                    <td className="py-2.5 px-4 font-semibold text-[#4A4A5A]">
                      {emp.position?.name || 'غير محدد'}
                    </td>

                    {/* Role Badge & Extra Asset Permissions */}
                    <td className="py-2.5 px-4">
                      <div className="flex flex-col gap-1 items-start">
                        {getRoleBadge(emp.user?.role)}
                        {emp.user?.can_create_assets && (
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                            + إضافة أصول
                          </span>
                        )}
                        {emp.user?.can_edit_existing_assets && (
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded">
                            تعديل أصول
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Actions: Edit button with icon, label, and shadow */}
                    <td className="py-2.5 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => openEditEmployee(emp)}
                          title="تعديل بيانات وصلاحيات الموظف"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-[#4A90D9] text-[#1A1A2E] hover:text-white border border-gray-200/90 hover:border-[#4A90D9] text-xs font-bold shadow-md shadow-gray-200/80 hover:shadow-[#4A90D9]/25 transition-all duration-150 active:scale-95 cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-[#4A90D9] group-hover:text-white transition-colors" />
                          <span>تعديل</span>
                        </button>
                        {currentUser?.role === 'system_admin' && (
                          <button
                            onClick={() => {
                              setEditingEmployee(emp);
                              if (confirm(`هل أنت متأكد من رغبتك في حذف الموظف "${emp.full_name}"؟`)) {
                                try {
                                  db.deleteEmployee(emp.id);
                                } catch (err: any) {
                                  alert(err.message || 'خطأ أثناء الحذف');
                                }
                              }
                            }}
                            title="حذف الموظف"
                            className="p-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-500 border border-gray-200 hover:border-rose-200 shadow-sm transition-all active:scale-95 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredEmployees.length === 0 && (
          <div className="p-12 text-center space-y-3">
            <Users className="w-12 h-12 text-[#8E8E93] mx-auto opacity-50" />
            <h3 className="text-base font-bold text-[#1A1A2E]">لا يوجد موظفون مطابكون للبحث</h3>
            <p className="text-xs text-[#4A4A5A]">جرب تغيير كلمة البحث أو إضافة موظف جديد.</p>
          </div>
        )}
      </div>

      {/* ONE-TIME SETUP CODE DISPLAY MODAL */}
      {provisionedCodeModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-card-t1 rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-5 border border-white shadow-2xl text-center">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-800 mx-auto flex items-center justify-center shadow-lg">
              <KeyRound className="w-7 h-7" />
            </div>
            <div>
              <span className="text-xs font-bold text-amber-800 bg-amber-50 px-3 py-1 rounded-full border border-amber-200">
                رمز الدخول المؤقت للموظف الجديد
              </span>
              <h3 className="text-lg font-black text-[#1A1A2E] mt-2">
                {provisionedCodeModal.name}
              </h3>
              <p className="text-xs text-[#4A4A5A] mt-1">
                هذا الرمز مكون من 4 أرقام ويُستخدم لتسجيل دخول الموظف لأول مرة (يرجى إبلاغه به):
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-gray-200 shadow-inner flex items-center justify-between">
              <span className="font-mono text-3xl font-black text-[#4A90D9] tracking-widest">
                {provisionedCodeModal.code}
              </span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText(provisionedCodeModal.code);
                  alert('تم نسخ الرمز للحافظة');
                }}
                className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition-colors"
              >
                نسخ
              </button>
            </div>

            <button
              onClick={() => setProvisionedCodeModal(null)}
              className="w-full py-3 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3b7dc1] shadow-md shadow-[#4A90D9]/25 cursor-pointer"
            >
              تم النسخ وإغلاق النافذة
            </button>
          </div>
        </div>
      )}

      {/* ADD / EDIT EMPLOYEE MODAL */}
      {showAddEmpModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEmployee}
            className="glass-card-t1 rounded-3xl max-w-lg w-full p-6 sm:p-7 space-y-4 border border-white shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-[#1A1A2E] flex items-center gap-2">
                <Users className="w-5 h-5 text-[#4A90D9]" />
                <span>{editingEmployee ? 'تعديل حساب موظف' : 'تسجيل موظف وحساب جديد'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowAddEmpModal(false)}
                className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-[#1A1A2E] block mb-1">الاسم الكامل *</label>
                <input
                  type="text"
                  required
                  value={empName}
                  onChange={(e) => setEmpName(e.target.value)}
                  autoComplete="off"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#4A90D9]/30 focus:border-[#4A90D9]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-[#1A1A2E]">رقم الجوال *</label>
                    <button
                      type="button"
                      onClick={handlePickContactClick}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#4A90D9] hover:text-[#3b7dc1] hover:underline"
                      title="جلب رقم الهاتف من جهات الاتصال بالجوال"
                    >
                      <BookUser className="w-3.5 h-3.5" />
                      <span>جلب من جهات الاتصال</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={empPhone}
                    onChange={(e) => setEmpPhone(e.target.value)}
                    autoComplete="off"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-[#4A90D9]/30 focus:border-[#4A90D9]"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">الرقم الوظيفي (تلقائي أو مخصص)</label>
                  <input
                    type="text"
                    value={empCode}
                    onChange={(e) => setEmpCode(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">الوحدة التنظيمية</label>
                  <select
                    value={empUnitId}
                    onChange={(e) => setEmpUnitId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 text-xs font-semibold cursor-pointer"
                  >
                    <option value="">بدون وحدة تنظيمية</option>
                    {orgUnits.map((u) => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">المسمى الوظيفي</label>
                  <select
                    value={empJobId}
                    onChange={(e) => setEmpJobId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 text-xs font-semibold cursor-pointer"
                  >
                    <option value="">بدون مسمى</option>
                    {jobPositions.map((j) => (
                      <option key={j.id} value={j.id}>{j.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-[#1A1A2E] block mb-1">دور وصلاحية النظام (RBAC)</label>
                <select
                  value={empRole}
                  onChange={(e) => setEmpRole(e.target.value as UserRole)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 text-xs font-bold text-[#4A90D9] cursor-pointer"
                >
                  <option value="specialist_employee">أخصائي موظف (فتح تذاكر ومتابعة الأصول)</option>
                  <option value="support_engineer">مهندس دعم فني (استلام وإصلاح البلاغات)</option>
                  <option value="network_engineer">مهندس شبكات وبنية تحتية</option>
                  <option value="approval_authority">سلطة الاعتماد (اعتماد قطع المخزون وإغلاق التذاكر)</option>
                  <option value="system_admin">مدير النظام (تحكم كامل في الحوكمة والأصول)</option>
                </select>
              </div>

              {/* Asset Management Permissions (Checkbox options) */}
              {empRole !== 'system_admin' ? (
                <div className="p-3.5 rounded-2xl bg-blue-50/80 border border-blue-200/90 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs text-[#1A1A2E] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-blue-700" />
                      <span>صلاحيات إدارة الأصول والمعدات</span>
                    </span>
                    <span className="text-[10px] text-blue-700 bg-blue-100/70 px-2 py-0.5 rounded-full font-bold">
                      أذونات مخصصة
                    </span>
                  </div>

                  <div className="space-y-2.5">
                    {/* Checkbox 1: Create Assets (and edit own unsynced) */}
                    <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white border border-blue-100 hover:border-blue-300 transition-colors cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={canCreateAssets}
                        onChange={(e) => setCanCreateAssets(e.target.checked)}
                        className="mt-0.5 w-4 h-4 text-[#4A90D9] rounded border-gray-300 focus:ring-[#4A90D9] cursor-pointer"
                      />
                      <div className="flex-1">
                        <span className="font-bold text-xs text-[#1A1A2E] block">
                          منح صلاحية اضافة اصول جديدة
                        </span>
                        <span className="text-[11px] text-[#4A4A5A] block mt-0.5 leading-relaxed">
                          عند اختيارها تظهر للمستخدم شاشة ادارة الاصول لاضافة اصل جديد فقط مع امكانية تعديل الاصول المدخلة حديثا من قبل نفس المستخدم ( لم تتم مزامنتها بعد).
                        </span>
                      </div>
                    </label>

                    {/* Checkbox 2: Edit Existing Stored Assets */}
                    <label className="flex items-start gap-2.5 p-2.5 rounded-xl bg-white border border-blue-100 hover:border-blue-300 transition-colors cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={canEditExistingAssets}
                        onChange={(e) => setCanEditExistingAssets(e.target.checked)}
                        className="mt-0.5 w-4 h-4 text-[#4A90D9] rounded border-gray-300 focus:ring-[#4A90D9] cursor-pointer"
                      />
                      <div className="flex-1">
                        <span className="font-bold text-xs text-[#1A1A2E] block">
                          منح صلاحية تعديل اصول موجودة
                        </span>
                        <span className="text-[11px] text-[#4A4A5A] block mt-0.5 leading-relaxed">
                          تمنح صلاحية لتعديل بيانات اصول مخزنة من سابق.
                        </span>
                      </div>
                    </label>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-purple-50/80 border border-purple-200 text-xs font-bold text-purple-900 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-purple-700 shrink-0" />
                  <span>
                    ملاحظة: صلاحية مدير النظام (Admin) تمتلك كافة الصلاحيات على الأصول تلقائياً (إضافة، تعديل، وحذف).
                  </span>
                </div>
              )}

              {editingEmployee && (
                <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={generateNewPin}
                      onChange={(e) => setGenerateNewPin(e.target.checked)}
                      className="w-4 h-4 text-[#4A90D9]"
                    />
                    <span className="font-bold text-amber-900">إعادة تعيين وتوليد رمز دخول جديد (PIN) لهذا الموظف</span>
                  </label>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
              <button
                type="submit"
                className="flex-1 py-3 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3b7dc1] shadow-md shadow-[#4A90D9]/20 cursor-pointer"
              >
                {editingEmployee ? 'حفظ التعديلات' : 'حفظ وتسجيل الموظف'}
              </button>

              {editingEmployee && currentUser?.role === 'system_admin' && (
                <button
                  type="button"
                  onClick={handleDeleteEmployee}
                  className="px-4 py-3 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>حذف</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowAddEmpModal(false)}
                className="px-4 py-3 rounded-xl bg-gray-100 text-gray-700 text-xs font-bold hover:bg-gray-200 cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Permission prompt for mobile contacts */}
      {showPermissionPrompt && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card-t1 rounded-3xl max-w-sm w-full p-6 space-y-4 border border-white shadow-2xl text-center">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#4A90D9] mx-auto flex items-center justify-center">
              <BookUser className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#1A1A2E]">طلب إذن الوصول لجهات الاتصال</h3>
              <p className="text-xs text-[#4A4A5A] mt-2 leading-relaxed">
                هل تسمح للتطبيق بالوصول إلى جهات الاتصال في هاتفك لجلب وتعبئة رقم الهاتف واسم الموظف بسهولة؟
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={requestAndPickContact}
                className="flex-1 py-2.5 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3b7dc1] transition-all"
              >
                السماح بالوصول
              </button>
              <button
                type="button"
                onClick={() => setShowPermissionPrompt(false)}
                className="px-4 py-2.5 rounded-xl glass-button-t4 text-xs font-semibold"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
