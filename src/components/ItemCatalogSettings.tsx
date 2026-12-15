/**
 * Item Catalog & Master Parts Management (إدارة وتهيئة القطع والأصناف الأساسية)
 * System Admin screen within Templates & Settings for unified part names across inventory, invoices, and official requests.
 */

import React, { useState } from 'react';
import {
  Package,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  X,
  Edit2,
  Trash2,
  Layers,
  ShieldCheck,
  Check,
} from 'lucide-react';
import { db } from '../data/localDb';
import { ItemCatalog, MasterItemType } from '../types';
import { useConfirm } from '../context/ConfirmContext';

export const ItemCatalogSettings: React.FC = () => {
  const { confirmDialog } = useConfirm();
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<ItemCatalog | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [itemType, setItemType] = useState<MasterItemType>('قطع غيار');
  const [notes, setNotes] = useState('');
  const [isActive, setIsActive] = useState(true);

  const itemCatalogs = db.getItemCatalogs();

  const filteredItems = itemCatalogs.filter((item) => {
    if (typeFilter !== 'all' && item.item_type !== typeFilter) return false;
    if (searchQuery.trim() && !item.name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    return true;
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const saveItem = () => {
      try {
        db.saveItemCatalog({
          id: editingItem ? editingItem.id : undefined,
          name: name.trim(),
          item_type: itemType,
          notes: notes.trim() || null,
          is_active: isActive,
        });

        setShowModal(false);
        setEditingItem(null);
        setName('');
        setNotes('');
        setItemType('قطع غيار');
        setIsActive(true);
      } catch (err: any) {
        alert(err.message || 'خطأ أثناء حفظ القطعة الأساسية');
      }
    };

    if (editingItem) {
      confirmDialog({
        title: 'تأكيد تعديل بيانات القطعة',
        message: `هل أنت متأكد من حفظ التعديلات على "${name.trim()}"؟`,
        confirmText: 'نعم، حفظ التعديلات',
        variant: 'warning',
        onConfirm: saveItem,
      });
      return;
    }

    saveItem();
  };

  const openEdit = (item: ItemCatalog) => {
    setEditingItem(item);
    setName(item.name);
    setItemType(item.item_type);
    setNotes(item.notes || '');
    setIsActive(item.is_active);
    setShowModal(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="glass-card-t2 rounded-3xl p-6 sm:p-7 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border border-white/80 shadow-sm">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-100 text-cyan-800 border border-cyan-200 text-xs font-bold mb-2">
            <Package className="w-3.5 h-3.5 text-cyan-700" />
            <span>إدارة وتهيئة القطع والأصناف الأساسية (Master Item Catalog)</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A2E] tracking-tight">
            توحيد أسماء وتصنيفات القطع والبرمجيات والأجهزة
          </h2>
          <p className="text-xs sm:text-sm text-[#4A4A5A] mt-1">
            البيانات الأساسية المعرّفة هنا يتم القراءة منها تلقائياً في المخزون، فواتير التوريد، والطلبات الرسمية لضمان توحيد الأسماء.
          </p>
        </div>

        <button
          onClick={() => {
            setEditingItem(null);
            setName('');
            setNotes('');
            setItemType('قطع غيار');
            setIsActive(true);
            setShowModal(true);
          }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-cyan-500/20 transition-all active:scale-95 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة قطعة/صنف جديد</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="glass-card-t1 rounded-2xl p-4 border border-white/80 flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-md">
          <Search className="w-4 h-4 text-[#8E8E93] absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="البحث باسم القطعة أو الصنف..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pr-9 pl-4 py-2 rounded-xl bg-white/70 border border-white/60 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-[#8E8E93]">النوع:</span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 font-bold text-[#1A1A2E] cursor-pointer"
            >
              <option value="all">كافة الأنواع</option>
              <option value="قطع غيار">قطع غيار</option>
              <option value="برمجيات">برمجيات</option>
              <option value="أجهزة">أجهزة</option>
            </select>
          </div>
        </div>
      </div>

      {/* Catalog Table */}
      <div className="glass-card-t1 rounded-3xl border border-white/80 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-white/80 border-b border-gray-100 text-[11px] font-extrabold text-[#8E8E93] uppercase tracking-wider">
                <th className="py-3 px-4">اسم القطعة / الصنف</th>
                <th className="py-3 px-4">النوع</th>
                <th className="py-3 px-4">ملاحظات</th>
                <th className="py-3 px-4">حالة التفعيل</th>
                <th className="py-3 px-4 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100/80 text-xs">
              {filteredItems.map((item) => {
                return (
                  <tr key={item.id} className="hover:bg-cyan-50/40 transition-colors">
                    <td className="py-3 px-4">
                      <span className="font-bold text-[#1A1A2E] text-xs sm:text-sm block">{item.name}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                        item.item_type === 'قطع غيار'
                          ? 'bg-blue-100 text-blue-800'
                          : item.item_type === 'برمجيات'
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {item.item_type}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[#4A4A5A]">{item.notes || '—'}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                        item.is_active
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                          : 'bg-rose-100 text-rose-800 border border-rose-200'
                      }`}>
                        {item.is_active ? <Check className="w-3 h-3 text-emerald-600" /> : <X className="w-3 h-3 text-rose-600" />}
                        <span>{item.is_active ? 'مفعل' : 'معطل'}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => openEdit(item)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-cyan-600 text-[#1A1A2E] hover:text-white border border-gray-200 hover:border-cyan-600 font-bold text-xs shadow-sm transition-all cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5 text-cyan-600 group-hover:text-white" />
                          <span>تعديل</span>
                        </button>
                        <button
                          onClick={() => {
                            confirmDialog({
                              title: 'تأكيد حذف القطعة',
                              message: `هل أنت متأكد من حذف القطعة "${item.name}"؟`,
                              onConfirm: () => {
                                db.deleteItemCatalog(item.id);
                              },
                            });
                          }}
                          className="p-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-500 border border-gray-200 hover:border-rose-200 shadow-sm transition-all cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredItems.length === 0 && (
          <div className="p-12 text-center space-y-3">
            <Package className="w-12 h-12 text-[#8E8E93] mx-auto opacity-50" />
            <h3 className="text-base font-bold text-[#1A1A2E]">لا توجد قطع أساسية مطابقة</h3>
            <p className="text-xs text-[#4A4A5A]">قم بإضافة قطعة أو صنف جديد باستخدام الزر أعلاه.</p>
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleSave}
            className="glass-card-t1 rounded-3xl max-w-md w-full p-6 sm:p-7 space-y-4 border border-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-[#1A1A2E] flex items-center gap-2">
                <Package className="w-5 h-5 text-cyan-600" />
                <span>{editingItem ? 'تعديل بيانات القطعة الأساسية' : 'إضافة قطعة/صنف جديد'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-[#1A1A2E] block mb-1">الاسم *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="اسم القطعة أو الصنف..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-semibold"
                />
              </div>

              <div>
                <label className="font-bold text-[#1A1A2E] block mb-1">النوع *</label>
                <select
                  value={itemType}
                  onChange={(e) => setItemType(e.target.value as MasterItemType)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-bold cursor-pointer"
                >
                  <option value="قطع غيار">قطع غيار</option>
                  <option value="برمجيات">برمجيات</option>
                  <option value="أجهزة">أجهزة</option>
                </select>
              </div>

              <div>
                <label className="font-bold text-[#1A1A2E] block mb-1">ملاحظات</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="ملاحظات تفصيلية أو مواصفات..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-cyan-50/80 border border-cyan-200 flex items-center justify-between">
                <span className="font-bold text-[#1A1A2E]">التفعيل (حالة الصنف)</span>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-600"></div>
                </label>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
              <button
                type="submit"
                className="flex-1 py-3 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs shadow-md shadow-cyan-500/20 cursor-pointer"
              >
                {editingItem ? 'حفظ التعديلات' : 'حفظ وإضافة'}
              </button>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs cursor-pointer"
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
