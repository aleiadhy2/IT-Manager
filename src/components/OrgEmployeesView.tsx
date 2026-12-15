import React, { useMemo, useState } from 'react';
import {
  Users,
  Plus,
  Search,
  KeyRound,
  AlertTriangle,
  X,
  Edit2,
  Trash2,
  ShieldCheck,
  BookUser,
  Eye,
  EyeOff,
  Lock,
  User,
  Phone,
  Briefcase,
  Building2,
  CheckCircle2,
  Laptop,
} from 'lucide-react';
import { db } from '../data/localDb';
import { Employee, UserRole } from '../types';
import { useConfirm } from '../context/ConfirmContext';
import { useToast } from '../context/ToastContext';

export const OrgEmployeesView: React.FC = () => {
  const { confirmDialog } = useConfirm();
  const { showToast } = useToast();
  const currentUser = db.getCurrentUser();
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');
  const [unitFilter, setUnitFilter] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [showAddEmpModal, setShowAddEmpModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [provisionedCodeModal, setProvisionedCodeModal] = useState<{ name: string; code: string } | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  // Tabs state in Add/Edit Employee modal: 'details' or 'permissions'
  const [empModalTab, setEmpModalTab] = useState<'details' | 'permissions'>('details');

  // Viewing Employee Details Modal State
  const [viewingEmployee, setViewingEmployee] = useState<any | null>(null);
  const [isDetailsOtpRevealed, setIsDetailsOtpRevealed] = useState(false);

  // Form State
  const [empName, setEmpName] = useState('');
  const [empPhone, setEmpPhone] = useState('');
  const [empCode, setEmpCode] = useState('');
  const [empUnitId, setEmpUnitId] = useState('');
  const [empJobId, setEmpJobId] = useState('');
  const [empRole, setEmpRole] = useState<UserRole>('specialist_employee');
  const [canCreateAssets, setCanCreateAssets] = useState(false);
  const [canEditExistingAssets, setCanEditExistingAssets] = useState(false);
  const [allowAppLogin, setAllowAppLogin] = useState<boolean>(true);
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
          setModalError('تعذر فتح جهات الاتصال: ' + (err.message || 'خطأ غير معروف'));
        }
      }
    } else {
      setModalError('خاصية الوصول إلى جهات الاتصال مدعومة على متصفحات الهواتف الذكية (Android/iOS). يرجى إدخال الرقم يدوياً.');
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

  const assetCountByEmployeeId = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of assets) {
      if (a.assigned_employee_id) {
        counts[a.assigned_employee_id] = (counts[a.assigned_employee_id] || 0) + 1;
      }
    }
    return counts;
  }, [assets]);

  const activeLoginCount = useMemo(
    () =>
      employees.filter(
        (emp: any) => emp.allow_app_login ?? emp.user?.allow_app_login ?? true
      ).length,
    [employees]
  );

  const disabledLoginCount = employees.length - activeLoginCount;

  const assignedAssetsTotal = useMemo(
    () => assets.filter((a) => Boolean(a.assigned_employee_id)).length,
    [assets]
  );

  const openCreateEmployeeModal = () => {
    setModalError(null);
    setEditingEmployee(null);
    setEmpName('');
    setEmpPhone('');
    setEmpCode('');
    setEmpUnitId(orgUnits[0]?.id || '');
    setEmpJobId(jobPositions[0]?.id || '');
    setEmpRole('specialist_employee');
    setCanCreateAssets(false);
    setCanEditExistingAssets(false);
    setAllowAppLogin(true);
    setEmpModalTab('details');
    setShowAddEmpModal(true);
  };

  const filteredEmployees = employees.filter((emp: any) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      emp.full_name.toLowerCase().includes(q) ||
      emp.employee_code.toLowerCase().includes(q) ||
      emp.phone_number.toLowerCase().includes(q) ||
      (emp.unit?.name || '').toLowerCase().includes(q) ||
      (emp.position?.name || '').toLowerCase().includes(q);
    const matchesRole = roleFilter === 'all' || emp.user?.role === roleFilter;
    const matchesUnit = unitFilter === 'all' || emp.organizational_unit_id === unitFilter;
    return matchesSearch && matchesRole && matchesUnit;
  });

  const handleSaveEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    if (!empName.trim()) {
      setEmpModalTab('details');
      setModalError('يرجى إدخال الاسم الكامل للموظف');
      return;
    }
    if (!empPhone.trim()) {
      setEmpModalTab('details');
      setModalError('يرجى إدخال رقم جوال الموظف');
      return;
    }

    if (editingEmployee) {
      confirmDialog({
        title: 'تأكيد تعديل بيانات الموظف',
        message: `هل أنت متأكد من حفظ التعديلات على بيانات وصلاحيات الموظف "${empName.trim()}"؟${
          generateNewPin ? '\n(سيتم أيضاً إعادة توليد رمز تحقق OTP جديد)' : ''
        }`,
        confirmText: 'نعم، حفظ التعديلات',
        variant: 'warning',
        onConfirm: () => {
          try {
            db.saveEmployee(
              {
                id: editingEmployee.id,
                employee_code: empCode.trim() || editingEmployee.employee_code,
                full_name: empName.trim(),
                phone_number: empPhone.trim(),
                organizational_unit_id: empUnitId || orgUnits[0]?.id || '',
                job_position_id: empJobId || jobPositions[0]?.id || '',
                allow_app_login: allowAppLogin,
              },
              empRole,
              {
                can_create_assets: canCreateAssets,
                can_edit_existing_assets: canEditExistingAssets,
                allow_app_login: allowAppLogin,
              }
            );

            if (generateNewPin) {
              const newPin = db.resetEmployeePin(editingEmployee.id);
              setProvisionedCodeModal({ name: empName, code: newPin });
            }

            setShowAddEmpModal(false);
            setEditingEmployee(null);
            setGenerateNewPin(false);
            showToast('success', `تم تحديث بيانات الموظف "${empName.trim()}" بنجاح.`);
          } catch (err: any) {
            setModalError(err?.message || 'حدث خطأ أثناء حفظ بيانات الموظف');
          }
        },
      });
      return;
    }

    try {
      const result = db.saveEmployee(
        {
          employee_code: empCode.trim() || `EMP-${Math.floor(1000 + Math.random() * 9000)}`,
          full_name: empName.trim(),
          phone_number: empPhone.trim(),
          organizational_unit_id: empUnitId || orgUnits[0]?.id || '',
          job_position_id: empJobId || jobPositions[0]?.id || '',
          allow_app_login: allowAppLogin,
        },
        empRole,
        {
          can_create_assets: canCreateAssets,
          can_edit_existing_assets: canEditExistingAssets,
          allow_app_login: allowAppLogin,
        }
      );
      setShowAddEmpModal(false);
      setEmpName('');
      setEmpPhone('');
      setEmpCode('');
      setCanCreateAssets(false);
      setCanEditExistingAssets(false);
      setAllowAppLogin(true);
      setProvisionedCodeModal({ name: result.employee.full_name, code: result.setupCode });
      showToast('success', `تم تسجيل الموظف "${result.employee.full_name}" بنجاح.`);
    } catch (err: any) {
      setModalError(err?.message || 'حدث خطأ أثناء حفظ بيانات الموظف');
    }
  };

  const openEditEmployee = (emp: Employee & { user?: any }) => {
    setModalError(null);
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
    setAllowAppLogin(emp.allow_app_login ?? emp.user?.allow_app_login ?? true);
    setGenerateNewPin(false);
    setEmpModalTab('details');
    setShowAddEmpModal(true);
  };

  const requestDeleteEmployee = (targetEmp: Employee, _fromModal: boolean = false) => {
    if (currentUser?.role !== 'system_admin') {
      return;
    }

    const blockReason = db.getEmployeeDeletionBlockReason(targetEmp.id);
    if (blockReason) {
      showToast('error', blockReason, { title: 'تعذر حذف الموظف' });
      return;
    }

    confirmDialog({
      title: 'تأكيد حذف الموظف',
      message: `هل أنت متأكد من رغبتك في حذف الموظف "${targetEmp.full_name}" وحسابه المرتبط؟\n(ملاحظة: عملية الحذف ناعمة Soft Delete ويمكن استرجاع البيانات لاحقاً)`,
      isDanger: true,
      onConfirm: () => {
        try {
          const ok = db.deleteEmployee(targetEmp.id);
          if (ok) {
            setModalError(null);
            setShowAddEmpModal(false);
            setEditingEmployee(null);
            showToast('success', `تم حذف الموظف "${targetEmp.full_name}" بنجاح.`);
          } else {
            showToast('error', 'تعذر العثور على سجل الموظف المطلوب حذفه.', {
              title: 'تعذر حذف الموظف',
            });
          }
        } catch (err: any) {
          showToast('error', err?.message || 'تعذر حذف الموظف.', {
            title: 'تعذر حذف الموظف',
          });
        }
      },
    });
  };

  const handleDeleteEmployee = () => {
    if (!editingEmployee) return;
    requestDeleteEmployee(editingEmployee, true);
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

  const getAvatarTheme = (role?: string) => {
    switch (role) {
      case 'system_admin':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'approval_authority':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'support_engineer':
        return 'bg-cyan-100 text-cyan-800 border-cyan-200';
      case 'network_engineer':
        return 'bg-teal-100 text-teal-800 border-teal-200';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-200';
    }
  };

  const hasActiveFilters = Boolean(searchQuery.trim()) || roleFilter !== 'all' || unitFilter !== 'all';

  return (
    <div className="space-y-5">
      {/* Top Header with Back Button */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-1">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              const appEl = document.querySelector('header');
              // Trigger navigation back to dashboard or home tab if available
              const dashboardTabBtn = document.querySelector('[data-tab="dashboard"]') || document.querySelector('aside button');
              if (dashboardTabBtn) {
                (dashboardTabBtn as HTMLButtonElement).click();
              }
            }}
            className="p-2.5 rounded-2xl bg-white hover:bg-slate-50 text-[#1A1A2E] border border-slate-200/90 shadow-xs transition-colors cursor-pointer flex items-center justify-center"
            title="العودة للرئيسية"
            aria-label="العودة للرئيسية"
          >
            <svg className="w-4 h-4 rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
            </svg>
          </button>
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A2E] tracking-tight">
              إدارة الموظفين والحسابات والعهد
            </h2>
            <p className="text-xs sm:text-sm text-[#4A4A5A] mt-0.5">
              عرض وتعديل بيانات الموظفين والوحدات التنظيمية وصلاحيات النظام
            </p>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-white/95 rounded-2xl p-3.5 sm:p-4 border border-slate-200/90 shadow-sm space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#475569] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="البحث بالاسم، الرقم الوظيفي، الإدارة، أو المسمى..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="البحث عن موظف"
              className="w-full pr-10 pl-9 py-2.5 rounded-xl bg-slate-50/70 border border-slate-200 text-xs sm:text-sm text-[#0F172A] placeholder:text-[#475569]/70 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#4A90D9]/30 focus:border-[#4A90D9] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-1 rounded-lg text-slate-500 hover:text-[#0F172A] hover:bg-slate-200/60 absolute left-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
                aria-label="مسح البحث"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowFilters(!showFilters)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-all cursor-pointer shrink-0 ${
              showFilters || hasActiveFilters
                ? 'bg-[#4A90D9] text-white border-[#4A90D9] shadow-sm'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <span>فلترة النتائج</span>
            {hasActiveFilters && (
              <span className="w-2 h-2 rounded-full bg-amber-400" />
            )}
          </button>
        </div>

        {/* Collapsible Filters Panel */}
        {showFilters && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3 animate-in fade-in duration-150">
            <div className="flex items-center gap-2">
              <label htmlFor="emp-role-filter" className="text-xs font-bold text-[#475569] whitespace-nowrap">
                الدور:
              </label>
              <select
                id="emp-role-filter"
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#0F172A] cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#4A90D9]/30 focus:border-[#4A90D9]"
              >
                <option value="all">كافة الأدوار</option>
                <option value="system_admin">مدير النظام</option>
                <option value="approval_authority">سلطة الاعتماد</option>
                <option value="support_engineer">مهندس دعم</option>
                <option value="network_engineer">مهندس شبكات</option>
                <option value="specialist_employee">أخصائي موظف</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <label htmlFor="emp-unit-filter" className="text-xs font-bold text-[#475569] whitespace-nowrap">
                الوحدة:
              </label>
              <select
                id="emp-unit-filter"
                value={unitFilter}
                onChange={(e) => setUnitFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#0F172A] cursor-pointer max-w-[210px] focus:outline-none focus:ring-2 focus:ring-[#4A90D9]/30 focus:border-[#4A90D9]"
              >
                <option value="all">كافة الوحدات</option>
                {orgUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setRoleFilter('all');
                  setUnitFilter('all');
                }}
                className="px-3 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                إعادة ضبط الفلاتر
              </button>
            )}

            <span className="text-xs font-semibold text-[#475569] mr-auto whitespace-nowrap">
              النتائج المطابقة:{' '}
              <strong className="font-mono tabular-nums text-[#0F172A]">{filteredEmployees.length}</strong>
            </span>
          </div>
        )}
      </div>

      {/* EMPLOYEE CARDS GRID */}
      {filteredEmployees.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
          {filteredEmployees.map((emp: any) => {
            const user = emp.user;
            const isLoginAllowed = emp.allow_app_login ?? user?.allow_app_login ?? true;
            const assignedCount = assetCountByEmployeeId[emp.id] || 0;
            const hasAssetCreate = Boolean(user?.can_create_assets);
            const hasAssetEdit = Boolean(user?.can_edit_existing_assets);

            return (
              <article
                key={emp.id}
                className="bg-gradient-to-l from-slate-100/90 to-white rounded-3xl border border-slate-200/90 shadow-lg hover:shadow-xl hover:border-[#4A90D9]/50 transition-all duration-200 flex flex-col justify-between overflow-hidden"
              >
                {/* Card Body */}
                <div className="p-4 sm:p-5 flex-1 flex flex-col gap-3.5">
                  {/* Top Identity & Position Row */}
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setViewingEmployee(emp);
                        setIsDetailsOtpRevealed(false);
                      }}
                      className="flex items-center gap-3 min-w-0 flex-1 text-right group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A90D9]/40 rounded-xl"
                      title="عرض تفاصيل الموظف"
                    >
                      <div
                        className={`w-11 h-11 rounded-xl border flex items-center justify-center font-extrabold text-sm shrink-0 transition-colors ${getAvatarTheme(
                          user?.role
                        )}`}
                      >
                        {emp.full_name?.trim()?.charAt(0) || 'م'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="text-sm sm:text-[15px] font-extrabold text-[#1A1A2E] group-hover:text-[#4A90D9] transition-colors truncate">
                          {emp.full_name}
                        </h3>
                        <p className="text-xs text-[#4A4A5A] mt-0.5 truncate font-semibold">
                          {emp.unit?.name || 'بدون إدارة أو دائرة'}
                        </p>
                      </div>
                    </button>

                    {emp.position?.name && (
                      <span className="text-[11px] font-bold text-[#4A90D9] bg-blue-50 px-2.5 py-1 rounded-lg border border-blue-100 shrink-0 truncate max-w-[140px]">
                        {emp.position.name}
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Footer Actions */}
                <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50/70 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setViewingEmployee(emp);
                      setIsDetailsOtpRevealed(false);
                    }}
                    className="flex-1 min-h-[36px] py-1.5 px-3 rounded-xl bg-white hover:bg-blue-50 text-[#0F172A] hover:text-[#4A90D9] border border-slate-200 hover:border-blue-200 text-xs font-bold transition-colors duration-150 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A90D9]/30"
                  >
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                    <span>التفاصيل</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openEditEmployee(emp)}
                    className="flex-1 min-h-[36px] py-1.5 px-3 rounded-xl bg-white hover:bg-[#4A90D9] text-[#0F172A] hover:text-white border border-slate-200 hover:border-[#4A90D9] text-xs font-bold transition-colors duration-150 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A90D9]/30"
                  >
                    <Edit2 className="w-3.5 h-3.5 shrink-0" />
                    <span>تعديل</span>
                  </button>

                  {currentUser?.role === 'system_admin' && (
                    <button
                      type="button"
                      onClick={() => requestDeleteEmployee(emp, false)}
                      title="حذف الموظف"
                      aria-label={`حذف ${emp.full_name}`}
                      className="min-h-[36px] min-w-[36px] p-2 rounded-xl bg-white hover:bg-rose-50 text-rose-600 border border-slate-200 hover:border-rose-200 transition-colors duration-150 flex items-center justify-center cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="bg-white/95 rounded-2xl border border-slate-200/90 p-12 text-center space-y-3 shadow-xs">
          <Users className="w-12 h-12 text-slate-400 mx-auto" />
          <h3 className="text-base font-bold text-[#0F172A]">لا يوجد موظفون مطابقون للبحث</h3>
          <p className="text-xs sm:text-sm text-[#475569]">
            {hasActiveFilters
              ? 'جرب تعديل كلمات البحث أو الفلاتر لعرض المزيد من الموظفين.'
              : 'لم يتم تسجيل أي موظف في النظام بعد.'}
          </p>
          <div className="pt-1 flex items-center justify-center gap-2">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setRoleFilter('all');
                  setUnitFilter('all');
                }}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0F172A] text-xs font-bold transition-colors cursor-pointer"
              >
                عرض جميع الموظفين
              </button>
            ) : (
              <button
                type="button"
                onClick={openCreateEmployeeModal}
                className="px-4 py-2 rounded-xl bg-[#4A90D9] hover:bg-[#3b7dc1] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                إضافة موظف جديد
              </button>
            )}
          </div>
        </div>
      )}

      {/* FLOATING ACTION BUTTON (FAB) - زر عائم لإضافة موظف جديد */}
      <div className="fixed bottom-24 sm:bottom-28 left-6 sm:left-10 z-40">
        <button
          type="button"
          onClick={openCreateEmployeeModal}
          className="flex items-center gap-2 px-4 py-3.5 rounded-full bg-gradient-to-r from-[#4A90D9] to-blue-600 text-white font-bold text-xs sm:text-sm shadow-xl shadow-[#4A90D9]/35 hover:shadow-[#4A90D9]/50 hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer border border-white/40 backdrop-blur-md group"
          title="إضافة موظف جديد"
        >
          <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center group-hover:rotate-90 transition-transform duration-200">
            <Plus className="w-4 h-4 text-white" />
          </div>
          <span className="hidden sm:inline">إضافة موظف جديد</span>
        </button>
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
                رمز التحقق (OTP) للدخول لمرة واحدة
              </span>
              <h3 className="text-lg font-black text-[#1A1A2E] mt-2">
                {provisionedCodeModal.name}
              </h3>
              <p className="text-xs text-[#4A4A5A] mt-1 leading-relaxed">
                هذا الرمز يعمل ككلمة مرور لمرة واحدة لتسجيل الدخول الأول للموظف عبر رقم الهاتف. عند دخوله بالرمز، سيتم توجيهه مباشرة لشاشة إنشاء كلمة مروره الدائمة، ولن يُطلب منه رمز التحقق OTP بعد ذلك:
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white border border-gray-200 shadow-inner flex items-center justify-between">
              <span className="font-mono text-3xl font-black text-[#4A90D9] tracking-widest">
                {provisionedCodeModal.code}
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(provisionedCodeModal.code);
                  showToast('success', `تم نسخ رمز الدخول (${provisionedCodeModal.code}) إلى الحافظة.`);
                }}
                className="p-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition-colors cursor-pointer"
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

      {/* ADD / EDIT EMPLOYEE MODAL WITH TABS */}
      {showAddEmpModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEmployee}
            className="glass-card-t1 rounded-3xl max-w-lg w-full p-6 sm:p-7 space-y-4 border border-white shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-[#1A1A2E] flex items-center gap-2">
                <Users className="w-5 h-5 text-[#4A90D9]" />
                <span>{editingEmployee ? 'تعديل بيانات وحساب الموظف' : 'تسجيل موظف وحساب جديد'}</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setModalError(null);
                  setShowAddEmpModal(false);
                }}
                className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-start justify-between gap-2"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{modalError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setModalError(null)}
                  className="p-0.5 rounded hover:bg-rose-100 text-rose-700 shrink-0 cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* SEGMENTED TAB SWITCHER */}
            <div className="flex border-b border-gray-200 bg-gray-50/70 p-1 rounded-2xl gap-1">
              <button
                type="button"
                onClick={() => setEmpModalTab('details')}
                className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  empModalTab === 'details'
                    ? 'bg-white text-[#4A90D9] shadow-sm'
                    : 'text-[#8E8E93] hover:text-[#1A1A2E]'
                }`}
              >
                <User className="w-4 h-4" />
                <span>تفاصيل الموظف</span>
              </button>
              <button
                type="button"
                onClick={() => setEmpModalTab('permissions')}
                className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  empModalTab === 'permissions'
                    ? 'bg-white text-[#4A90D9] shadow-sm'
                    : 'text-[#8E8E93] hover:text-[#1A1A2E]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>صلاحيات الموظف</span>
              </button>
            </div>

            {/* TAB 1: تفاصيل الموظف */}
            {empModalTab === 'details' && (
              <div className="space-y-3.5 text-xs">
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">الاسم الكامل *</label>
                  <input
                    type="text"
                    value={empName}
                    onChange={(e) => setEmpName(e.target.value)}
                    placeholder="اسم الموظف الثلاثي أو الرباعي"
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
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#4A90D9] hover:text-[#3b7dc1] hover:underline cursor-pointer"
                        title="جلب رقم الهاتف من جهات الاتصال بالجوال"
                      >
                        <BookUser className="w-3.5 h-3.5" />
                        <span>جلب من جهات الاتصال</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      value={empPhone}
                      onChange={(e) => setEmpPhone(e.target.value)}
                      placeholder="05XXXXXXXX"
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
                      placeholder="مثال: EMP-1024"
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

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setEmpModalTab('permissions')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-[#4A90D9] text-xs font-bold transition-all cursor-pointer"
                  >
                    <span>الانتقال لضبط صلاحيات الموظف</span>
                    <span>←</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: صلاحيات الموظف */}
            {empModalTab === 'permissions' && (
              <div className="space-y-3.5 text-xs">
                {/* 1. System Role */}
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">صلاحية ودور النظام (RBAC)</label>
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

                {/* 2. Allow App Login */}
                <div className="p-3.5 rounded-2xl bg-white border border-gray-200/90 shadow-xs">
                  <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={allowAppLogin}
                      onChange={(e) => setAllowAppLogin(e.target.checked)}
                      className="w-4 h-4 text-[#4A90D9] rounded border-gray-300 focus:ring-[#4A90D9] cursor-pointer"
                    />
                    <span className="font-bold text-xs text-[#1A1A2E] flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-[#4A90D9]" />
                      <span>السماح للمستخدم بتسجيل الدخول للتطبيق</span>
                    </span>
                  </label>
                </div>

                {/* 3 & 4. Assets Permissions */}
                {empRole !== 'system_admin' ? (
                  <div className="p-3.5 rounded-2xl bg-blue-50/80 border border-blue-200/90 space-y-3">
                    <div className="flex items-center gap-1.5 font-bold text-xs text-[#1A1A2E]">
                      <ShieldCheck className="w-4 h-4 text-blue-700" />
                      <span>صلاحيات إدارة الأصول والمعدات</span>
                    </div>

                    <div className="space-y-2">
                      {/* Checkbox: Create Assets */}
                      <label className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-blue-100 hover:border-blue-300 transition-colors cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={canCreateAssets}
                          onChange={(e) => setCanCreateAssets(e.target.checked)}
                          className="w-4 h-4 text-[#4A90D9] rounded border-gray-300 focus:ring-[#4A90D9] cursor-pointer"
                        />
                        <span className="font-bold text-xs text-[#1A1A2E]">
                          صلاحية إضافة أصول
                        </span>
                      </label>

                      {/* Checkbox: Edit Existing Assets */}
                      <label className="flex items-center gap-2.5 p-3 rounded-xl bg-white border border-blue-100 hover:border-blue-300 transition-colors cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={canEditExistingAssets}
                          onChange={(e) => setCanEditExistingAssets(e.target.checked)}
                          className="w-4 h-4 text-[#4A90D9] rounded border-gray-300 focus:ring-[#4A90D9] cursor-pointer"
                        />
                        <span className="font-bold text-xs text-[#1A1A2E]">
                          صلاحية تعديل أصول
                        </span>
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 rounded-2xl bg-purple-50/80 border border-purple-200 text-xs font-bold text-purple-900 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-purple-700 shrink-0" />
                    <span>
                      صلاحية مدير النظام (Admin) تمتلك كافة الصلاحيات على الأصول تلقائياً (إضافة، تعديل، وحذف).
                    </span>
                  </div>
                )}

                {/* 5. Reset PIN / OTP (when editing) */}
                {editingEmployee && (
                  <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={generateNewPin}
                        onChange={(e) => setGenerateNewPin(e.target.checked)}
                        className="w-4 h-4 text-[#4A90D9] cursor-pointer"
                      />
                      <span className="font-bold text-amber-900">إعادة تعيين وتوليد رمز دخول جديد (PIN) لهذا الموظف</span>
                    </label>
                  </div>
                )}

                <div className="pt-2 flex justify-start">
                  <button
                    type="button"
                    onClick={() => setEmpModalTab('details')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition-all cursor-pointer"
                  >
                    <span>→</span>
                    <span>العودة لتفاصيل الموظف</span>
                  </button>
                </div>
              </div>
            )}

            {/* FOOTER ACTIONS */}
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

      {/* EMPLOYEE DETAILS MODAL (شاشة تفاصيل الموظف - عرض الرمز بآخر سطر) */}
      {viewingEmployee && (() => {
        const viewUser = viewingEmployee.user;
        const isFirstLogin = viewUser ? (viewUser.is_first_login !== false && !viewUser.otp_used) : true;
        const otp = viewUser?.otp_code || viewUser?.setup_code_hash || '----';
        const isLoginAllowed = viewingEmployee.allow_app_login ?? viewUser?.allow_app_login ?? true;
        const assignedAssets = assets.filter((a) => a.assigned_employee_id === viewingEmployee.id);

        return (
          <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
            <div className="glass-card-t1 rounded-3xl max-w-lg w-full p-6 sm:p-7 space-y-4 border border-white shadow-2xl max-h-[90vh] overflow-y-auto">
              {/* Header */}
              <div className="flex items-center justify-between border-b pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-blue-50 text-[#4A90D9] flex items-center justify-center font-bold">
                    <User className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#1A1A2E]">تفاصيل الموظف</h3>
                    <p className="text-[11px] text-[#4A4A5A]">بيانات الملف الشخصي والصلاحيات والعهد</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingEmployee(null)}
                  className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Basic Profile Card */}
              <div className="p-4 rounded-2xl bg-white border border-gray-200/80 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#4A90D9] to-blue-600 text-white flex items-center justify-center font-bold text-base shadow-sm">
                      {viewingEmployee.full_name.charAt(0)}
                    </div>
                    <div>
                      <h4 className="font-extrabold text-sm text-[#1A1A2E]">{viewingEmployee.full_name}</h4>
                      <span className="font-mono text-xs text-[#4A90D9] bg-blue-50 px-2 py-0.5 rounded font-bold">
                        {viewingEmployee.employee_code}
                      </span>
                    </div>
                  </div>
                  {getRoleBadge(viewUser?.role)}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-gray-100 text-xs">
                  <div className="flex items-center gap-2 text-[#4A4A5A]">
                    <Phone className="w-3.5 h-3.5 text-[#4A90D9]" />
                    <span className="font-bold text-[#1A1A2E]">رقم الجوال:</span>
                    <span className="font-mono text-xs">{viewingEmployee.phone_number || 'غير متوفر'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#4A4A5A]">
                    <Briefcase className="w-3.5 h-3.5 text-[#4A90D9]" />
                    <span className="font-bold text-[#1A1A2E]">المسمى:</span>
                    <span>{viewingEmployee.position?.name || 'غير محدد'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#4A4A5A]">
                    <Building2 className="w-3.5 h-3.5 text-[#4A90D9]" />
                    <span className="font-bold text-[#1A1A2E]">الوحدة التنظيمية:</span>
                    <span>{viewingEmployee.unit?.name || 'بدون وحدة'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#4A4A5A]">
                    <Lock className="w-3.5 h-3.5 text-[#4A90D9]" />
                    <span className="font-bold text-[#1A1A2E]">حالة الحساب:</span>
                    <span className={isFirstLogin ? 'text-amber-700 font-bold' : 'text-emerald-700 font-bold'}>
                      {isFirstLogin ? 'بانتظار تسجيل الدخول الأول' : 'تم تفعيل الحساب'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Permissions Summary Card */}
              <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/80 space-y-2.5 text-xs">
                <div className="flex items-center gap-2 font-bold text-[#1A1A2E]">
                  <ShieldCheck className="w-4 h-4 text-[#4A90D9]" />
                  <span>الصلاحيات وأذونات النظام:</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="p-2.5 rounded-xl bg-white border border-gray-200 flex items-center justify-between">
                    <span className="font-bold text-[#1A1A2E]">تسجيل الدخول للتطبيق:</span>
                    {isLoginAllowed ? (
                      <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-[11px]">مسموح ✓</span>
                    ) : (
                      <span className="font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded text-[11px]">معطل ✕</span>
                    )}
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-gray-200 flex items-center justify-between">
                    <span className="font-bold text-[#1A1A2E]">صلاحية إضافة أصول:</span>
                    {viewUser?.can_create_assets || viewUser?.role === 'system_admin' ? (
                      <span className="font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded text-[11px]">ممنوحة ✓</span>
                    ) : (
                      <span className="font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded text-[11px]">غير ممنوحة</span>
                    )}
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-gray-200 flex items-center justify-between">
                    <span className="font-bold text-[#1A1A2E]">صلاحية تعديل أصول:</span>
                    {viewUser?.can_edit_existing_assets || viewUser?.role === 'system_admin' ? (
                      <span className="font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded text-[11px]">ممنوحة ✓</span>
                    ) : (
                      <span className="font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded text-[11px]">غير ممنوحة</span>
                    )}
                  </div>
                  <div className="p-2.5 rounded-xl bg-white border border-gray-200 flex items-center justify-between">
                    <span className="font-bold text-[#1A1A2E]">الأصول في العهدة:</span>
                    <span className="font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded text-[11px]">
                      {assignedAssets.length} أصل
                    </span>
                  </div>
                </div>
              </div>

              {/* Custody Assets details if any */}
              {assignedAssets.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-white border border-gray-200/80 space-y-2 text-xs">
                  <span className="font-bold text-[#1A1A2E] block">الأصول المسجلة بعهدة هذا الموظف:</span>
                  <div className="space-y-1.5 max-h-28 overflow-y-auto pr-1">
                    {assignedAssets.map((asset) => (
                      <div key={asset.id} className="p-2 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-between text-xs">
                        <span className="font-bold text-[#1A1A2E]">{asset.display_name}</span>
                        <span className="font-mono text-[10px] text-gray-500">{asset.asset_tag}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* LAST LINE (باخر سطر): OTP DISPLAY FOR SYSTEM ADMIN */}
              {currentUser?.role === 'system_admin' && (
                <div className="pt-3 border-t border-gray-200">
                  <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/90 flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-xs text-[#1A1A2E] flex items-center gap-1.5">
                        <KeyRound className="w-3.5 h-3.5 text-amber-700" />
                        <span>رمز التحقق (OTP) للموظف:</span>
                      </span>
                      {isFirstLogin ? (
                        <span className="text-[10px] font-bold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-full border border-amber-200">
                          صالح للدخول الأول
                        </span>
                      ) : null}
                    </div>

                    {!viewUser ? (
                      <span className="text-xs text-gray-400">لا يوجد حساب مرتبط</span>
                    ) : isFirstLogin ? (
                      /* User hasn't logged in yet: display **** with eye button to toggle */
                      <div className="flex items-center justify-between bg-white border border-amber-200 px-3 py-2 rounded-xl shadow-xs">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-black text-amber-900 tracking-widest">
                            {isDetailsOtpRevealed ? otp : '****'}
                          </span>
                          <button
                            type="button"
                            onClick={() => setIsDetailsOtpRevealed(!isDetailsOtpRevealed)}
                            className="text-amber-700 hover:text-amber-950 p-1 rounded-lg hover:bg-amber-100/60 transition-colors cursor-pointer"
                            title={isDetailsOtpRevealed ? 'إخفاء الرمز' : 'إظهار الرمز'}
                          >
                            {isDetailsOtpRevealed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                        <span className="text-[11px] text-amber-700 font-semibold">
                          رمز OTP لمرة واحدة
                        </span>
                      </div>
                    ) : (
                      /* User has already logged in: display in red with notice underneath */
                      <div className="p-2.5 rounded-xl bg-white border border-red-200">
                        <span className="font-mono text-xs font-black text-red-600">
                          {otp}
                        </span>
                        <p className="text-[11px] text-red-600 font-bold leading-tight mt-1">
                          (تم تسجيل الدخول عبر هذا الرمز ولم يعد صالحا للاستخدام لمرة اخرى)
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Actions Footer */}
              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const emp = viewingEmployee;
                    setViewingEmployee(null);
                    openEditEmployee(emp);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3b7dc1] flex items-center justify-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  <span>تعديل بيانات وصلاحيات الموظف</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingEmployee(null)}
                  className="px-4 py-2.5 rounded-xl bg-gray-100 text-gray-700 text-xs font-bold hover:bg-gray-200 cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        );
      })()}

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
