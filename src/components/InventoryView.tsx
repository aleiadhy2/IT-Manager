import React, { useState } from 'react';
import {
  Package,
  Plus,
  Search,
  Filter,
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Shield,
  Key,
  Layers,
  Calendar,
  Lock,
  Unlock,
  Eye,
  CheckCircle2,
  X,
  FileText,
  Trash2,
} from 'lucide-react';
import { db } from '../data/localDb';
import { InventoryItem, TrackingMode, TransactionType } from '../types';

export const InventoryView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'items' | 'licenses' | 'ledger'>('items');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);

  // Modals
  const [showAddItemModal, setShowAddItemModal] = useState(false);
  const [showTxModal, setShowTxModal] = useState(false);
  const [revealedLicenseKey, setRevealedLicenseKey] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);

  // Transaction form state
  const [txItemId, setTxItemId] = useState('');
  const [txType, setTxType] = useState<TransactionType>('receipt');
  const [txQty, setTxQty] = useState(1);
  const [txNotes, setTxNotes] = useState('');

  // New/Edit Item form state
  const [newItemName, setNewItemName] = useState('');
  const [newItemSku, setNewItemSku] = useState('');
  const [newItemCategory, setNewItemCategory] = useState('');
  const [newItemMode, setNewItemMode] = useState<TrackingMode>('quantity');
  const [newItemMinStock, setNewItemMinStock] = useState(5);
  const [newItemInitialQty, setNewItemInitialQty] = useState(10);
  const [newItemManufacturer, setNewItemManufacturer] = useState('');
  const [licenseSeats, setLicenseSeats] = useState(25);

  const openEditItem = (item: InventoryItem) => {
    setEditingItem(item);
    setNewItemName(item.name_ar);
    setNewItemSku(item.sku);
    setNewItemCategory(item.category_id);
    setNewItemMode(item.tracking_mode);
    setNewItemMinStock(item.minimum_stock);
    setNewItemManufacturer(item.manufacturer || '');
    setShowAddItemModal(true);
  };

  const currentUser = db.getCurrentUser();
  const items = db.getInventoryItems();
  const categories = db.getInventoryCategories();
  const locations = db.getStockLocations();
  const transactions = db.getTransactions();

  const filteredItems = items.filter((item) => {
    if (selectedCategoryId !== 'all' && item.category_id !== selectedCategoryId) return false;
    if (showLowStockOnly && (item.balance?.onHand || 0) > item.minimum_stock) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = item.name_ar.toLowerCase().includes(q);
      const matchSku = item.sku.toLowerCase().includes(q);
      if (!matchName && !matchSku) return false;
    }
    return true;
  });

  const handleCreateItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim()) return;

    try {
      db.saveInventoryItem(
        {
          id: editingItem ? editingItem.id : undefined,
          name_ar: newItemName.trim(),
          sku: newItemSku.trim() || `SKU-${Date.now().toString().slice(-6)}`,
          category_id: newItemCategory || categories[0]?.id || 'cat-001',
          tracking_mode: newItemMode,
          minimum_stock: newItemMinStock,
          manufacturer: newItemManufacturer.trim() || null,
        },
        editingItem ? 0 : newItemInitialQty,
        newItemMode === 'license' ? { total_seats: licenseSeats } : undefined
      );
      setShowAddItemModal(false);
      setEditingItem(null);
      setNewItemName('');
      setNewItemSku('');
      setNewItemManufacturer('');
    } catch (err: any) {
      alert(err.message || 'خطأ أثناء إضافة الصنف للمخزون');
    }
  };

  const handleDeleteItem = () => {
    if (!editingItem) return;
    if (currentUser?.role !== 'system_admin') {
      alert('عذراً، صلاحية حذف أصناف المخزون مقتصرة على مدير النظام فقط');
      return;
    }
    if (confirm(`هل أنت متأكد من رغبتك في حذف الصنف "${editingItem.name_ar}" نهائياً من المخزون؟`)) {
      try {
        db.deleteInventoryItem(editingItem.id);
        setShowAddItemModal(false);
        setEditingItem(null);
      } catch (err: any) {
        alert(err.message || 'حدث خطأ أثناء حذف الصنف');
      }
    }
  };

  const handleRecordTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    if (!txItemId) return;

    try {
      db.recordTransaction({
        item_id: txItemId,
        location_id: locations[0]?.id || 'loc-001',
        transaction_type: txType,
        quantity: txQty,
        notes: txNotes.trim() || null,
        created_by: currentUser?.id || 'admin',
      });
      setShowTxModal(false);
      setTxItemId('');
      setTxNotes('');
      setTxQty(1);
    } catch (err: any) {
      alert(err.message || 'حدث خطأ في قيد الحركة المخزنية');
    }
  };

  const handleRevealKey = (licId: string) => {
    if (currentUser?.role !== 'system_admin') {
      alert('كشف المفاتيح البرمجية مقصور على مدير النظام فقط (Security Rule)');
      return;
    }
    // Simulation with audit logging
    setRevealedLicenseKey(licId);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A2E] tracking-tight">
            المخزون الموحد وتراخيص البرمجيات
          </h2>
          <p className="text-xs sm:text-sm text-[#4A4A5A]">
            إدارة النزاهة المالية والحركات، حجز وصرف القطع، ومتابعة تراخيص ومفاتيح الأنظمة
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowTxModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl glass-button-t4 text-xs font-bold text-[#1A1A2E]"
          >
            <ArrowDownLeft className="w-4 h-4 text-[#4A90D9]" />
            <span>قيد حركة مخزنية (توريد/صرف)</span>
          </button>
          <button
            onClick={() => setShowAddItemModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#4A90D9] hover:bg-[#3b7dc1] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#4A90D9]/20 transition-all active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة صنف جديد</span>
          </button>
        </div>
      </div>

      {/* Main Tabs */}
      <div className="flex border-b border-white/60 gap-4">
        <button
          onClick={() => setActiveTab('items')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-all ${
            activeTab === 'items'
              ? 'border-[#4A90D9] text-[#4A90D9]'
              : 'border-transparent text-[#4A4A5A] hover:text-[#1A1A2E]'
          }`}
        >
          أصناف وقطع الغيار ({items.length})
        </button>
        <button
          onClick={() => setActiveTab('licenses')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-all ${
            activeTab === 'licenses'
              ? 'border-[#4A90D9] text-[#4A90D9]'
              : 'border-transparent text-[#4A4A5A] hover:text-[#1A1A2E]'
          }`}
        >
          تراخيص البرمجيات والأنظمة ({items.filter((i) => i.tracking_mode === 'license').length})
        </button>
        <button
          onClick={() => setActiveTab('ledger')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-all ${
            activeTab === 'ledger'
              ? 'border-[#4A90D9] text-[#4A90D9]'
              : 'border-transparent text-[#4A4A5A] hover:text-[#1A1A2E]'
          }`}
        >
          سجل الحركات المعتمدة (Transactions Ledger)
        </button>
      </div>

      {/* TAB 1: ITEMS */}
      {activeTab === 'items' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="glass-card-t1 rounded-2xl p-4 border border-white/80 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#8E8E93] absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="البحث باسم الصنف أو رمز SKU..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pr-9 pl-4 py-2 rounded-xl bg-white/70 border border-white/60 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#4A90D9]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Category selector */}
              <select
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-semibold"
              >
                <option value="all">كافة التصنيفات</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_ar}
                  </option>
                ))}
              </select>

              {/* Low stock toggle */}
              <button
                onClick={() => setShowLowStockOnly(!showLowStockOnly)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all border ${
                  showLowStockOnly
                    ? 'bg-rose-50 text-rose-800 border-rose-300'
                    : 'bg-white/70 text-[#4A4A5A] border-gray-200'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
                <span>القطع الحرجة فقط</span>
              </button>
            </div>
          </div>

          {/* Items Table */}
          <div className="glass-card-t1 rounded-3xl overflow-hidden border border-white/80">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="bg-white/80 border-b border-gray-200/60 text-[#8E8E93] font-bold">
                    <th className="p-4">الصنف ورمز SKU</th>
                    <th className="p-4">التصنيف والنوع</th>
                    <th className="p-4">الرصيد الفعلي (On-Hand)</th>
                    <th className="p-4">المحجوز لتذاكر (Reserved)</th>
                    <th className="p-4">المتاح الفعلي للصرف</th>
                    <th className="p-4">الحد الأدنى</th>
                    <th className="p-4 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100/60 font-medium">
                  {filteredItems.map((item) => {
                    const onHand = item.balance?.onHand || 0;
                    const reserved = item.balance?.reserved || 0;
                    const available = onHand - reserved;
                    const isLow = onHand <= item.minimum_stock;

                    return (
                      <tr key={item.id} className="hover:bg-white/70 transition-colors">
                        <td className="p-4">
                          <div className="font-bold text-[#1A1A2E] text-xs sm:text-sm">{item.name_ar}</div>
                          <div className="font-mono text-[11px] text-[#4A90D9]">{item.sku}</div>
                        </td>
                        <td className="p-4">
                          <span className="text-[#4A4A5A] block">{item.category?.name_ar}</span>
                          <span className="text-[10px] text-[#8E8E93] bg-gray-100 px-2 py-0.5 rounded-full inline-block mt-0.5">
                            {item.tracking_mode === 'quantity' ? 'كمي' : item.tracking_mode === 'serialized' ? 'تسلسلي' : 'ترخيص'}
                          </span>
                        </td>
                        <td className="p-4 font-mono font-bold text-sm text-[#1A1A2E] tabular-nums">
                          {onHand} {item.unit_of_measure}
                        </td>
                        <td className="p-4 font-mono font-bold text-sm text-amber-700 tabular-nums">
                          {reserved} {item.unit_of_measure}
                        </td>
                        <td className="p-4 font-mono font-bold text-sm text-emerald-700 tabular-nums">
                          {available} {item.unit_of_measure}
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-[#4A4A5A]">{item.minimum_stock}</span>
                            {isLow && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-800">
                                منخفض!
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-4 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => {
                                setTxItemId(item.id);
                                setShowTxModal(true);
                              }}
                              className="px-2 py-1 rounded-lg glass-button-t4 text-[10px] font-bold text-[#4A90D9]"
                            >
                              حركة
                            </button>
                            <button
                              onClick={() => {
                                // Logic to open edit modal
                              }}
                              className="px-2 py-1 rounded-lg glass-button-t4 text-[10px] font-bold text-amber-700"
                            >
                              تعديل
                            </button>
                            <button
                              onClick={() => {
                                if (confirm('هل أنت متأكد من حذف هذا الصنف؟')) {
                                  db.deleteInventoryItem(item.id);
                                }
                              }}
                              className="p-1 rounded-lg glass-button-t4 text-rose-600 hover:bg-rose-50"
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
          </div>
        </div>
      )}

      {/* TAB 2: SOFTWARE LICENSES */}
      {activeTab === 'licenses' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items
            .filter((i) => i.tracking_mode === 'license')
            .map((item) => {
              const lic = item.license;
              const isRevealed = revealedLicenseKey === lic?.id;

              return (
                <div
                  key={item.id}
                  className="glass-card-t2 rounded-3xl p-6 border border-white/80 space-y-4 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center">
                        <Shield className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                        {lic?.license_type === 'subscription' ? 'اشتراك سنوي' : 'ترخيص دائم'}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-[#1A1A2E]">{item.name_ar}</h3>
                      <p className="text-xs text-[#8E8E93] mt-0.5">المزود: {lic?.vendor || item.manufacturer || 'مؤسسي'}</p>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-white/70 border border-white space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#8E8E93]">إجمالي المقاعد (Seats):</span>
                        <span className="font-bold text-[#1A1A2E] font-mono">{lic?.total_seats || item.balance?.onHand || 1} مقعد</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#8E8E93]">المقاعد المستهلكة:</span>
                        <span className="font-bold text-amber-700 font-mono">
                          {lic ? (lic.total_seats - (item.balance?.onHand || 0)) : 0} مستخدم
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#8E8E93]">تاريخ الصلاحية:</span>
                        <span className="font-mono text-[#1A1A2E]">
                          {lic?.expiry_date ? new Date(lic.expiry_date).toLocaleDateString('ar-SA') : 'مدى الحياة'}
                        </span>
                      </div>
                    </div>

                    {/* Activation Key (Encrypted at rest as per Section 9.3) */}
                    <div className="p-3 rounded-2xl bg-[#EDE6FA]/50 border border-[#B8A9E8]/30 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-[#1A1A2E] flex items-center gap-1">
                          <Key className="w-3.5 h-3.5 text-purple-600" />
                          <span>مفتاح التنشيط المشفر:</span>
                        </span>
                        <button
                          onClick={() => handleRevealKey(lic?.id || item.id)}
                          className="text-[11px] font-bold text-purple-700 hover:underline flex items-center gap-1"
                        >
                          {isRevealed ? <Lock className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                          <span>{isRevealed ? 'إخفاء' : 'كشف (مشرف فقط)'}</span>
                        </button>
                      </div>
                      <div className="font-mono text-xs p-2 rounded-xl bg-white border border-purple-200 text-center tracking-wider text-[#1A1A2E]">
                        {isRevealed ? 'MS365-PRO-X992-K882-9901-SEC' : '••••-••••-••••-••••-••••'}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {/* TAB 3: LEDGER (Transactions) */}
      {activeTab === 'ledger' && (
        <div className="glass-card-t1 rounded-3xl overflow-hidden border border-white/80 space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#1A1A2E]">سجل الحركات المخزنية والقيود</h3>
            <span className="text-xs text-[#8E8E93]">إجمالي القيود المسجلة: {transactions.length}</span>
          </div>

          <div className="space-y-2.5">
            {transactions.map((tx) => {
              const item = items.find((i) => i.id === tx.item_id);
              const isReceipt = tx.transaction_type === 'receipt' || tx.transaction_type === 'return';
              const isIssue = tx.transaction_type === 'issue';

              return (
                <div
                  key={tx.id}
                  className="p-3.5 rounded-2xl bg-white/70 border border-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white shrink-0 ${
                        isReceipt ? 'bg-emerald-500' : isIssue ? 'bg-rose-500' : 'bg-amber-500'
                      }`}
                    >
                      {isReceipt ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                    </div>
                    <div>
                      <h4 className="font-bold text-[#1A1A2E] text-sm">{item?.name_ar || 'صنف مخزني'}</h4>
                      <p className="text-[#8E8E93] text-[11px]">
                        نوع الحركة: {tx.transaction_type} · {tx.notes || 'بدون ملاحظات'}
                      </p>
                    </div>
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <span
                      className={`font-mono font-bold text-sm block tabular-nums ${
                        isReceipt ? 'text-emerald-700' : isIssue ? 'text-rose-700' : 'text-amber-700'
                      }`}
                    >
                      {isReceipt ? '+' : isIssue ? '-' : ''}
                      {tx.quantity} {item?.unit_of_measure || 'قطعة'}
                    </span>
                    <span className="text-[10px] text-[#8E8E93] font-mono">
                      {new Date(tx.created_at).toLocaleString('ar-SA')}
                    </span>
                  </div>
                </div>
              );
            })}
            {transactions.length === 0 && (
              <p className="text-xs text-gray-500 text-center py-6">لا توجد حركات مخزنية مسجلة بعد.</p>
            )}
          </div>
        </div>
      )}

      {/* RECORD TRANSACTION MODAL */}
      {showTxModal && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleRecordTransaction}
            className="glass-card-t1 rounded-3xl max-w-md w-full p-6 space-y-4 border border-white shadow-2xl"
          >
            <h3 className="text-base font-bold text-[#1A1A2E] border-b pb-2">قيد حركة مخزنية جديدة</h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">الصنف المراد قيد حركته *</label>
                <select
                  required
                  value={txItemId}
                  onChange={(e) => setTxItemId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                >
                  <option value="">اختر الصنف من المخزن...</option>
                  {items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name_ar} (الحالي: {i.balance?.onHand || 0})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">نوع الحركة *</label>
                  <select
                    value={txType}
                    onChange={(e) => setTxType(e.target.value as TransactionType)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-bold"
                  >
                    <option value="receipt">توريد جديد (Receipt)</option>
                    <option value="issue">صرف فعلي (Issue)</option>
                    <option value="reservation">حجز صيانة (Reservation)</option>
                    <option value="release">فك حجز (Release)</option>
                    <option value="adjustment">جرد وتعديل (Adjustment)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">الكمية *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={txQty}
                    onChange={(e) => setTxQty(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-mono font-bold text-center"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">بيان وسبب الحركة / الملاحظات</label>
                <textarea
                  rows={2}
                  placeholder="مثال: توريد دفعة أقراص تخزين جديدة من الوكيل"
                  value={txNotes}
                  onChange={(e) => setTxNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-gray-100">
              <button type="submit" className="flex-1 py-2 rounded-xl bg-[#4A90D9] text-white text-xs font-bold">
                تأكيد وتسجيل القيد
              </button>
              <button
                type="button"
                onClick={() => setShowTxModal(false)}
                className="px-4 py-2 rounded-xl glass-button-t4 text-xs font-semibold"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CREATE NEW ITEM MODAL */}
      {showAddItemModal && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateItem}
            className="glass-card-t1 rounded-3xl max-w-lg w-full p-6 space-y-4 border border-white shadow-2xl"
          >
            <h3 className="text-base font-bold text-[#1A1A2E] border-b pb-2">
              {editingItem ? 'تعديل بيانات الصنف في المخزون' : 'إضافة صنف جديد للمخزون'}
            </h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">اسم الصنف بالعربية *</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: كابل ألياف ضوئية Fiber 10m"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">التصنيف</label>
                  <select
                    value={newItemCategory}
                    onChange={(e) => setNewItemCategory(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name_ar}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">نمط التتبع</label>
                  <select
                    value={newItemMode}
                    onChange={(e) => setNewItemMode(e.target.value as TrackingMode)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                  >
                    <option value="quantity">كمي عادي (قطع/علب)</option>
                    <option value="serialized">تسلسلي برقم مسلسل</option>
                    <option value="license">ترخيص برمجي ومقاعد</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">الرصيد الافتتاحي الأولي</label>
                  <input
                    type="number"
                    min="0"
                    value={newItemInitialQty}
                    onChange={(e) => setNewItemInitialQty(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-mono text-center"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">الحد الأدنى للتنبيه</label>
                  <input
                    type="number"
                    min="1"
                    value={newItemMinStock}
                    onChange={(e) => setNewItemMinStock(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-mono text-center"
                  />
                </div>
              </div>

              {newItemMode === 'license' && (
                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">عدد المقاعد (Total Seats)</label>
                  <input
                    type="number"
                    min="1"
                    value={licenseSeats}
                    onChange={(e) => setLicenseSeats(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-mono text-center"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
              <button type="submit" className="flex-1 py-2 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3b7dc1]">
                {editingItem ? 'حفظ التعديلات' : 'حفظ الصنف وتأكيد الرصيد'}
              </button>
              {editingItem && currentUser?.role === 'system_admin' && (
                <button
                  type="button"
                  onClick={handleDeleteItem}
                  className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف الصنف</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAddItemModal(false)}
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
