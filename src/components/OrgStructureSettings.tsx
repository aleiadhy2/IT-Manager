import React, { useState } from 'react';
import {
  Building2,
  Plus,
  Edit2,
  Trash2,
  X,
  Layers,
  Building,
  Users,
} from 'lucide-react';
import { db } from '../data/localDb';
import { OrganizationalUnit, UnitType } from '../types';
import { useConfirm } from '../context/ConfirmContext';
import { useToast } from '../context/ToastContext';

export const OrgStructureSettings: React.FC = () => {
  const { confirmDialog } = useConfirm();
  const { showToast } = useToast();
  const currentUser = db.getCurrentUser();
  const orgUnits = db.getOrgUnits();
  const employees = db.getEmployees();

  // Modals & form state
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingUnit, setEditingUnit] = useState<OrganizationalUnit | null>(null);

  const [unitName, setUnitName] = useState('');
  const [unitType, setUnitType] = useState<UnitType>('department');
  const [unitParentId, setUnitParentId] = useState('');
  const [unitNotes, setUnitNotes] = useState('');

  const UNIT_TYPE_OPTIONS: { id: UnitType; label: string }[] = [
    { id: 'general_admin', label: 'إدارة عامة' },
    { id: 'department', label: 'إدارة فرعية' },
    { id: 'division', label: 'شعبة فنية' },
    { id: 'circle', label: 'دائرة قضائية' },
  ];

  const getUnitTypeLabel = (t: UnitType) => {
    switch (t) {
      case 'general_admin':
        return 'إدارة عامة';
      case 'department':
        return 'إدارة فرعية';
      case 'division':
        return 'شعبة فنية';
      case 'circle':
        return 'دائرة قضائية';
    }
  };

  const handleCreateUnit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unitName.trim()) return;

    try {
      db.saveOrgUnit({
        name: unitName.trim(),
        unit_type: unitType,
        parent_unit_id: unitParentId || null,
        notes: unitNotes.trim() || null,
      });
      setShowAddModal(false);
      setUnitName('');
      setUnitNotes('');
      setUnitParentId('');
      setUnitType('department');
      showToast('success', 'تمت إضافة الوحدة التنظيمية بنجاح.');
    } catch (err: any) {
      showToast('error', err?.message || 'حدث خطأ أثناء إضافة الوحدة التنظيمية');
    }
  };

  const openEditUnit = (u: OrganizationalUnit) => {
    setEditingUnit(u);
    setUnitName(u.name);
    setUnitType(u.unit_type);
    setUnitParentId(u.parent_unit_id || '');
    setUnitNotes(u.notes || '');
  };

  const handleUpdateUnit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUnit || !unitName.trim()) return;

    confirmDialog({
      title: 'تأكيد تعديل الوحدة التنظيمية',
      message: `هل أنت متأكد من حفظ التعديلات على الوحدة التنظيمية "${unitName.trim()}"؟`,
      confirmText: 'نعم، حفظ التعديلات',
      variant: 'warning',
      onConfirm: () => {
        try {
          db.saveOrgUnit({
            id: editingUnit.id,
            name: unitName.trim(),
            unit_type: unitType,
            parent_unit_id: unitParentId || null,
            notes: unitNotes.trim() || null,
          });
          setEditingUnit(null);
          showToast('success', 'تم تحديث بيانات الوحدة التنظيمية بنجاح.');
        } catch (err: any) {
          showToast('error', err?.message || 'خطأ أثناء تعديل الوحدة التنظيمية');
        }
      },
    });
  };

  const handleDeleteUnit = (id: string) => {
    const targetUnit = orgUnits.find((u) => u.id === id);
    const childUnitsCount = orgUnits.filter((u) => u.parent_unit_id === id).length;
    const linkedEmployeesCount = employees.filter((e) => e.organizational_unit_id === id).length;

    if (childUnitsCount > 0) {
      showToast(
        'error',
        `لا يمكن حذف الوحدة "${targetUnit?.name || ''}" لأنها تحتوي على ${childUnitsCount} وحدة فرعية تابعة لها؛ يرجى نقلها أو حذفها أولاً.`,
        { title: 'تعذر حذف الوحدة التنظيمية' }
      );
      return;
    }

    if (linkedEmployeesCount > 0) {
      showToast(
        'error',
        `لا يمكن حذف الوحدة "${targetUnit?.name || ''}" لأنها مرتبطة بـ ${linkedEmployeesCount} موظف حالي؛ يرجى نقل الموظفين إلى وحدة أخرى أولاً.`,
        { title: 'تعذر حذف الوحدة التنظيمية' }
      );
      return;
    }

    confirmDialog({
      title: 'تأكيد حذف الوحدة التنظيمية',
      message: `هل أنت متأكد من حذف الوحدة "${targetUnit?.name || ''}"؟ سيتم إزالتها من سجل الهيكل.`,
      isDanger: true,
      onConfirm: () => {
        try {
          db.deleteOrgUnit(id);
          showToast('success', 'تم حذف الوحدة التنظيمية بنجاح.');
        } catch (err: any) {
          showToast('error', err?.message || 'تعذر حذف الوحدة التنظيمية.', {
            title: 'تعذر حذف الوحدة التنظيمية',
          });
        }
      },
    });
  };

  return (
    <div className="space-y-5">

      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-2xl bg-white/70 border border-white/80">
        <div>
          <h3 className="text-base font-bold text-[#1A1A2E] flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#4A90D9]" />
            <span>الهيكل التنظيمي</span>
          </h3>
          <p className="text-xs text-[#4A4A5A] mt-0.5">
            تحديد الهرم المؤسسي والإدارات العامة والفرعية والدوائر التابعة لصلاحية مدير النظام
          </p>
        </div>

        <button
          onClick={() => {
            setUnitName('');
            setUnitNotes('');
            setUnitParentId('');
            setUnitType('department');
            setShowAddModal(true);
          }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#4A90D9] hover:bg-[#3b7dc1] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#4A90D9]/20 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة وحدة تنظيمية</span>
        </button>
      </div>

      {/* Org Units List */}
      <div className="glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-4">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <span className="text-xs font-bold text-[#1A1A2E]">الوحدات التنظيمية المسجلة</span>
          <span className="text-xs text-[#8E8E93] bg-white px-2.5 py-1 rounded-full border border-gray-200">
            إجمالي الوحدات: {orgUnits.length}
          </span>
        </div>

        <div className="space-y-3">
          {orgUnits.map((unit) => {
            const parent = orgUnits.find((p) => p.id === unit.parent_unit_id);
            const empCount = employees.filter((e) => e.organizational_unit_id === unit.id).length;
            return (
              <div
                key={unit.id}
                className="p-4 rounded-2xl bg-white/80 border border-white/90 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm hover:border-blue-200 transition-all"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Building2 className="w-4 h-4 text-[#4A90D9]" />
                    <span className="font-bold text-sm text-[#1A1A2E]">{unit.name}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                      {getUnitTypeLabel(unit.unit_type)}
                    </span>
                    <span className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Users className="w-3 h-3 text-slate-400" />
                      <span>{empCount} موظف</span>
                    </span>
                    {parent && (
                      <span className="text-[11px] text-[#8E8E93] flex items-center gap-1">
                        <span>(تتبع:</span>
                        <span className="font-semibold text-gray-700">{parent.name}</span>
                        <span>)</span>
                      </span>
                    )}
                  </div>
                  {unit.notes && <p className="text-xs text-[#4A4A5A] pr-6">{unit.notes}</p>}
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <button
                    onClick={() => openEditUnit(unit)}
                    className="px-3 py-1.5 rounded-xl glass-button-t4 text-xs font-bold text-[#4A90D9] hover:bg-blue-50 flex items-center gap-1"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>تعديل</span>
                  </button>
                  {currentUser?.role === 'system_admin' && (
                    <button
                      onClick={() => handleDeleteUnit(unit.id)}
                      className="px-3 py-1.5 rounded-xl glass-button-t4 text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {orgUnits.length === 0 && (
            <div className="p-12 text-center text-gray-500 text-xs space-y-2">
              <Building2 className="w-10 h-10 mx-auto text-gray-400 opacity-50" />
              <p>لا توجد وحدات تنظيمية مسجلة حالياً في الهيكل التنظيمي.</p>
              <button
                onClick={() => setShowAddModal(true)}
                className="px-4 py-2 rounded-xl bg-[#4A90D9] text-white font-bold text-xs"
              >
                إضافة أول وحدة تنظيمية
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ADD UNIT MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateUnit}
            className="glass-card-t1 rounded-3xl max-w-md w-full p-6 space-y-4 border border-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-base font-bold text-[#1A1A2E]">إضافة وحدة تنظيمية جديدة</h3>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-gray-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">اسم الوحدة *</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: الإدارة العامة لتقنية المعلومات"
                  value={unitName}
                  onChange={(e) => setUnitName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1.5">نوع الوحدة</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-gray-100/80 rounded-2xl border border-gray-200/80">
                  {UNIT_TYPE_OPTIONS.map((opt) => {
                    const isSelected = unitType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setUnitType(opt.id)}
                        className={`py-2 px-2 rounded-xl text-xs font-bold transition-all text-center ${
                          isSelected
                            ? 'bg-[#4A90D9] text-white shadow-sm shadow-[#4A90D9]/30'
                            : 'text-gray-600 hover:text-gray-900 hover:bg-white/60'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">الوحدة الأم (التبعية)</label>
                <select
                  value={unitParentId}
                  onChange={(e) => setUnitParentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                >
                  <option value="">-- رأس الهيكل (لا تتبع إدارة أخرى) --</option>
                  {orgUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">ملاحظات / وصف</label>
                <textarea
                  rows={2}
                  value={unitNotes}
                  onChange={(e) => setUnitNotes(e.target.value)}
                  placeholder="ملاحظات حول اختصاصات الوحدة..."
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-gray-100">
              <button type="submit" className="flex-1 py-2 rounded-xl bg-[#4A90D9] text-white text-xs font-bold">
                حفظ الوحدة
              </button>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-xl glass-button-t4 text-xs font-semibold"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* EDIT UNIT MODAL */}
      {editingUnit && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleUpdateUnit}
            className="glass-card-t1 rounded-3xl max-w-md w-full p-6 space-y-4 border border-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-base font-bold text-[#1A1A2E]">تعديل الوحدة التنظيمية</h3>
              <button type="button" onClick={() => setEditingUnit(null)} className="text-gray-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">اسم الوحدة *</label>
                <input
                  type="text"
                  required
                  value={unitName}
                  onChange={(e) => setUnitName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1.5">نوع الوحدة</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 bg-gray-100/80 rounded-2xl border border-gray-200/80">
                  {UNIT_TYPE_OPTIONS.map((opt) => {
                    const isSelected = unitType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setUnitType(opt.id)}
                        className={`py-2 px-2 rounded-xl text-xs font-bold transition-all text-center ${
                          isSelected
                            ? 'bg-[#4A90D9] text-white shadow-sm shadow-[#4A90D9]/30'
                            : 'text-gray-600 hover:text-gray-900 hover:bg-white/60'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">الوحدة الأم</label>
                <select
                  value={unitParentId}
                  onChange={(e) => setUnitParentId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                >
                  <option value="">-- رأس الهيكل (بدون) --</option>
                  {orgUnits
                    .filter((u) => u.id !== editingUnit.id)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">ملاحظات / وصف</label>
                <textarea
                  rows={2}
                  value={unitNotes}
                  onChange={(e) => setUnitNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
              <button type="submit" className="flex-1 py-2 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3b7dc1]">
                حفظ التعديلات
              </button>
              {currentUser?.role === 'system_admin' && (
                <button
                  type="button"
                  onClick={() => {
                    handleDeleteUnit(editingUnit.id);
                    setEditingUnit(null);
                  }}
                  className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف الوحدة</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditingUnit(null)}
                className="px-4 py-2 rounded-xl glass-button-t4 text-xs font-semibold"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
