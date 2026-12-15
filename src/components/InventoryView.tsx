/**
 * Inventory & Spare Parts Management View (المخزون وقطع الغيار والتراخيص)
 * Restricted to System Admin role. Includes Warehouse Supply Invoices (عمليات التوريد المخزني).
 */

import React, { useState, useEffect } from 'react';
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
  XCircle,
  RotateCcw,
  X,
  FileText,
  Trash2,
  Edit2,
  DollarSign,
  History,
  Clock,
} from 'lucide-react';
import { db } from '../data/localDb';
import { InventoryItem, TrackingMode, TransactionType, InvoiceCurrency, InvoiceStatus, InventorySupplyInvoice } from '../types';
import { useConfirm } from '../context/ConfirmContext';

export const InventoryView: React.FC = () => {
  const currentUser = db.getCurrentUser();
  const { confirmDialog } = useConfirm();

  // Strict RBAC Guard: Inventory & Spare parts management is exclusively for system_admin
  if (currentUser?.role !== 'system_admin') {
    return (
      <div className="glass-card-t1 rounded-3xl p-10 text-center max-w-lg mx-auto space-y-4 my-12 border border-rose-200">
        <div className="w-16 h-16 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto shadow-inner">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-[#1A1A2E]">صلاحية الوصول مقيدة</h2>
        <p className="text-sm text-[#4A4A5A] leading-relaxed">
          شاشات إدارة المخزون وقطع الغيار والتراخيص مخصصة ومحصورة حصراً لصلاحية مدير النظام (System Admin). يرجى التبديل لدور مدير النظام من القائمة العلوية للوصول إلى هذا القسم.
        </p>
      </div>
    );
  }

  const [activeSection, setActiveSection] = useState<'items' | 'supply_invoices' | 'licenses' | 'ledger' | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);

  // Modals
  const [showAddItemModal, setShowAddItemModal] = useState(false);
  const [showTxModal, setShowTxModal] = useState(false);
  const [showSupplyInvoiceModal, setShowSupplyInvoiceModal] = useState(false);
  const [isFabOpen, setIsFabOpen] = useState(false);
  const [revealedLicenseKey, setRevealedLicenseKey] = useState<string | null>(null);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<(InventoryItem & { balance?: { onHand: number; reserved: number }; category?: any }) | null>(null);
  const [historyTypeFilter, setHistoryTypeFilter] = useState<'all' | 'receipt' | 'issue'>('all');

  // Transaction form state
  const [txItemId, setTxItemId] = useState('');
  const [txType, setTxType] = useState<TransactionType>('receipt');
  const [txQty, setTxQty] = useState(1);
  const [txNotes, setTxNotes] = useState('');

  // Supply Invoice form state
  const employees = db.getEmployees();
  const items = db.getInventoryItems();
  const categories = db.getInventoryCategories();
  const locations = db.getStockLocations();
  const transactions = db.getTransactions();
  const supplyInvoices = db.getSupplyInvoices();
  const masterCatalogs = db.getItemCatalogs().filter((i) => i.is_active);
  const officialRequests = db.getOfficialRequests();
  const approvedOfficialRequests = officialRequests.filter((r) => r.status === 'اعتماد');

  const [editingInvoice, setEditingInvoice] = useState<InventorySupplyInvoice | null>(null);
  const [invNumber, setInvNumber] = useState(`INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
  const [invDate, setInvDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [invSupplier, setInvSupplier] = useState('');
  const [invPaid, setInvPaid] = useState<number>(0);
  const [invTotal, setInvTotal] = useState<number>(0);
  const [invApprovedQuotePrice, setInvApprovedQuotePrice] = useState<number>(0);
  const [invCurrency, setInvCurrency] = useState<InvoiceCurrency>('يمني');
  const [invEmployeeId, setInvEmployeeId] = useState<string>(employees[0]?.id || '');
  const [invOfficialRequestId, setInvOfficialRequestId] = useState<string>('');
  const [invStatus, setInvStatus] = useState<InvoiceStatus>('إدخال أولي');
  const [invNotes, setInvNotes] = useState('');
  const [invLines, setInvLines] = useState<{ inventory_item_id: string; unit_price: number; quantity: number; notes: string }[]>([
    { inventory_item_id: masterCatalogs[0]?.id || items[0]?.id || '', unit_price: 0, quantity: 1, notes: '' },
  ]);

  // Auto calculate total invoice amount from item lines
  useEffect(() => {
    const calc = invLines.reduce((sum, l) => sum + (Number(l.unit_price) || 0) * (Number(l.quantity) || 0), 0);
    setInvTotal(calc);
  }, [invLines]);

  const resetInvoiceForm = () => {
    setEditingInvoice(null);
    setInvNumber(`INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
    setInvDate(new Date().toISOString().split('T')[0]);
    setInvSupplier('');
    setInvPaid(0);
    setInvTotal(0);
    setInvApprovedQuotePrice(0);
    setInvCurrency('يمني');
    setInvEmployeeId(employees[0]?.id || '');
    setInvOfficialRequestId('');
    setInvStatus('إدخال أولي');
    setInvNotes('');
    setInvLines([
      { inventory_item_id: masterCatalogs[0]?.id || items[0]?.id || '', unit_price: 0, quantity: 1, notes: '' },
    ]);
  };

  const openEditInvoice = (inv: InventorySupplyInvoice) => {
    if (inv.status === 'معتمدة' || inv.status === 'ملغية') {
      alert('لا يمكن تعديل البيانات بينما الفاتورة بحالة معتمدة أو ملغية. يرجى إعادتها إلى حالة "إدخال أولي" أولاً للتعديل.');
      return;
    }
    setEditingInvoice(inv);
    setInvNumber(inv.invoice_number);
    setInvDate(new Date(inv.invoice_date).toISOString().split('T')[0]);
    setInvSupplier(inv.supplier);
    setInvPaid(inv.paid_amount);
    setInvTotal(inv.total_amount);
    setInvApprovedQuotePrice(inv.approved_quote_price || 0);
    setInvCurrency(inv.currency);
    setInvEmployeeId(inv.responsible_employee_id);
    setInvOfficialRequestId(inv.official_request_id || '');
    setInvStatus(inv.status);
    setInvNotes(inv.notes || '');
    setInvLines(
      inv.items && inv.items.length > 0
        ? inv.items.map((i) => ({
            inventory_item_id: i.inventory_item_id,
            unit_price: i.unit_price,
            quantity: i.quantity,
            notes: i.notes || '',
          }))
        : [{ inventory_item_id: masterCatalogs[0]?.id || items[0]?.id || '', unit_price: 0, quantity: 1, notes: '' }]
    );
    setShowSupplyInvoiceModal(true);
  };

  const handleOfficialRequestChange = (reqId: string) => {
    setInvOfficialRequestId(reqId);
    if (!reqId) return;

    const req = approvedOfficialRequests.find((r) => r.id === reqId);
    if (req && req.lines && req.lines.length > 0) {
      const copiedLines = req.lines.map((l) => {
        const matchedCatalog = masterCatalogs.find((m) => m.name.trim() === l.item_description.trim());
        const matchedInv = items.find((i) => i.name_ar.trim() === l.item_description.trim());
        const itemId = matchedCatalog ? matchedCatalog.id : matchedInv ? matchedInv.id : l.item_description;

        return {
          inventory_item_id: itemId,
          unit_price: 0,
          quantity: l.quantity,
          notes: l.notes ? `من الطلب الرسمي: ${l.notes}` : `نسخ من الطلب الرسمي رقم ${req.request_number}`,
        };
      });
      setInvLines(copiedLines);
    }
  };

  const checkIsExtraItem = (itemIdVal: string): boolean => {
    if (!invOfficialRequestId) return false;
    const req = officialRequests.find((r) => r.id === invOfficialRequestId);
    if (!req || !req.lines || req.lines.length === 0) return false;

    const master = masterCatalogs.find((m) => m.id === itemIdVal || m.name === itemIdVal);
    const inv = items.find((i) => i.id === itemIdVal || i.name_ar === itemIdVal);
    const itemName = master ? master.name : inv ? inv.name_ar : itemIdVal;

    const foundInRequest = req.lines.some((l) => {
      const desc = l.item_description.trim().toLowerCase();
      const name = itemName.trim().toLowerCase();
      return desc === name || desc.includes(name) || name.includes(desc);
    });

    return !foundInRequest;
  };

  const [, setTick] = useState(0);

  useEffect(() => {
    const unsubscribe = db.subscribe(() => {
      setTick((t) => t + 1);
    });
    return () => unsubscribe();
  }, []);

  const handleApproveInvoice = (inv: InventorySupplyInvoice) => {
    confirmDialog({
      title: 'تأكيد اعتماد فاتورة التوريد',
      message: `هل أنت متأكد من اعتماد فاتورة التوريد رقم "${inv.invoice_number}" للمورد "${inv.supplier}"؟\nسيتم ترحيل كمياتها إلى أرصدة المخزون فوراً.`,
      confirmText: 'نعم، اعتماد الفاتورة',
      variant: 'success',
      onConfirm: () => {
        try {
          db.updateSupplyInvoiceStatus(inv.id, 'معتمدة');
          setTick((t) => t + 1);
        } catch (e: any) {
          console.error('Error approving invoice:', e);
        }
      },
    });
  };

  const handleCancelInvoice = (inv: InventorySupplyInvoice) => {
    confirmDialog({
      title: 'تأكيد إلغاء فاتورة التوريد',
      message: `هل أنت متأكد من إلغاء فاتورة التوريد رقم "${inv.invoice_number}" للمورد "${inv.supplier}"؟`,
      confirmText: 'نعم، إلغاء الفاتورة',
      variant: 'danger',
      onConfirm: () => {
        try {
          db.updateSupplyInvoiceStatus(inv.id, 'ملغية');
          setTick((t) => t + 1);
        } catch (e: any) {
          console.error('Error canceling invoice:', e);
        }
      },
    });
  };

  const handleRevertInvoice = (inv: InventorySupplyInvoice) => {
    confirmDialog({
      title: 'تأكيد إرجاع حالة الفاتورة',
      message: `هل تريد إرجاع حالة فاتورة التوريد رقم "${inv.invoice_number}" إلى "إدخال أولي"؟`,
      confirmText: 'نعم، إرجاع الحالة',
      variant: 'warning',
      onConfirm: () => {
        try {
          db.updateSupplyInvoiceStatus(inv.id, 'إدخال أولي');
          setTick((t) => t + 1);
        } catch (e: any) {
          console.error('Error reverting invoice status:', e);
        }
      },
    });
  };

  const handleDeleteInvoice = (inv: InventorySupplyInvoice) => {
    confirmDialog({
      title: 'تأكيد حذف فاتورة التوريد',
      message: `هل أنت متأكد من رغبتك في حذف فاتورة التوريد رقم "${inv.invoice_number}" للمورد "${inv.supplier}"؟\n(ملاحظة: هذا الإجراء لا يمكن التراجع عنه)`,
      onConfirm: () => {
        try {
          db.deleteSupplyInvoice(inv.id);
          setTick((t) => t + 1);
        } catch (e: any) {
          console.error('Error deleting invoice:', e);
        }
      },
    });
  };

  const handleDeleteInventoryItem = (item: InventoryItem) => {
    confirmDialog({
      title: 'تأكيد حذف الصنف المخزني',
      message: `هل أنت متأكد من رغبتك في حذف الصنف "${item.name_ar}" (رمز SKU: ${item.sku}) من المخزون؟\n(ملاحظة: سيتم الحذف الناعم وحفظ السجل بأمان)`,
      onConfirm: () => {
        try {
          db.deleteInventoryItem(item.id);
          setTick((t) => t + 1);
        } catch (e: any) {
          console.error('Error deleting item:', e);
        }
      },
    });
  };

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

    const saveItemRecord = () => {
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

    if (editingItem) {
      confirmDialog({
        title: 'تأكيد تعديل الصنف المخزني',
        message: `هل أنت متأكد من حفظ التعديلات على الصنف "${newItemName.trim()}"؟`,
        confirmText: 'نعم، حفظ التعديلات',
        variant: 'warning',
        onConfirm: saveItemRecord,
      });
      return;
    }

    saveItemRecord();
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
      setTick((t) => t + 1);
    } catch (err: any) {
      alert(err.message || 'حدث خطأ في قيد الحركة المخزنية');
    }
  };

  const handleRevealKey = (licId: string) => {
    if (currentUser?.role !== 'system_admin') {
      alert('كشف المفاتيح البرمجية مقصور على مدير النظام فقط (Security Rule)');
      return;
    }
    setRevealedLicenseKey(licId);
  };

  const handleSaveSupplyInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invNumber.trim() || invLines.some((l) => !l.inventory_item_id)) {
      alert('يرجى التحقق من إدخال رقم الفاتورة واختيار القطع المخزنية بشكل صحيح');
      return;
    }

    const saveInvoiceRecord = () => {
      try {
        db.saveSupplyInvoice(
          {
            id: editingInvoice ? editingInvoice.id : undefined,
            invoice_number: invNumber.trim(),
            invoice_date: new Date(invDate).getTime(),
            supplier: invSupplier.trim() || 'مورد عام',
            paid_amount: invPaid,
            total_amount: invTotal || invLines.reduce((sum, l) => sum + (Number(l.unit_price) || 0) * (Number(l.quantity) || 0), 0),
            approved_quote_price: invApprovedQuotePrice,
            currency: invCurrency,
            responsible_employee_id: invEmployeeId,
            status: invStatus,
            official_request_id: invOfficialRequestId || null,
            notes: invNotes.trim() || null,
          },
          invLines
        );

        setShowSupplyInvoiceModal(false);
        resetInvoiceForm();
        alert('تم حفظ الفاتورة بحالة (إدخال أولي) بنجاح. يلزم اعتمادها من مدير النظام لتوريد الأصناف للمخزون.');
      } catch (err: any) {
        alert(err.message || 'خطأ أثناء تسجيل فاتورة التوريد');
      }
    };

    if (editingInvoice) {
      confirmDialog({
        title: 'تأكيد تعديل فاتورة التوريد',
        message: `هل أنت متأكد من حفظ التعديلات على فاتورة التوريد رقم "${invNumber.trim()}"؟`,
        confirmText: 'نعم، حفظ التعديلات',
        variant: 'warning',
        onConfirm: saveInvoiceRecord,
      });
      return;
    }

    saveInvoiceRecord();
  };

  interface InventoryCardConfig {
    id: 'items' | 'supply_invoices' | 'licenses' | 'ledger';
    title: string;
    description: string;
    gradientClass: string;
    borderClass: string;
    titleHoverClass: string;
    iconColorClass: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean }>;
    badgeCount?: number;
  }

  const INVENTORY_HUB_CARDS: InventoryCardConfig[] = [
    {
      id: 'items',
      title: 'أصناف وقطع الغيار',
      description: 'إدارة وتتبع أصناف المخزون، الأرصدة، الحد الأدنى، وإضافة صنف جديد.',
      gradientClass: 'from-white to-[#D1FAE5] hover:from-white hover:to-[#BEF5D9]',
      borderClass: 'border-emerald-200/90 hover:border-emerald-500',
      titleHoverClass: 'group-hover:text-emerald-700',
      iconColorClass: 'text-emerald-500',
      icon: Package,
      badgeCount: items.length,
    },
    {
      id: 'supply_invoices',
      title: 'عمليات التوريد المخزني',
      description: 'تسجيل واعتماد فواتير التوريد المخزني وعمليات الشراء وربطها بالطلبات الرسمية.',
      gradientClass: 'from-white to-[#FEF3C7] hover:from-white hover:to-[#FDE68A]/80',
      borderClass: 'border-amber-200/90 hover:border-amber-500',
      titleHoverClass: 'group-hover:text-amber-700',
      iconColorClass: 'text-amber-500',
      icon: DollarSign,
      badgeCount: supplyInvoices.length,
    },
    {
      id: 'licenses',
      title: 'تراخيص البرمجيات والأنظمة',
      description: 'متابعة تراخيص البرمجيات والأنظمة، المقاعد المتاحة، وتاريخ انتهاء الصلاحية.',
      gradientClass: 'from-white to-[#E0E7FF] hover:from-white hover:to-[#C7D2FE]',
      borderClass: 'border-indigo-200/90 hover:border-indigo-500',
      titleHoverClass: 'group-hover:text-indigo-700',
      iconColorClass: 'text-indigo-500',
      icon: Shield,
      badgeCount: items.filter((i) => i.tracking_mode === 'license').length,
    },
    {
      id: 'ledger',
      title: 'سجل الحركات المعتمدة',
      description: 'سجل كامل وتاريخي لجميع الحركات المخزنية المعتمدة من توريد وصرف.',
      gradientClass: 'from-white to-[#CFE3FF] hover:from-white hover:to-[#BED8FF]',
      borderClass: 'border-sky-200/90 hover:border-[#4A90D9]',
      titleHoverClass: 'group-hover:text-[#1D4ED8]',
      iconColorClass: 'text-[#3B82F6]',
      icon: History,
      badgeCount: transactions.length,
    },
  ];

  if (activeSection === null) {
    return (
      <div className="space-y-6 pb-28 sm:pb-24">
        <header className="space-y-1">
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A2E] tracking-tight">
            المخزون الموحد وقطع الغيار والتراخيص
          </h2>
          <p className="text-xs sm:text-sm text-[#4A4A5A]">
            إدارة النزاهة المالية والحركات، عمليات التوريد المخزني، ومتابعة الأصناف والتراخيص
          </p>
        </header>

        <section
          aria-label="أقسام المخزون"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-4"
        >
          {INVENTORY_HUB_CARDS.map((card) => {
            const IconComp = card.icon;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setActiveSection(card.id)}
                className={`group relative overflow-hidden bg-gradient-to-l ${card.gradientClass} rounded-2xl px-5 py-4 sm:px-6 sm:py-5 border ${card.borderClass} shadow-[0_10px_26px_-6px_rgba(15,23,42,0.18)] hover:shadow-[0_14px_30px_-6px_rgba(37,99,235,0.24)] transition-all duration-200 cursor-pointer flex items-center justify-between gap-3 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A90D9]`}
              >
                <div className="relative z-10 min-w-0 flex-1 pl-20 sm:pl-24 space-y-1">
                  <div className="flex items-center gap-2">
                    <h3
                      className={`text-base sm:text-lg font-extrabold text-[#1A1A2E] ${card.titleHoverClass} transition-colors leading-snug`}
                    >
                      {card.title}
                    </h3>
                    {card.badgeCount !== undefined && (
                      <span className="px-2 py-0.5 rounded-full bg-white/80 border border-slate-200 text-[11px] font-mono font-bold text-slate-700">
                        {card.badgeCount}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 leading-snug">{card.description}</p>
                </div>

                <IconComp
                  className={`pointer-events-none absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 -rotate-12 group-hover:-rotate-6 w-28 h-28 sm:w-32 sm:h-32 ${card.iconColorClass} opacity-[0.52] group-hover:opacity-65 transition-all duration-200`}
                  strokeWidth={1.5}
                  aria-hidden={true}
                />
              </button>
            );
          })}
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-28 sm:pb-24">
      {/* Workspace Header with Back Button */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveSection(null)}
            className="px-3 py-2 rounded-xl bg-white/95 hover:bg-white border border-slate-200 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <span>القائمة الرئيسية</span>
          </button>

          <div className="space-y-0.5">
            <h2 className="text-lg sm:text-2xl font-extrabold text-[#0F172A] tracking-tight">
              {activeSection === 'items' && 'أصناف وقطع الغيار'}
              {activeSection === 'supply_invoices' && 'عمليات التوريد المخزني'}
              {activeSection === 'licenses' && 'تراخيص البرمجيات والأنظمة'}
              {activeSection === 'ledger' && 'سجل الحركات المعتمدة'}
            </h2>
            <p className="text-xs text-[#475569]">
              {activeSection === 'items' && 'إدارة الأرصدة والحد الأدنى والأصناف المخزنية'}
              {activeSection === 'supply_invoices' && 'متابعة فواتير التوريد والشراء والاعتماد'}
              {activeSection === 'licenses' && 'متابعة تراخيص الأنظمة والمقاعد ومفاتيح التفعيل'}
              {activeSection === 'ledger' && 'سجل الحركات التاريخية المعتمدة من توريد وصرف'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {activeSection === 'items' && (
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setNewItemName('');
                setNewItemSku('');
                setNewItemManufacturer('');
                setShowAddItemModal(true);
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-xs shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة صنف مخزني</span>
            </button>
          )}

          {activeSection === 'supply_invoices' && (
            <button
              type="button"
              onClick={() => {
                resetInvoiceForm();
                setShowSupplyInvoiceModal(true);
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-xs shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>تسجيل فاتورة توريد جديدة</span>
            </button>
          )}
        </div>
      </header>

      {/* TAB 1: ITEMS */}
      {activeSection === 'items' && (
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
              <select
                value={selectedCategoryId}
                onChange={(e) => setSelectedCategoryId(e.target.value)}
                className="px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-semibold cursor-pointer"
              >
                <option value="all">كافة التصنيفات</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_ar}
                  </option>
                ))}
              </select>

              <button
                onClick={() => setShowLowStockOnly(!showLowStockOnly)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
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
          <div className="glass-card-t1 rounded-3xl overflow-hidden border border-white/80 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="bg-white/80 border-b border-gray-200/60 text-[#8E8E93] font-bold">
                    <th className="p-4 min-w-[280px] sm:w-1/2">الصنف والتصنيف والنوع</th>
                    <th className="p-4">الرصيد الفعلي (On-Hand)</th>
                    <th className="p-4 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100/60 font-medium">
                  {filteredItems.map((item) => {
                    const onHand = item.balance?.onHand || 0;
                    const isLow = onHand <= item.minimum_stock;

                    return (
                      <tr key={item.id} className="hover:bg-white/70 transition-colors">
                        <td className="p-4 min-w-[280px] sm:w-1/2">
                          <div className="text-[11px] text-[#8E8E93] font-normal flex items-center gap-1.5 mb-1">
                            <span>{item.category?.name_ar || 'غير مصنف'}</span>
                            <span>•</span>
                            <span className="bg-gray-100/90 text-[#6B7280] px-1.5 py-0.5 rounded text-[10px]">
                              {item.tracking_mode === 'quantity' ? 'كمي' : item.tracking_mode === 'serialized' ? 'تسلسلي' : 'ترخيص'}
                            </span>
                          </div>
                          <div className="font-extrabold text-[#1A1A2E] text-sm sm:text-base">{item.name_ar}</div>
                          <div className="font-mono text-[11px] text-[#4A90D9] mt-0.5">{item.sku}</div>
                        </td>
                        <td className="p-4 font-mono font-bold text-sm text-[#1A1A2E] tabular-nums">
                          <div className="flex items-center gap-2">
                            <span>{onHand} {item.unit_of_measure}</span>
                            {isLow && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-800">
                                منخفض!
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-4 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                            <button
                              onClick={() => {
                                setSelectedHistoryItem(item);
                                setHistoryTypeFilter('all');
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-50 hover:bg-[#4A90D9] text-[#4A90D9] hover:text-white border border-blue-200 hover:border-[#4A90D9] text-[11px] font-bold shadow-2xs transition-all cursor-pointer whitespace-nowrap"
                              title="عرض سجل الإضافات والتوريد والسحب التاريخي لهذا الصنف"
                            >
                              <History className="w-3.5 h-3.5 shrink-0" />
                              <span>السجل التاريخي</span>
                            </button>
                            <button
                              onClick={() => {
                                setTxItemId(item.id);
                                setShowTxModal(true);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-600 text-purple-700 hover:text-white border border-purple-200 hover:border-purple-600 text-[11px] font-bold shadow-2xs transition-all cursor-pointer whitespace-nowrap"
                              title="قيد حركة توريد أو صرف"
                            >
                              <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
                              <span>حركة</span>
                            </button>
                            <button
                              onClick={() => openEditItem(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-amber-600 text-[#1A1A2E] hover:text-white border border-gray-200 hover:border-amber-600 text-[11px] font-bold shadow-2xs transition-all cursor-pointer whitespace-nowrap"
                              title="تعديل بيانات الصنف"
                            >
                              <Edit2 className="w-3 h-3 text-amber-700 group-hover:text-white shrink-0" />
                              <span>تعديل</span>
                            </button>
                            <button
                              onClick={() => handleDeleteInventoryItem(item)}
                              className="p-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-600 border border-gray-200 hover:border-rose-200 text-xs shadow-2xs transition-all cursor-pointer"
                              title="حذف الصنف"
                            >
                              <Trash2 className="w-3.5 h-3.5 shrink-0" />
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
              <div className="p-10 text-center text-gray-500 text-xs">
                لا توجد أصناف مخزنية مطابقة.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SUPPLY INVOICES (عمليات التوريد المخزني) */}
      {activeSection === 'supply_invoices' && (
        <div className="space-y-4">
          <div className="glass-card-t1 rounded-3xl overflow-hidden border border-white/80 shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="bg-white/80 border-b border-gray-200/60 text-[#8E8E93] font-bold">
                    <th className="p-4">رقم الفاتورة والتاريخ</th>
                    <th className="p-4">حالة الفاتورة</th>
                    <th className="p-4">الطلب الرسمي المرتبط</th>
                    <th className="p-4">المورد</th>
                    <th className="p-4">الموظف المسؤول</th>
                    <th className="p-4">الإجمالي / المدفوع</th>
                    <th className="p-4">القطع الواردة</th>
                    <th className="p-4 text-center">الإجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100/60 font-medium">
                  {supplyInvoices.map((inv) => {
                    const emp = employees.find((e) => e.id === inv.responsible_employee_id);
                    const linkedReq = officialRequests.find((r) => r.id === inv.official_request_id);

                    return (
                      <tr key={inv.id} className="hover:bg-white/70 transition-colors">
                        <td className="p-4">
                          <span className="font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-xs block w-max">
                            {inv.invoice_number}
                          </span>
                          <span className="text-[10px] text-[#8E8E93] font-mono mt-0.5 block">
                            {new Date(inv.invoice_date).toLocaleDateString('ar-SA')}
                          </span>
                        </td>
                        <td className="p-4">
                          {inv.status === 'معتمدة' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>معتمدة (تم التوريد)</span>
                            </span>
                          )}
                          {(inv.status === 'إدخال أولي' || !inv.status) && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200">
                              <AlertTriangle className="w-3 h-3 text-amber-600" />
                              <span>إدخال أولي (مسودة)</span>
                            </span>
                          )}
                          {inv.status === 'ملغية' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-200">
                              <X className="w-3 h-3 text-rose-600" />
                              <span>ملغية</span>
                            </span>
                          )}
                        </td>
                        <td className="p-4">
                          {linkedReq ? (
                            <span className="font-mono font-bold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-xl border border-purple-200 block w-max text-[11px]">
                              {linkedReq.request_number}
                            </span>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>
                        <td className="p-4 font-bold text-[#1A1A2E]">{inv.supplier}</td>
                        <td className="p-4 text-[#4A4A5A]">{emp?.full_name || 'غير محدد'}</td>
                        <td className="p-4">
                          <span className="font-mono font-bold text-[#1A1A2E] block">
                            {inv.total_amount.toLocaleString()} {inv.currency}
                          </span>
                          <span className="text-[10px] text-emerald-700 block">
                            مدفوع: {inv.paid_amount.toLocaleString()} {inv.currency}
                          </span>
                          {inv.approved_quote_price ? (
                            <span className="text-[10px] text-blue-700 block">
                              معتمد: {inv.approved_quote_price.toLocaleString()} {inv.currency}
                            </span>
                          ) : null}
                        </td>
                        <td className="p-4">
                          <span className="font-mono font-bold bg-white px-2.5 py-1 rounded-xl border border-gray-200 text-[#1A1A2E]">
                            {inv.items?.length || 0} قطع
                          </span>
                        </td>
                        <td className="p-4 text-center whitespace-nowrap">
                          <div className="flex flex-row items-center justify-center gap-1.5 whitespace-nowrap">
                            {(inv.status === 'إدخال أولي' || !inv.status) && (
                              <>
                                <button
                                  onClick={() => openEditInvoice(inv)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-emerald-600 text-[#1A1A2E] hover:text-white border border-gray-200 hover:border-emerald-600 font-bold text-xs shadow-xs transition-all cursor-pointer whitespace-nowrap"
                                  title="تعديل بيانات الفاتورة والأصناف"
                                >
                                  <Edit2 className="w-3.5 h-3.5 text-emerald-600 group-hover:text-white shrink-0" />
                                  <span>تعديل</span>
                                </button>

                                <button
                                  onClick={() => handleApproveInvoice(inv)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-all cursor-pointer whitespace-nowrap"
                                  title="اعتماد الفاتورة وتوريد الأصناف"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>اعتماد</span>
                                </button>

                                <button
                                  onClick={() => handleCancelInvoice(inv)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 font-bold text-xs transition-all cursor-pointer whitespace-nowrap"
                                  title="إلغاء الفاتورة"
                                >
                                  <XCircle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                                  <span>إلغاء</span>
                                </button>
                              </>
                            )}

                            {inv.status === 'ملغية' && (
                              <button
                                onClick={() => handleRevertInvoice(inv)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-900 border border-purple-300 font-bold text-xs transition-all cursor-pointer whitespace-nowrap"
                                title="إعادة لحالة إدخال أولي للتعديل"
                              >
                                <RotateCcw className="w-3.5 h-3.5 text-purple-700 shrink-0" />
                                <span>إعادة لإدخال أولي</span>
                              </button>
                            )}

                            {inv.status === 'معتمدة' && (
                              <span className="inline-flex items-center gap-1 text-xs text-gray-600 font-bold bg-gray-50 px-2.5 py-1.5 rounded-xl border border-gray-200 whitespace-nowrap">
                                <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>معتمدة ومقفلة</span>
                              </span>
                            )}

                            {inv.status !== 'معتمدة' && (
                              <button
                                onClick={() => handleDeleteInvoice(inv)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-600 hover:text-rose-700 border border-gray-200 hover:border-rose-200 font-bold text-xs shadow-xs transition-all cursor-pointer whitespace-nowrap"
                                title="حذف الفاتورة"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                <span>حذف</span>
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
            {supplyInvoices.length === 0 && (
              <div className="p-12 text-center space-y-3">
                <FileText className="w-12 h-12 text-[#8E8E93] mx-auto opacity-50" />
                <h3 className="text-base font-bold text-[#1A1A2E]">لا توجد فواتير توريد مخزني مسجلة</h3>
                <p className="text-xs text-[#4A4A5A]">قم بتسجيل فاتورة توريد جديدة لزيادة الأرصدة تلقائياً عند الاعتماد.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: LICENSES */}
      {activeSection === 'licenses' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items
            .filter((i) => i.tracking_mode === 'license')
            .map((item) => {
              const lic = item.license;
              const isRevealed = revealedLicenseKey === lic?.id;

              return (
                <div
                  key={item.id}
                  className="glass-card-t2 rounded-3xl p-6 border border-white/80 space-y-4 flex flex-col justify-between shadow-sm"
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
                      <h4 className="font-extrabold text-[#1A1A2E] text-sm sm:text-base">{item.name_ar}</h4>
                      <p className="text-xs text-[#4A4A5A] mt-0.5">الشركة: {item.manufacturer || 'غير محدد'}</p>
                    </div>

                    <div className="p-3 rounded-2xl bg-white/70 border border-gray-100 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">إجمالي المقاعد (Seats):</span>
                        <span className="font-mono font-bold text-[#1A1A2E]">{lic?.total_seats || 10}</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8E8E93]">تاريخ انتهاء الصلاحية:</span>
                        <span className="font-mono font-bold text-rose-600">
                          {lic?.expiry_date ? new Date(lic.expiry_date).toLocaleDateString('ar-SA') : 'غير محدود'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                    <span className="font-mono text-xs text-gray-400">SKU: {item.sku}</span>
                    <button
                      onClick={() => handleRevealKey(lic?.id || '')}
                      className="px-3 py-1.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer"
                    >
                      <Key className="w-3.5 h-3.5" />
                      <span>{isRevealed ? 'KEY-98F2-A7B3' : 'كشف مفتاح التفعيل'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
        </div>
      )}

      {/* TAB 4: LEDGER */}
      {activeSection === 'ledger' && (
        <div className="glass-card-t1 rounded-3xl overflow-hidden border border-white/80 shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="bg-white/80 border-b border-gray-200/60 text-[#8E8E93] font-bold">
                  <th className="p-4">التاريخ والوقت</th>
                  <th className="p-4">الصنف المخزني</th>
                  <th className="p-4">نوع الحركة</th>
                  <th className="p-4">الكمية</th>
                  <th className="p-4">الملاحظات والمرجع</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100/60 font-medium">
                {transactions.map((tx) => {
                  const itm = items.find((i) => i.id === tx.item_id);
                  const isReceipt = tx.transaction_type === 'receipt' || tx.transaction_type === 'return';

                  return (
                    <tr key={tx.id} className="hover:bg-white/70 transition-colors">
                      <td className="p-4 font-mono text-[11px] text-[#8E8E93]">
                        {new Date(tx.created_at).toLocaleString('ar-SA')}
                      </td>
                      <td className="p-4 font-bold text-[#1A1A2E]">{itm?.name_ar || tx.item_id}</td>
                      <td className="p-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                            isReceipt ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {tx.transaction_type}
                        </span>
                      </td>
                      <td
                        className={`p-4 font-mono font-bold text-sm tabular-nums ${
                          isReceipt ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {isReceipt ? '+' : '-'}{tx.quantity}
                      </td>
                      <td className="p-4 text-[#4A4A5A]">{tx.notes || 'حركة قياسية'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUPPLY INVOICE MODAL (عملية توريد مخزني) */}
      {showSupplyInvoiceModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveSupplyInvoice}
            className="glass-card-t1 rounded-3xl max-w-4xl w-full p-6 sm:p-8 space-y-5 border border-white shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-lg font-extrabold text-[#1A1A2E] flex items-center gap-2">
                <DollarSign className="w-6 h-6 text-emerald-600 bg-emerald-100 p-1 rounded-xl" />
                <span>{editingInvoice ? 'تعديل بيانات فاتورة التوريد المخزني' : 'تسجيل عملية توريد مخزني جديدة (فاتورة شراء)'}</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowSupplyInvoiceModal(false);
                  resetInvoiceForm();
                }}
                className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Linked Official Request Selector */}
              <div className="p-3.5 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-1">
                <label className="font-bold text-purple-950 block mb-1">
                  ربط الفاتورة بطلب رسمي معتمد (قائمة الطلبات الرسمية المعتمدة فقط)
                </label>
                <select
                  value={invOfficialRequestId}
                  onChange={(e) => handleOfficialRequestChange(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-purple-200 font-semibold cursor-pointer text-purple-900 text-xs focus:ring-2 focus:ring-purple-500"
                >
                  <option value="">-- بدون اختيار طلب رسمي (توريد مباشر) --</option>
                  {approvedOfficialRequests.map((req) => (
                    <option key={req.id} value={req.id}>
                      الطلب رقم: {req.request_number} | بتاريخ: {new Date(req.request_date).toLocaleDateString('ar-SA')} | النوع: {req.request_type} ({req.lines?.length || 0} عناصر)
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-purple-700 mt-1">
                  عند اختيار طلب رسمي معتمد، يتم نسخ أصنافه فوراً لاصناف الفاتورة. أي صنف إضافي يتم إضافته خارج الطلب يظهر حوله إطار بلون أحمر.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">رقم الفاتورة *</label>
                  <input
                    type="text"
                    required
                    value={invNumber}
                    onChange={(e) => setInvNumber(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-mono font-bold text-[#1A1A2E]"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">التاريخ *</label>
                  <input
                    type="date"
                    required
                    value={invDate}
                    onChange={(e) => setInvDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">المورد *</label>
                  <input
                    type="text"
                    required
                    value={invSupplier}
                    onChange={(e) => setInvSupplier(e.target.value)}
                    placeholder="اسم المورد أو الشركة..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-semibold"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">العملة *</label>
                  <select
                    value={invCurrency}
                    onChange={(e) => setInvCurrency(e.target.value as InvoiceCurrency)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-bold cursor-pointer"
                  >
                    <option value="يمني">يمني (YER)</option>
                    <option value="سعودي">سعودي (SAR)</option>
                    <option value="دولار">دولار (USD)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">الموظف المسؤول *</label>
                  <select
                    value={invEmployeeId}
                    onChange={(e) => setInvEmployeeId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-semibold cursor-pointer text-xs"
                  >
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>{emp.full_name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">المبلغ المدفوع</label>
                  <input
                    type="number"
                    min={0}
                    value={invPaid}
                    onChange={(e) => setInvPaid(parseFloat(e.target.value) || 0)}
                    onFocus={(e) => e.target.select()}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-mono font-bold text-emerald-800 text-xs"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-[#1A1A2E]">إجمالي الفاتورة</label>
                    <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-1.5 py-0.5 rounded">تلقائي</span>
                  </div>
                  <input
                    type="number"
                    readOnly
                    value={invTotal}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-gray-100/80 border border-gray-200 font-mono font-extrabold text-[#1A1A2E] text-xs cursor-default"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">السعر المعتمد حسب عرض السعر</label>
                  <input
                    type="number"
                    min={0}
                    value={invApprovedQuotePrice}
                    onChange={(e) => setInvApprovedQuotePrice(parseFloat(e.target.value) || 0)}
                    onFocus={(e) => e.target.select()}
                    placeholder="0"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-mono font-bold text-blue-700 text-xs"
                  />
                </div>
              </div>

              {/* Items in Invoice Table */}
              <div className="space-y-3 pt-3 border-t border-gray-200">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Package className="w-5 h-5 text-emerald-600" />
                    <span className="font-bold text-[#1A1A2E] text-sm">
                      قطع وفاتورة التوريد المخزني
                    </span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                      {invLines.length} أصناف
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setInvLines([
                        ...invLines,
                        {
                          inventory_item_id: masterCatalogs[0]?.id || items[0]?.id || '',
                          unit_price: 0,
                          quantity: 1,
                          notes: '',
                        },
                      ])
                    }
                    className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>إضافة صنف للفاتورة</span>
                  </button>
                </div>

                <div className="border border-gray-200 rounded-2xl overflow-hidden bg-white shadow-xs">
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs border-collapse">
                      <thead className="bg-gray-50 border-b border-gray-200 text-[#4A4A5A] font-bold">
                        <tr>
                          <th className="p-3 w-10 text-center">#</th>
                          <th className="p-3 min-w-[240px]">الصنف (تهيئة الأصناف الموحدة)</th>
                          <th className="p-3 w-32">السعر للقطعة</th>
                          <th className="p-3 w-24">الكمية</th>
                          <th className="p-3 w-28">الإجمالي الفرعي</th>
                          <th className="p-3 min-w-[140px]">ملاحظات</th>
                          <th className="p-3 w-12 text-center">حذف</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 font-medium">
                        {invLines.map((line, idx) => {
                          const lineSubtotal = (line.unit_price || 0) * (line.quantity || 0);
                          const isExtra = checkIsExtraItem(line.inventory_item_id);

                          return (
                            <tr
                              key={idx}
                              className={`transition-colors ${
                                isExtra
                                  ? 'bg-rose-50/70 border-2 border-rose-500'
                                  : 'hover:bg-emerald-50/20'
                              }`}
                            >
                              <td className="p-3 text-center font-mono font-bold text-gray-400">{idx + 1}</td>
                              <td className="p-3">
                                <div className="space-y-1">
                                  <select
                                    value={line.inventory_item_id}
                                    onChange={(e) => {
                                      const updated = [...invLines];
                                      updated[idx].inventory_item_id = e.target.value;
                                      setInvLines(updated);
                                    }}
                                    className={`w-full px-3 py-2 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer ${
                                      isExtra
                                        ? 'bg-white border-2 border-rose-500 text-rose-900 font-extrabold shadow-sm'
                                        : 'bg-gray-50 border border-gray-200'
                                    }`}
                                  >
                                    <option value="">-- اختر الصنف من دليل الأصناف الموحد --</option>
                                    {masterCatalogs.map((m) => (
                                      <option key={m.id} value={m.id}>
                                        {m.name} ({m.item_type})
                                      </option>
                                    ))}
                                    {line.inventory_item_id && !masterCatalogs.some((m) => m.id === line.inventory_item_id) && (
                                      <option value={line.inventory_item_id}>
                                        {line.inventory_item_id}
                                      </option>
                                    )}
                                  </select>

                                  {isExtra && (
                                    <div className="text-[10px] font-extrabold text-rose-800 bg-rose-100 px-2.5 py-1 rounded-md border border-rose-300 inline-flex items-center gap-1.5 shadow-2xs">
                                      <AlertTriangle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                      <span>⚠️ صنف إضافي غير موجود بالطلب الرسمي الأصلي</span>
                                    </div>
                                  )}
                                </div>
                              </td>
                              <td className="p-3">
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  placeholder="0"
                                  value={line.unit_price}
                                  onChange={(e) => {
                                    const updated = [...invLines];
                                    updated[idx].unit_price = parseFloat(e.target.value) || 0;
                                    setInvLines(updated);
                                  }}
                                  onFocus={(e) => e.target.select()}
                                  className="w-full px-2 py-1.5 rounded-xl bg-gray-50 border border-gray-200 text-xs font-mono font-bold text-center focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                />
                              </td>
                              <td className="p-3">
                                <input
                                  type="number"
                                  min={1}
                                  value={line.quantity}
                                  onChange={(e) => {
                                    const updated = [...invLines];
                                    updated[idx].quantity = parseInt(e.target.value) || 1;
                                    setInvLines(updated);
                                  }}
                                  onFocus={(e) => e.target.select()}
                                  className="w-full px-2 py-1.5 rounded-xl bg-gray-50 border border-gray-200 text-xs font-mono font-bold text-center focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                />
                              </td>
                              <td className="p-3 font-mono font-extrabold text-emerald-700 text-xs">
                                {lineSubtotal.toLocaleString()} {invCurrency}
                              </td>
                              <td className="p-3">
                                <input
                                  type="text"
                                  placeholder="ملاحظات القطعة..."
                                  value={line.notes}
                                  onChange={(e) => {
                                    const updated = [...invLines];
                                    updated[idx].notes = e.target.value;
                                    setInvLines(updated);
                                  }}
                                  className="w-full px-2.5 py-1.5 rounded-xl bg-gray-50 border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                                />
                              </td>
                              <td className="p-3 text-center">
                                {invLines.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => setInvLines(invLines.filter((_, i) => i !== idx))}
                                    className="p-1.5 rounded-xl hover:bg-rose-50 text-rose-500 transition-colors cursor-pointer"
                                    title="حذف الصنف"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Table Summary Footer */}
                  <div className="bg-emerald-50/60 p-3 border-t border-gray-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-bold text-[#1A1A2E]">
                    <div className="flex items-center gap-4">
                      <span>إجمالي عدد القطع: <span className="font-mono font-extrabold text-emerald-700">{invLines.reduce((acc, l) => acc + (l.quantity || 0), 0)}</span> قطعة</span>
                      <span>مجموع الفاتورة المحسوب: <span className="font-mono font-extrabold text-emerald-700">{invLines.reduce((acc, l) => acc + (l.unit_price || 0) * (l.quantity || 0), 0).toLocaleString()} {invCurrency}</span></span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const calcTotal = invLines.reduce((sum, l) => sum + (l.unit_price || 0) * (l.quantity || 0), 0);
                        setInvTotal(calcTotal);
                      }}
                      className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 cursor-pointer shadow-xs"
                    >
                      اعتماد المجموع لإجمالي الفاتورة
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-4 border-t border-gray-100">
              <button
                type="submit"
                className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-500/20 cursor-pointer"
              >
                {editingInvoice ? 'حفظ تعديلات الفاتورة' : 'حفظ الفاتورة (إدخال أولي)'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSupplyInvoiceModal(false);
                  resetInvoiceForm();
                }}
                className="px-5 py-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ADD / EDIT ITEM MODAL */}
      {showAddItemModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateItem}
            className="glass-card-t1 rounded-3xl max-w-md w-full p-6 sm:p-7 space-y-4 border border-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-[#1A1A2E]">
                {editingItem ? 'تعديل صنف مخزني' : 'إضافة صنف مخزني جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddItemModal(false)}
                className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-[#1A1A2E] block mb-1">اختر من تهيئة/دليل القطع الموحد</label>
                <select
                  onChange={(e) => {
                    const selectedMaster = masterCatalogs.find((m) => m.id === e.target.value);
                    if (selectedMaster) {
                      setNewItemName(selectedMaster.name);
                      if (selectedMaster.item_type === 'برمجيات') setNewItemMode('license');
                      else if (selectedMaster.item_type === 'قطع غيار') setNewItemMode('quantity');
                    }
                  }}
                  className="w-full px-3.5 py-2 rounded-xl bg-cyan-50/80 border border-cyan-200 text-xs font-semibold cursor-pointer mb-2"
                >
                  <option value="">-- اختيار من تهيئة القطع الموحدة --</option>
                  {masterCatalogs.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.item_type})
                    </option>
                  ))}
                </select>
                <label className="font-bold text-[#1A1A2E] block mb-1">اسم الصنف *</label>
                <input
                  type="text"
                  required
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">رمز SKU</label>
                  <input
                    type="text"
                    value={newItemSku}
                    onChange={(e) => setNewItemSku(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">التصنيف</label>
                  <select
                    value={newItemCategory}
                    onChange={(e) => setNewItemCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-semibold cursor-pointer"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name_ar}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">نمط التتبع</label>
                  <select
                    value={newItemMode}
                    onChange={(e) => setNewItemMode(e.target.value as TrackingMode)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-semibold cursor-pointer"
                  >
                    <option value="quantity">كمية (Quantity)</option>
                    <option value="serialized">تسلسلي بالرقم (Serialized)</option>
                    <option value="license">ترخيص برمجيات (License)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">الحد الأدنى للرصيد</label>
                  <input
                    type="number"
                    min={0}
                    value={newItemMinStock}
                    onChange={(e) => setNewItemMinStock(parseInt(e.target.value) || 5)}
                    onFocus={(e) => e.target.select()}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-mono"
                  />
                </div>
              </div>

              {!editingItem && (
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">الكمية الأولية الافتتاحية</label>
                  <input
                    type="number"
                    min={0}
                    value={newItemInitialQty}
                    onChange={(e) => setNewItemInitialQty(parseInt(e.target.value) || 0)}
                    onFocus={(e) => e.target.select()}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-mono"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
              <button
                type="submit"
                className="flex-1 py-3 rounded-xl bg-[#4A90D9] text-white font-bold text-xs shadow-md shadow-[#4A90D9]/20 cursor-pointer"
              >
                {editingItem ? 'حفظ التعديلات' : 'إضافة الصنف'}
              </button>
              <button
                type="button"
                onClick={() => setShowAddItemModal(false)}
                className="px-4 py-3 rounded-xl bg-gray-100 text-gray-700 font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TRANSACTION MODAL */}
      {showTxModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleRecordTransaction}
            className="glass-card-t1 rounded-3xl max-w-md w-full p-6 sm:p-7 space-y-4 border border-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-base font-bold text-[#1A1A2E]">قيد حركة مخزنية جديدة</h3>
              <button
                type="button"
                onClick={() => setShowTxModal(false)}
                className="w-8 h-8 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-[#1A1A2E] block mb-1">الصنف *</label>
                <select
                  value={txItemId}
                  onChange={(e) => setTxItemId(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-semibold cursor-pointer"
                >
                  <option value="">اختر الصنف المخزني...</option>
                  {items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name_ar} ({i.sku}) - الرصيد: {i.balance?.onHand || 0} {i.unit_of_measure}
                    </option>
                  ))}
                </select>
              </div>

              {/* Real-time Available Stock Card */}
              {(() => {
                const selItem = items.find((i) => i.id === txItemId);
                if (!selItem) return null;
                const onHand = selItem.balance?.onHand || 0;
                const reserved = selItem.balance?.reserved || 0;
                const available = onHand - reserved;
                const isOverIssue = txType === 'issue' && txQty > available;

                return (
                  <div
                    className={`p-3 rounded-2xl border text-xs flex items-center justify-between font-bold ${
                      txType === 'issue'
                        ? isOverIssue
                          ? 'bg-rose-50 border-rose-300 text-rose-800'
                          : 'bg-amber-50 border-amber-300 text-amber-900'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    <span>
                      {txType === 'issue' ? 'الرصيد المتاح حالياً للصرف والسحب:' : 'الرصيد الفعلي الحالي بالمخزن:'}
                    </span>
                    <span className="font-mono text-sm">
                      {txType === 'issue' ? available : onHand} {selItem.unit_of_measure}
                    </span>
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">نوع الحركة *</label>
                  <select
                    value={txType}
                    onChange={(e) => setTxType(e.target.value as TransactionType)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-bold cursor-pointer"
                  >
                    <option value="receipt">توريد / إضافة رصيد (+) (Receipt)</option>
                    <option value="issue">صرف / سحب من المخزون (-) (Issue)</option>
                    <option value="return">إرجاع رصيد (+) (Return)</option>
                    <option value="adjustment">جرد وتسوية (=) (Adjustment)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-[#1A1A2E] block mb-1">الكمية *</label>
                  <input
                    type="number"
                    min={1}
                    value={txQty}
                    onChange={(e) => setTxQty(parseInt(e.target.value) || 1)}
                    onFocus={(e) => e.target.select()}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200 font-mono font-bold text-[#1A1A2E]"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-[#1A1A2E] block mb-1">ملاحظات وبيان الحركة</label>
                <input
                  type="text"
                  value={txNotes}
                  onChange={(e) => setTxNotes(e.target.value)}
                  placeholder="سبب الصرف أو التوريد، اسم المستلم، أو أمر العمل..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-gray-200"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
              <button
                type="submit"
                className={`flex-1 py-3 rounded-xl text-white font-bold text-xs shadow-md transition-all cursor-pointer ${
                  txType === 'issue'
                    ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-500/20'
                    : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20'
                }`}
              >
                {txType === 'issue' ? 'تأكيد وقيد الصرف / السحب (-)' : 'تأكيد وقيد التوريد / الإضافة (+)'}
              </button>
              <button
                type="button"
                onClick={() => setShowTxModal(false)}
                className="px-4 py-3 rounded-xl bg-gray-100 text-gray-700 font-bold text-xs cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ITEM HISTORICAL LOG MODAL (سجل الإضافة والتوريد والصرف التاريخي للصنف) */}
      {selectedHistoryItem && (() => {
        const itemHistoryTransactions = db.getTransactions(selectedHistoryItem.id);
        const currentItem = items.find((i) => i.id === selectedHistoryItem.id) || selectedHistoryItem;
        const onHand = currentItem.balance?.onHand || 0;
        const reserved = currentItem.balance?.reserved || 0;
        const available = onHand - reserved;

        const totalReceipts = itemHistoryTransactions
          .filter((t) => t.transaction_type === 'receipt')
          .reduce((sum, t) => sum + (t.quantity || 0), 0);

        const totalIssues = itemHistoryTransactions
          .filter((t) => t.transaction_type === 'issue')
          .reduce((sum, t) => sum + (t.quantity || 0), 0);

        const filteredTxs = itemHistoryTransactions.filter(
          (tx) => historyTypeFilter === 'all' || tx.transaction_type === historyTypeFilter
        );

        return (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-3 sm:p-5">
            <div className="glass-card-t1 rounded-3xl max-w-4xl w-full p-5 sm:p-7 space-y-5 border border-white shadow-2xl max-h-[92vh] overflow-y-auto">
              {/* Header */}
              <div className="flex items-start sm:items-center justify-between border-b pb-4 gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-blue-100 text-[#4A90D9] flex items-center justify-center shadow-inner shrink-0">
                    <History className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base sm:text-lg font-extrabold text-[#1A1A2E]">
                        السجل التاريخي لحركات الصنف (توريد وإضافة / صرف وسحب)
                      </h3>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-blue-100 text-[#4A90D9] font-mono font-bold">
                        {currentItem.sku}
                      </span>
                    </div>
                    <p className="text-xs text-[#4A4A5A] mt-0.5">
                      اسم الصنف: <span className="font-bold text-[#1A1A2E]">{currentItem.name_ar}</span> | التصنيف: {currentItem.category?.name_ar || 'عام'} | وحدة القياس: {currentItem.unit_of_measure}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedHistoryItem(null)}
                  className="w-9 h-9 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                  title="إغلاق"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Metrics Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-white/80 border border-gray-200/80 shadow-2xs space-y-1">
                  <span className="text-[11px] font-bold text-[#8E8E93] block">الرصيد الفعلي الحالي</span>
                  <span className="text-lg sm:text-xl font-extrabold font-mono text-[#1A1A2E] block tabular-nums">
                    {onHand} <span className="text-xs font-sans text-gray-500">{currentItem.unit_of_measure}</span>
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 shadow-2xs space-y-1">
                  <span className="text-[11px] font-bold text-emerald-800 block">إجمالي الوارد / المضاف</span>
                  <span className="text-lg sm:text-xl font-extrabold font-mono text-emerald-700 block tabular-nums">
                    +{totalReceipts} <span className="text-xs font-sans text-emerald-600">{currentItem.unit_of_measure}</span>
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-rose-50/80 border border-rose-200 shadow-2xs space-y-1">
                  <span className="text-[11px] font-bold text-rose-800 block">إجمالي المنصرف / المسحوب</span>
                  <span className="text-lg sm:text-xl font-extrabold font-mono text-rose-700 block tabular-nums">
                    -{totalIssues} <span className="text-xs font-sans text-rose-600">{currentItem.unit_of_measure}</span>
                  </span>
                </div>

                <div className="p-3.5 rounded-2xl bg-blue-50/80 border border-blue-200 shadow-2xs space-y-1">
                  <span className="text-[11px] font-bold text-[#4A90D9] block">المتاح الفعلي للصرف</span>
                  <span className="text-lg sm:text-xl font-extrabold font-mono text-blue-700 block tabular-nums">
                    {available} <span className="text-xs font-sans text-blue-600">{currentItem.unit_of_measure}</span>
                  </span>
                </div>
              </div>

              {/* Filters & Quick Actions Bar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
                {/* Type Filter Buttons */}
                <div className="flex flex-wrap items-center gap-1.5 bg-gray-100 p-1.5 rounded-2xl">
                  <button
                    type="button"
                    onClick={() => setHistoryTypeFilter('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      historyTypeFilter === 'all'
                        ? 'bg-white text-[#1A1A2E] shadow-2xs'
                        : 'text-gray-600 hover:text-black'
                    }`}
                  >
                    كافة الحركات ({itemHistoryTransactions.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryTypeFilter('receipt')}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      historyTypeFilter === 'receipt'
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'text-emerald-800 hover:bg-emerald-50'
                    }`}
                  >
                    <ArrowDownLeft className="w-3.5 h-3.5" />
                    <span>عمليات التوريد والإضافة ({itemHistoryTransactions.filter((t) => t.transaction_type === 'receipt').length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryTypeFilter('issue')}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      historyTypeFilter === 'issue'
                        ? 'bg-rose-600 text-white shadow-2xs'
                        : 'text-rose-800 hover:bg-rose-50'
                    }`}
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    <span>عمليات الصرف والسحب ({itemHistoryTransactions.filter((t) => t.transaction_type === 'issue').length})</span>
                  </button>
                </div>

                {/* Quick Add / Withdraw Actions */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTxItemId(currentItem.id);
                      setTxType('receipt');
                      setTxQty(1);
                      setTxNotes('توريد / إضافة كمية جديدة للرصيد');
                      setShowTxModal(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition-all cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>قيد توريد / إضافة (+)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTxItemId(currentItem.id);
                      setTxType('issue');
                      setTxQty(1);
                      setTxNotes('صرف / سحب كمية من المخزون');
                      setShowTxModal(true);
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-2xs transition-all cursor-pointer"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    <span>قيد صرف / سحب (-)</span>
                  </button>
                </div>
              </div>

              {/* Transactions Table */}
              <div className="border border-gray-200/80 rounded-2xl overflow-hidden bg-white shadow-xs">
                <div className="overflow-x-auto max-h-[420px]">
                  <table className="w-full text-right text-xs">
                    <thead className="bg-gray-50 border-b border-gray-200 text-[#4A4A5A] font-bold sticky top-0 z-10">
                      <tr>
                        <th className="p-3 w-10 text-center">#</th>
                        <th className="p-3">التاريخ والوقت</th>
                        <th className="p-3">نوع الحركة</th>
                        <th className="p-3">الكمية</th>
                        <th className="p-3">المرجع والمستند المرتبط</th>
                        <th className="p-3">البيان والملاحظات</th>
                        <th className="p-3">الموظف المسؤول</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 font-medium">
                      {filteredTxs.map((tx, idx) => {
                        const isReceipt = tx.transaction_type === 'receipt' || tx.transaction_type === 'return';
                        const isIssue = tx.transaction_type === 'issue';

                        return (
                          <tr key={tx.id} className="hover:bg-blue-50/20 transition-colors">
                            <td className="p-3 text-center font-mono font-bold text-gray-400">{idx + 1}</td>
                            <td className="p-3 font-mono text-[11px] text-[#4A4A5A] whitespace-nowrap">
                              {new Date(tx.created_at).toLocaleString('ar-SA')}
                            </td>
                            <td className="p-3 whitespace-nowrap">
                              {tx.transaction_type === 'receipt' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                  <ArrowDownLeft className="w-3 h-3 text-emerald-600" />
                                  <span>توريد / إضافة</span>
                                </span>
                              )}
                              {tx.transaction_type === 'issue' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-200">
                                  <ArrowUpRight className="w-3 h-3 text-rose-600" />
                                  <span>صرف / سحب</span>
                                </span>
                              )}
                              {tx.transaction_type === 'reservation' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200">
                                  <Clock className="w-3 h-3 text-amber-600" />
                                  <span>حجز لتذكرة</span>
                                </span>
                              )}
                              {tx.transaction_type === 'return' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-purple-100 text-purple-800 border border-purple-200">
                                  <RotateCcw className="w-3 h-3 text-purple-600" />
                                  <span>إرجاع رصيد</span>
                                </span>
                              )}
                              {tx.transaction_type === 'adjustment' && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-blue-100 text-blue-800 border border-blue-200">
                                  <span>تسوية وجرد</span>
                                </span>
                              )}
                            </td>
                            <td className="p-3 font-mono font-bold text-sm whitespace-nowrap">
                              <span
                                className={`inline-block px-2.5 py-0.5 rounded-lg ${
                                  isReceipt
                                    ? 'bg-emerald-50 text-emerald-700 font-extrabold'
                                    : isIssue
                                    ? 'bg-rose-50 text-rose-700 font-extrabold'
                                    : 'bg-gray-100 text-[#1A1A2E]'
                                }`}
                              >
                                {isReceipt ? '+' : isIssue ? '-' : ''}
                                {tx.quantity} {currentItem.unit_of_measure}
                              </span>
                            </td>
                            <td className="p-3">
                              {tx.reference_type === 'supply_invoice' && (
                                <div className="space-y-0.5">
                                  <span className="font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded text-[11px] block w-max">
                                    فاتورة: {tx.invoice?.invoice_number || tx.reference_id || 'فاتورة توريد'}
                                  </span>
                                  {tx.invoice?.supplier && (
                                    <span className="text-[10px] text-gray-500 block">
                                      المورد: {tx.invoice.supplier}
                                    </span>
                                  )}
                                </div>
                              )}
                              {tx.reference_type === 'ticket' && (
                                <div className="space-y-0.5">
                                  <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded text-[11px] block w-max">
                                    تذكرة: {tx.ticket?.ticket_number || tx.reference_id || 'صيانة'}
                                  </span>
                                  {tx.ticket?.subject && (
                                    <span className="text-[10px] text-gray-500 block line-clamp-1">
                                      {tx.ticket.subject}
                                    </span>
                                  )}
                                </div>
                              )}
                              {!tx.reference_type && (
                                <span className="text-gray-400 text-xs">— (حركة مباشرة)</span>
                              )}
                            </td>
                            <td className="p-3 text-[#4A4A5A] max-w-xs">{tx.notes || 'حركة قياسية بالمخزون'}</td>
                            <td className="p-3 text-xs font-semibold text-[#1A1A2E] whitespace-nowrap">
                              {tx.user?.full_name || 'مدير النظام'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {filteredTxs.length === 0 && (
                  <div className="p-10 text-center space-y-2">
                    <History className="w-8 h-8 text-gray-300 mx-auto" />
                    <p className="text-xs text-gray-500 font-semibold">
                      لا توجد حركات مسجلة لهذا الصنف ضمن الفلتر المختار.
                    </p>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="flex items-center justify-end pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setSelectedHistoryItem(null)}
                  className="px-6 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#1A1A2E] font-bold text-xs transition-colors cursor-pointer"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* FLOATING SPEED-DIAL ACTION BUTTON (FAB) - للمخزون */}
      {isFabOpen && (
        <div
          className="fixed inset-0 bg-black/20 backdrop-blur-xs z-30 transition-opacity"
          onClick={() => setIsFabOpen(false)}
        />
      )}

      <div className="fixed bottom-24 sm:bottom-28 left-6 sm:left-10 z-40 flex flex-col items-start gap-3">
        {/* Speed Dial Sub-Buttons (تظهر عند فتح الزر الرئيسي - 3 أزرار بألوان مختلفة وتنسيق متناسق) */}
        {isFabOpen && (
          <div className="flex flex-col items-start gap-2.5 mb-1 animate-in fade-in slide-in-from-bottom-5 duration-200">
            {/* 1. فاتورة شراء (Emerald Green) */}
            <button
              type="button"
              onClick={() => {
                resetInvoiceForm();
                setShowSupplyInvoiceModal(true);
                setIsFabOpen(false);
              }}
              className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-lg shadow-emerald-600/35 border border-emerald-400/40 hover:scale-105 active:scale-95 transition-all duration-150 cursor-pointer group"
            >
              <div className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center">
                <FileText className="w-4 h-4 text-white" />
              </div>
              <span>فاتورة شراء</span>
            </button>

            {/* 2. قيد مخزني (Amber Orange) */}
            <button
              type="button"
              onClick={() => {
                setShowTxModal(true);
                setIsFabOpen(false);
              }}
              className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs sm:text-sm shadow-lg shadow-amber-500/35 border border-amber-300/40 hover:scale-105 active:scale-95 transition-all duration-150 cursor-pointer group"
            >
              <div className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center">
                <ArrowDownLeft className="w-4 h-4 text-white" />
              </div>
              <span>قيد مخزني</span>
            </button>

            {/* 3. إضافة صنف جديد (Royal Blue) */}
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setShowAddItemModal(true);
                setIsFabOpen(false);
              }}
              className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-lg shadow-blue-600/35 border border-blue-400/40 hover:scale-105 active:scale-95 transition-all duration-150 cursor-pointer group"
            >
              <div className="w-7 h-7 rounded-xl bg-white/20 flex items-center justify-center">
                <Package className="w-4 h-4 text-white" />
              </div>
              <span>إضافة صنف جديد</span>
            </button>
          </div>
        )}

        {/* Main Toggle FAB Button */}
        <button
          type="button"
          onClick={() => setIsFabOpen(!isFabOpen)}
          className={`flex items-center gap-2.5 px-4 py-3.5 rounded-full text-white font-bold text-xs sm:text-sm shadow-xl transition-all duration-200 cursor-pointer border border-white/40 backdrop-blur-md hover:scale-105 active:scale-95 ${
            isFabOpen
              ? 'bg-rose-600 shadow-rose-600/40'
              : 'bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 shadow-blue-600/40'
          }`}
          title="عمليات المخزون والعمليات السريعة"
        >
          <div
            className={`w-6 h-6 rounded-full bg-white/20 flex items-center justify-center transition-transform duration-300 ${
              isFabOpen ? 'rotate-135' : ''
            }`}
          >
            <Plus className="w-4 h-4 text-white" />
          </div>
          <span className="font-extrabold">{isFabOpen ? 'إغلاق' : 'عمليات المخزون'}</span>
        </button>
      </div>
    </div>
  );
};
