import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Package,
  PackageCheck,
  Award,
  Cpu,
  Layers,
  CheckCircle2,
  AlertTriangle,
  AlertOctagon,
  Boxes,
  Wrench,
  User,
  Users,
  Building2,
  Calendar,
  FileText,
  Search,
  Star,
  Clock,
  Tag,
  Activity,
} from 'lucide-react';
import { db } from '../../data/localDb';
import {
  ActiveFilterChip,
  FilterOptionItem,
  ReportFilterDialogShell,
  ReportPdfExportControl,
  ReportSummaryRow,
  ReportWorkspaceHeader,
  SmartFilterField,
  SummaryCardSpec,
  formatDateArabic,
  getPriorityLabel,
  getStatusLabel,
  getStatusStyle,
  getTicketTechIds,
  sanitizeFileSegment,
} from './ReportShared';

interface ExtraReportProps {
  dbRevision: number;
  currentExporterName: string;
  onBack: () => void;
}

const ROWS_PER_PAGE = 14;

const paginateRows = <T,>(rows: T[]): T[][] => {
  if (rows.length === 0) return [[]];
  const pages: T[][] = [];
  for (let i = 0; i < rows.length; i += ROWS_PER_PAGE) {
    pages.push(rows.slice(i, i + ROWS_PER_PAGE));
  }
  return pages;
};

/* ========================================================================= */
/* REPORT 2: SPARE PARTS & INVENTORY ("قطع الغيار والمخزون")                 */
/* ========================================================================= */
const STOCK_HEALTH_OPTIONS: FilterOptionItem[] = [
  { id: 'all', label: 'الكل', dotClass: 'bg-slate-400' },
  { id: 'available', label: 'متوفر', dotClass: 'bg-emerald-600' },
  { id: 'low', label: 'منخفض', dotClass: 'bg-amber-500' },
  { id: 'out', label: 'نافد الرصيد', dotClass: 'bg-rose-600' },
];

const TRACKING_MODE_OPTIONS: FilterOptionItem[] = [
  { id: 'all', label: 'الكل', dotClass: 'bg-slate-400' },
  { id: 'quantity', label: 'بالكمية', dotClass: 'bg-sky-600' },
  { id: 'serialized', label: 'أرقام تسلسلية', dotClass: 'bg-indigo-600' },
  { id: 'license', label: 'تراخيص', dotClass: 'bg-violet-600' },
];

const ACTIVE_STATE_OPTIONS: FilterOptionItem[] = [
  { id: 'all', label: 'الكل', dotClass: 'bg-slate-400' },
  { id: 'active', label: 'نشط', dotClass: 'bg-emerald-600' },
  { id: 'inactive', label: 'متوقف', dotClass: 'bg-rose-600' },
];

export const InventoryReportWorkspace: React.FC<ExtraReportProps> = ({
  dbRevision,
  currentExporterName,
  onBack,
}) => {
  const [filterCategoryId, setFilterCategoryId] = useState('all');
  const [filterStockHealth, setFilterStockHealth] = useState('all');
  const [filterTrackingMode, setFilterTrackingMode] = useState('all');
  const [filterActiveState, setFilterActiveState] = useState('all');
  const [searchKeyword, setSearchKeyword] = useState('');

  const [showFiltersDialog, setShowFiltersDialog] = useState(false);
  const [draftCategoryId, setDraftCategoryId] = useState('all');
  const [draftStockHealth, setDraftStockHealth] = useState('all');
  const [draftTrackingMode, setDraftTrackingMode] = useState('all');
  const [draftActiveState, setDraftActiveState] = useState('all');
  const [draftKeyword, setDraftKeyword] = useState('');
  const [openDropdownKey, setOpenDropdownKey] = useState<string | null>(null);

  const [exportStatus, setExportStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const pdfPagesContainerRef = useRef<HTMLDivElement>(null);

  const items = useMemo(() => db.getInventoryItems(), [dbRevision]);
  const categories = useMemo(() => db.getInventoryCategories(), [dbRevision]);

  const categoryOptions = useMemo<FilterOptionItem[]>(
    () => [
      { id: 'all', label: 'الكل' },
      ...categories.map((c) => ({ id: c.id, label: c.name_ar })),
    ],
    [categories]
  );

  const getStockHealth = (onHand: number, minStock: number) => {
    if (onHand <= 0) return 'out';
    if (onHand <= minStock) return 'low';
    return 'available';
  };

  const getHealthLabel = (health: string) => {
    if (health === 'out') return 'نافد الرصيد';
    if (health === 'low') return 'منخفض';
    return 'متوفر';
  };

  const getHealthStyle = (health: string) => {
    if (health === 'out') return 'text-rose-700';
    if (health === 'low') return 'text-amber-700';
    return 'text-emerald-700';
  };

  const getTrackingLabel = (mode: string) => {
    if (mode === 'serialized') return 'أرقام تسلسلية';
    if (mode === 'license') return 'تراخيص';
    return 'بالكمية';
  };

  const filterFn = (
    catId: string,
    health: string,
    tracking: string,
    activeState: string,
    keyword: string
  ) => {
    const q = keyword.trim().toLowerCase();
    return items.filter((item) => {
      const onHand = item.balance?.onHand ?? 0;
      const itemHealth = getStockHealth(onHand, item.minimum_stock);
      if (catId !== 'all' && item.category_id !== catId) return false;
      if (health !== 'all' && itemHealth !== health) return false;
      if (tracking !== 'all' && item.tracking_mode !== tracking) return false;
      if (activeState === 'active' && !item.is_active) return false;
      if (activeState === 'inactive' && item.is_active) return false;
      if (q) {
        const hay = `${item.name_ar} ${item.sku} ${item.manufacturer || ''} ${item.model || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  };

  const filteredItems = useMemo(
    () =>
      filterFn(
        filterCategoryId,
        filterStockHealth,
        filterTrackingMode,
        filterActiveState,
        searchKeyword
      ).sort((a, b) => a.name_ar.localeCompare(b.name_ar, 'ar')),
    [items, filterCategoryId, filterStockHealth, filterTrackingMode, filterActiveState, searchKeyword]
  );

  const draftMatchedCount = useMemo(
    () =>
      filterFn(
        draftCategoryId,
        draftStockHealth,
        draftTrackingMode,
        draftActiveState,
        draftKeyword
      ).length,
    [items, draftCategoryId, draftStockHealth, draftTrackingMode, draftActiveState, draftKeyword]
  );

  const activeFiltersSummary = useMemo<ActiveFilterChip[]>(() => {
    const list: ActiveFilterChip[] = [];
    if (filterCategoryId !== 'all') {
      const cat = categories.find((c) => c.id === filterCategoryId);
      if (cat) list.push({ key: 'category', label: 'التصنيف', value: cat.name_ar });
    }
    if (filterStockHealth !== 'all') {
      list.push({
        key: 'health',
        label: 'حالة المخزون',
        value: getHealthLabel(filterStockHealth),
      });
    }
    if (filterTrackingMode !== 'all') {
      list.push({
        key: 'tracking',
        label: 'التتبع',
        value: getTrackingLabel(filterTrackingMode),
      });
    }
    if (filterActiveState !== 'all') {
      list.push({
        key: 'active',
        label: 'الحالة',
        value: filterActiveState === 'active' ? 'نشط' : 'متوقف',
      });
    }
    if (searchKeyword.trim()) {
      list.push({ key: 'keyword', label: 'بحث', value: searchKeyword.trim() });
    }
    return list;
  }, [
    filterCategoryId,
    filterStockHealth,
    filterTrackingMode,
    filterActiveState,
    searchKeyword,
    categories,
  ]);

  const hasActiveFilters = activeFiltersSummary.length > 0;

  const resetFilters = () => {
    setFilterCategoryId('all');
    setFilterStockHealth('all');
    setFilterTrackingMode('all');
    setFilterActiveState('all');
    setSearchKeyword('');
  };

  const clearSingleFilter = (key: string) => {
    if (key === 'category') setFilterCategoryId('all');
    else if (key === 'health') setFilterStockHealth('all');
    else if (key === 'tracking') setFilterTrackingMode('all');
    else if (key === 'active') setFilterActiveState('all');
    else if (key === 'keyword') setSearchKeyword('');
  };

  const openFiltersDialog = () => {
    setDraftCategoryId(filterCategoryId);
    setDraftStockHealth(filterStockHealth);
    setDraftTrackingMode(filterTrackingMode);
    setDraftActiveState(filterActiveState);
    setDraftKeyword(searchKeyword);
    setOpenDropdownKey(null);
    setShowFiltersDialog(true);
  };

  const resetDraftFilters = () => {
    setDraftCategoryId('all');
    setDraftStockHealth('all');
    setDraftTrackingMode('all');
    setDraftActiveState('all');
    setDraftKeyword('');
    setOpenDropdownKey(null);
  };

  const applyDraftFilters = () => {
    setFilterCategoryId(draftCategoryId);
    setFilterStockHealth(draftStockHealth);
    setFilterTrackingMode(draftTrackingMode);
    setFilterActiveState(draftActiveState);
    setSearchKeyword(draftKeyword);
    setOpenDropdownKey(null);
    setShowFiltersDialog(false);
  };

  useEffect(() => {
    if (!showFiltersDialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (openDropdownKey) setOpenDropdownKey(null);
        else setShowFiltersDialog(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showFiltersDialog, openDropdownKey]);

  const stats = useMemo(() => {
    const totalItems = filteredItems.length;
    const totalOnHand = filteredItems.reduce((s, i) => s + (i.balance?.onHand ?? 0), 0);
    const lowCount = filteredItems.filter((i) => {
      const qty = i.balance?.onHand ?? 0;
      return qty > 0 && qty <= i.minimum_stock;
    }).length;
    const outCount = filteredItems.filter((i) => (i.balance?.onHand ?? 0) <= 0).length;
    return { totalItems, totalOnHand, lowCount, outCount };
  }, [filteredItems]);

  const summaryCards: SummaryCardSpec[] = [
    {
      key: 'total',
      label: 'إجمالي الأصناف',
      mobileLabel: 'الأصناف',
      value: stats.totalItems,
      gradientClass: 'from-white to-[#DCE6F5]',
      borderClass: 'border-slate-200/90',
      labelColorClass: 'text-slate-800',
      valueColorClass: 'text-[#0F172A]',
      iconColorClass: 'text-slate-500',
      icon: Package,
    },
    {
      key: 'qty',
      label: 'إجمالي الكميات',
      mobileLabel: 'الكميات',
      value: stats.totalOnHand,
      gradientClass: 'from-white to-[#D1FAE5]',
      borderClass: 'border-emerald-200/90',
      labelColorClass: 'text-emerald-900',
      valueColorClass: 'text-emerald-700',
      iconColorClass: 'text-emerald-500',
      icon: Boxes,
    },
    {
      key: 'low',
      label: 'مخزون منخفض',
      mobileLabel: 'منخفض',
      value: stats.lowCount,
      gradientClass: 'from-white to-[#FEF3C7]',
      borderClass: 'border-amber-200/90',
      labelColorClass: 'text-amber-900',
      valueColorClass: 'text-amber-700',
      iconColorClass: 'text-amber-500',
      icon: AlertTriangle,
    },
    {
      key: 'out',
      label: 'نافد الرصيد',
      mobileLabel: 'نافد',
      value: stats.outCount,
      gradientClass: 'from-white to-[#FFE4E6]',
      borderClass: 'border-rose-200/90',
      labelColorClass: 'text-rose-900',
      valueColorClass: 'text-rose-700',
      iconColorClass: 'text-rose-500',
      icon: AlertOctagon,
    },
  ];

  const smartPdfFileName = useMemo(() => {
    const base = 'تقرير_قطع_الغيار_والمخزون';
    if (activeFiltersSummary.length === 0) return `${base}.pdf`;
    const parts = activeFiltersSummary.map((f) => sanitizeFileSegment(`${f.label}-${f.value}`));
    return `${base}_${parts.join('_')}.pdf`;
  }, [activeFiltersSummary]);

  const paginatedPages = useMemo(() => paginateRows(filteredItems), [filteredItems]);

  return (
    <div className="space-y-4 sm:space-y-5 pb-36 sm:pb-28 relative">
      <ReportWorkspaceHeader
        title="قطع الغيار والمخزون"
        subtitle="جرد مباشر لأرصدة قطع الغيار والمخزون والحد الأدنى مع الحفظ بصيغة PDF"
        onBack={onBack}
        hasActiveFilters={hasActiveFilters}
        activeFiltersSummary={activeFiltersSummary}
        onResetFilters={resetFilters}
        onClearSingleFilter={clearSingleFilter}
        onOpenFiltersDialog={openFiltersDialog}
        exportStatus={exportStatus}
        onDismissExportStatus={() => setExportStatus(null)}
      />

      <ReportSummaryRow cards={summaryCards} />

      <section
        aria-label="نتائج جرد المخزون"
        className="bg-white/95 rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs"
      >
        <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F172A]">
            <Package className="w-4 h-4 text-emerald-600" />
            <span>قائمة قطع الغيار والأرصدة المخزنية</span>
          </div>
          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            {filteredItems.length} صنف
          </span>
        </div>

        {filteredItems.length === 0 ? (
          <div className="p-10 text-center space-y-2.5">
            <p className="text-sm font-extrabold text-[#0F172A]">لا توجد أصناف مطابقة لمعايير البحث</p>
            <p className="text-xs text-slate-500">جرّب تعديل الفلاتر أو إعادة ضبطها لعرض كافة الأصناف.</p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                عرض جميع الأصناف
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto bg-slate-50/70 px-2.5 py-1.5">
              <table className="w-full text-right border-separate border-spacing-y-1.5 text-[11px]">
                <thead>
                  <tr className="text-slate-600">
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">#</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">الكود (SKU)</th>
                    <th className="py-1.5 px-3 font-bold">اسم الصنف والمواصفات</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">التصنيف</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">الوحدة</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">المتوفر</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">المحجوز</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">الحد الأدنى</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item, idx) => {
                    const onHand = item.balance?.onHand ?? 0;
                    const reserved = item.balance?.reserved ?? 0;
                    const health = getStockHealth(onHand, item.minimum_stock);
                    return (
                      <tr key={item.id} className="bg-white hover:bg-emerald-50/35 shadow-2xs transition-colors">
                        <td className="py-1.5 px-2.5 font-mono tabular-nums text-slate-400 border-y border-r border-slate-200/80 rounded-r-xl">
                          {idx + 1}
                        </td>
                        <td className="py-1.5 px-2.5 font-mono tabular-nums font-bold text-[#0F172A] whitespace-nowrap border-y border-slate-200/80">
                          {item.sku}
                        </td>
                        <td className="py-1.5 px-3 max-w-[260px] border-y border-slate-200/80">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="font-bold text-[#0F172A] truncate">{item.name_ar}</span>
                            {(item.manufacturer || item.model) && (
                              <span className="text-[10px] text-slate-400 truncate shrink-0 max-w-[110px]">
                                · {[item.manufacturer, item.model].filter(Boolean).join(' ')}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-1.5 px-2.5 text-slate-700 whitespace-nowrap border-y border-slate-200/80">
                          {item.category?.name_ar || 'عام'}
                        </td>
                        <td className="py-1.5 px-2.5 text-slate-600 whitespace-nowrap border-y border-slate-200/80">
                          {item.unit_of_measure}
                        </td>
                        <td className="py-1.5 px-2.5 font-mono tabular-nums font-extrabold text-[#0F172A] whitespace-nowrap border-y border-slate-200/80">
                          {onHand}
                        </td>
                        <td className="py-1.5 px-2.5 font-mono tabular-nums text-slate-600 whitespace-nowrap border-y border-slate-200/80">
                          {reserved}
                        </td>
                        <td className="py-1.5 px-2.5 font-mono tabular-nums text-slate-500 whitespace-nowrap border-y border-slate-200/80">
                          {item.minimum_stock}
                        </td>
                        <td
                          className={`py-1.5 px-2.5 font-bold whitespace-nowrap border-y border-l border-slate-200/80 rounded-l-xl ${getHealthStyle(
                            health
                          )}`}
                        >
                          {getHealthLabel(health)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="md:hidden p-2.5 space-y-2 bg-slate-50/70">
              {filteredItems.map((item) => {
                const onHand = item.balance?.onHand ?? 0;
                const reserved = item.balance?.reserved ?? 0;
                const health = getStockHealth(onHand, item.minimum_stock);
                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-xl border border-slate-200/80 px-3.5 py-2 space-y-1 shadow-2xs"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] leading-tight">
                      <span className="font-mono tabular-nums font-bold text-[#0F172A]">{item.sku}</span>
                      <span className={`font-bold ${getHealthStyle(health)}`}>
                        {getHealthLabel(health)}
                      </span>
                    </div>
                    <div className="text-xs font-extrabold text-[#0F172A] truncate leading-snug">
                      {item.name_ar}
                    </div>
                    <div className="text-[10.5px] text-slate-600 flex items-center justify-between gap-2 leading-tight">
                      <span className="truncate">{item.category?.name_ar || 'عام'}</span>
                      <span className="font-mono tabular-nums font-bold text-[#0F172A] shrink-0">
                        المتوفر: {onHand} · محجوز: {reserved} · حد: {item.minimum_stock}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      <ReportFilterDialogShell
        isOpen={showFiltersDialog}
        title="تصفية تقرير قطع الغيار والمخزون"
        subtitle="حدد معايير جرد الأصناف المخزنية وحالتها"
        matchedCount={draftMatchedCount}
        onClose={() => {
          setOpenDropdownKey(null);
          setShowFiltersDialog(false);
        }}
        onResetDraft={resetDraftFilters}
        onApply={applyDraftFilters}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SmartFilterField
            id="inv-filter-category"
            label="التصنيف"
            icon={<Layers className="w-3.5 h-3.5 text-slate-400" />}
            value={draftCategoryId}
            onChange={setDraftCategoryId}
            options={categoryOptions}
            isOpen={openDropdownKey === 'cat'}
            onToggleOpen={() => setOpenDropdownKey((p) => (p === 'cat' ? null : 'cat'))}
            onClose={() => setOpenDropdownKey(null)}
          />

          <SmartFilterField
            id="inv-filter-health"
            label="حالة المخزون"
            icon={<AlertTriangle className="w-3.5 h-3.5 text-slate-400" />}
            value={draftStockHealth}
            onChange={setDraftStockHealth}
            options={STOCK_HEALTH_OPTIONS}
            isOpen={openDropdownKey === 'health'}
            onToggleOpen={() => setOpenDropdownKey((p) => (p === 'health' ? null : 'health'))}
            onClose={() => setOpenDropdownKey(null)}
          />

          <SmartFilterField
            id="inv-filter-tracking"
            label="نمط التتبع"
            icon={<Tag className="w-3.5 h-3.5 text-slate-400" />}
            value={draftTrackingMode}
            onChange={setDraftTrackingMode}
            options={TRACKING_MODE_OPTIONS}
            isOpen={openDropdownKey === 'tracking'}
            onToggleOpen={() => setOpenDropdownKey((p) => (p === 'tracking' ? null : 'tracking'))}
            onClose={() => setOpenDropdownKey(null)}
          />

          <SmartFilterField
            id="inv-filter-active"
            label="حالة التفعيل"
            icon={<CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />}
            value={draftActiveState}
            onChange={setDraftActiveState}
            options={ACTIVE_STATE_OPTIONS}
            isOpen={openDropdownKey === 'active'}
            onToggleOpen={() => setOpenDropdownKey((p) => (p === 'active' ? null : 'active'))}
            onClose={() => setOpenDropdownKey(null)}
          />
        </div>

        <div className="pt-2 border-t border-slate-100 space-y-1.5">
          <label htmlFor="inv-filter-search" className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
            <Search className="w-3.5 h-3.5 text-slate-400" />
            <span>بحث بالاسم أو الرمز (SKU) أو الموديل</span>
          </label>
          <input
            id="inv-filter-search"
            type="text"
            value={draftKeyword}
            onChange={(e) => setDraftKeyword(e.target.value)}
            placeholder="مثال: SSD أو RAM أو SKU..."
            className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4A90D9] focus:bg-white"
          />
        </div>
      </ReportFilterDialogShell>

      <ReportPdfExportControl
        disabled={filteredItems.length === 0}
        recordCount={filteredItems.length}
        smartPdfFileName={smartPdfFileName}
        pdfPagesContainerRef={pdfPagesContainerRef}
        onStatusChange={setExportStatus}
      />

      {/* Off-screen A4 Pages */}
      <div
        ref={pdfPagesContainerRef}
        aria-hidden="true"
        className="fixed -left-[10000px] top-0 pointer-events-none select-none"
      >
        {paginatedPages.map((pageRows, pageIdx) => (
          <div
            key={pageIdx}
            data-pdf-page="true"
            dir="rtl"
            className="w-[794px] h-[1123px] bg-white text-slate-900 p-8 flex flex-col justify-between font-sans"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b-2 border-slate-800">
                <div>
                  <p className="text-[11px] font-bold text-slate-600">
                    المحكمة العليا — الإدارة العامة لتقنية المعلومات
                  </p>
                  <h1 className="text-lg font-extrabold text-slate-900 mt-0.5">
                    تقرير قطع الغيار والمخزون
                  </h1>
                </div>
                <div className="text-left text-[11px] text-slate-600 space-y-0.5">
                  <div>
                    تاريخ الإصدار:{' '}
                    <span className="font-mono font-bold text-slate-900">
                      {new Date().toLocaleDateString('ar-SA')}
                    </span>
                  </div>
                  <div>
                    أعدّه: <span className="font-bold text-slate-900">{currentExporterName}</span>
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-extrabold text-slate-800">معايير الاستعلام:</span>
                {activeFiltersSummary.length === 0 ? (
                  <span className="text-slate-600">كافة قطع الغيار والأصناف المخزنية (بدون فلاتر)</span>
                ) : (
                  activeFiltersSummary.map((f) => (
                    <span key={f.key} className="text-slate-700">
                      <span className="font-bold">{f.label}:</span> {f.value}
                    </span>
                  ))
                )}
              </div>

              {pageIdx === 0 && (
                <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
                  <div className="p-2 rounded-lg border border-slate-200 bg-slate-50">
                    <span className="text-slate-500 block">إجمالي الأصناف</span>
                    <span className="text-sm font-extrabold font-mono text-slate-900">
                      {stats.totalItems}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg border border-slate-200 bg-slate-50">
                    <span className="text-slate-500 block">إجمالي الكميات</span>
                    <span className="text-sm font-extrabold font-mono text-emerald-700">
                      {stats.totalOnHand}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg border border-slate-200 bg-slate-50">
                    <span className="text-slate-500 block">مخزون منخفض</span>
                    <span className="text-sm font-extrabold font-mono text-amber-700">
                      {stats.lowCount}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg border border-slate-200 bg-slate-50">
                    <span className="text-slate-500 block">نافد الرصيد</span>
                    <span className="text-sm font-extrabold font-mono text-rose-700">
                      {stats.outCount}
                    </span>
                  </div>
                </div>
              )}

              <table className="w-full text-right border-collapse text-[10px] border border-slate-300">
                <thead>
                  <tr className="bg-slate-800 text-white">
                    <th className="py-2 px-2 border border-slate-700">#</th>
                    <th className="py-2 px-2 border border-slate-700">الكود</th>
                    <th className="py-2 px-2 border border-slate-700">اسم الصنف</th>
                    <th className="py-2 px-2 border border-slate-700">التصنيف</th>
                    <th className="py-2 px-2 border border-slate-700">المتوفر</th>
                    <th className="py-2 px-2 border border-slate-700">المحجوز</th>
                    <th className="py-2 px-2 border border-slate-700">الحد الأدنى</th>
                    <th className="py-2 px-2 border border-slate-700">الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((item, rowIdx) => {
                    const globalIdx = pageIdx * ROWS_PER_PAGE + rowIdx + 1;
                    const onHand = item.balance?.onHand ?? 0;
                    const reserved = item.balance?.reserved ?? 0;
                    const health = getStockHealth(onHand, item.minimum_stock);
                    return (
                      <tr key={item.id} className={rowIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                        <td className="py-2 px-2 border border-slate-200 font-mono">{globalIdx}</td>
                        <td className="py-2 px-2 border border-slate-200 font-mono font-bold whitespace-nowrap">
                          {item.sku}
                        </td>
                        <td className="py-2 px-2 border border-slate-200 font-bold">{item.name_ar}</td>
                        <td className="py-2 px-2 border border-slate-200">
                          {item.category?.name_ar || 'عام'}
                        </td>
                        <td className="py-2 px-2 border border-slate-200 font-mono font-bold">
                          {onHand}
                        </td>
                        <td className="py-2 px-2 border border-slate-200 font-mono">{reserved}</td>
                        <td className="py-2 px-2 border border-slate-200 font-mono">
                          {item.minimum_stock}
                        </td>
                        <td className="py-2 px-2 border border-slate-200 font-bold whitespace-nowrap">
                          {getHealthLabel(health)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
              <span>نظام إدارة الأصول والدعم الفني — تقرير قطع الغيار والمخزون</span>
              <span className="font-mono">
                صفحة {pageIdx + 1} من {paginatedPages.length}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ========================================================================= */
/* REPORT 3: SPARE PARTS DISPENSING OPERATIONS ("عمليات صرف قطع الغيار")     */
/* ========================================================================= */
interface DispenseRow {
  id: string;
  itemId: string;
  itemName: string;
  itemSku: string;
  quantity: number;
  sourceKind: 'ticket_issue' | 'direct_issue' | 'approved_reserved';
  sourceLabel: string;
  ticketNumber: string;
  assetLabel: string;
  recipientName: string;
  unitId: string;
  unitName: string;
  actorId: string;
  actorName: string;
  timestamp: number;
}

const DISPENSE_TYPE_OPTIONS: FilterOptionItem[] = [
  { id: 'all', label: 'الكل', dotClass: 'bg-slate-400' },
  { id: 'ticket_issue', label: 'صرف فعلي لتذكرة', dotClass: 'bg-emerald-600' },
  { id: 'approved_reserved', label: 'معتمد للصرف', dotClass: 'bg-sky-600' },
  { id: 'direct_issue', label: 'صرف مباشر من المخزن', dotClass: 'bg-amber-500' },
];

export const PartsDispenseReportWorkspace: React.FC<ExtraReportProps> = ({
  dbRevision,
  currentExporterName,
  onBack,
}) => {
  const [filterItemId, setFilterItemId] = useState('all');
  const [filterDispenseType, setFilterDispenseType] = useState('all');
  const [filterEngineerId, setFilterEngineerId] = useState('all');
  const [filterUnitId, setFilterUnitId] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [showFiltersDialog, setShowFiltersDialog] = useState(false);
  const [draftItemId, setDraftItemId] = useState('all');
  const [draftDispenseType, setDraftDispenseType] = useState('all');
  const [draftEngineerId, setDraftEngineerId] = useState('all');
  const [draftUnitId, setDraftUnitId] = useState('all');
  const [draftDateFrom, setDraftDateFrom] = useState('');
  const [draftDateTo, setDraftDateTo] = useState('');
  const [openDropdownKey, setOpenDropdownKey] = useState<string | null>(null);

  const [exportStatus, setExportStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const pdfPagesContainerRef = useRef<HTMLDivElement>(null);

  const items = useMemo(() => db.getInventoryItems(), [dbRevision]);
  const transactions = useMemo(() => db.getTransactions(), [dbRevision]);
  const partRequests = useMemo(() => db.getTicketPartRequests(), [dbRevision]);
  const tickets = useMemo(() => db.getTickets(), [dbRevision]);
  const employees = useMemo(() => db.getEmployees(), [dbRevision]);
  const orgUnits = useMemo(() => db.getOrgUnits(), [dbRevision]);

  const engineersList = useMemo(() => {
    return employees.filter((emp) => {
      const role = emp.user?.role;
      const pos = emp.position?.name?.toLowerCase() || '';
      return (
        role === 'network_engineer' ||
        role === 'support_engineer' ||
        pos.includes('مهندس') ||
        pos.includes('فني') ||
        pos.includes('صيانة') ||
        pos.includes('دعم')
      );
    });
  }, [employees]);

  const allDispenseRows = useMemo<DispenseRow[]>(() => {
    const rows: DispenseRow[] = [];

    // 1. Actual 'issue' transactions from warehouse
    transactions
      .filter((tx) => tx.transaction_type === 'issue')
      .forEach((tx) => {
        const linkedTicket = tx.reference_type === 'ticket' && tx.reference_id
          ? tickets.find((t) => t.id === tx.reference_id)
          : undefined;
        const assetOwnerEmp = linkedTicket?.asset?.assigned_employee_id
          ? employees.find((e) => e.id === linkedTicket.asset!.assigned_employee_id)
          : undefined;
        const unitId =
          linkedTicket?.asset?.organizational_unit_id ||
          assetOwnerEmp?.organizational_unit_id ||
          linkedTicket?.requester?.organizational_unit_id ||
          tx.user?.organizational_unit_id ||
          '';
        const unitName = orgUnits.find((u) => u.id === unitId)?.name || 'غير محدد';
        const recipientName =
          assetOwnerEmp?.full_name ||
          linkedTicket?.requester?.full_name ||
          tx.user?.full_name ||
          'غير محدد';
        const leaderTech = linkedTicket?.technician;
        const actorEmp =
          leaderTech ||
          employees.find((e) => e.id === tx.created_by || e.user?.id === tx.created_by) ||
          tx.user;

        rows.push({
          id: `tx-${tx.id}`,
          itemId: tx.item_id,
          itemName: tx.item?.name_ar || 'صنف غير معروف',
          itemSku: tx.item?.sku || '—',
          quantity: tx.quantity,
          sourceKind: linkedTicket ? 'ticket_issue' : 'direct_issue',
          sourceLabel: linkedTicket ? 'مصروف فعلياً' : 'صرف مباشر',
          ticketNumber: linkedTicket ? linkedTicket.ticket_number : 'مباشر من المخزن',
          assetLabel: linkedTicket?.asset
            ? `${linkedTicket.asset.display_name} (${linkedTicket.asset.asset_tag})`
            : '—',
          recipientName,
          unitId,
          unitName,
          actorId: actorEmp?.id || tx.created_by || '',
          actorName: actorEmp?.full_name || 'غير محدد',
          timestamp: tx.created_at,
        });
      });

    // 2. Approved ticket part requests with remaining unissued quantity
    partRequests
      .filter((pr) => pr.status === 'approved' || pr.status === 'partially_approved')
      .forEach((pr) => {
        const linkedTicket = tickets.find((t) => t.id === pr.ticket_id);
        const assetOwnerEmp = linkedTicket?.asset?.assigned_employee_id
          ? employees.find((e) => e.id === linkedTicket.asset!.assigned_employee_id)
          : undefined;
        const unitId =
          linkedTicket?.asset?.organizational_unit_id ||
          assetOwnerEmp?.organizational_unit_id ||
          linkedTicket?.requester?.organizational_unit_id ||
          '';
        const unitName = orgUnits.find((u) => u.id === unitId)?.name || 'غير محدد';
        const recipientName =
          assetOwnerEmp?.full_name ||
          linkedTicket?.requester?.full_name ||
          'غير محدد';
        const requesterEmp =
          employees.find((e) => e.id === pr.requested_by || e.user?.id === pr.requested_by) ||
          linkedTicket?.technician;

        (pr.lines || []).forEach((line) => {
          const approvedQty = line.quantity_approved ?? 0;
          const remaining = Math.max(0, approvedQty - (line.quantity_issued || 0));
          if (remaining > 0) {
            const invItem = items.find((i) => i.id === line.inventory_item_id);
            rows.push({
              id: `pr-${pr.id}-${line.id}`,
              itemId: line.inventory_item_id,
              itemName: invItem?.name_ar || 'قطعة غيار',
              itemSku: invItem?.sku || '—',
              quantity: remaining,
              sourceKind: 'approved_reserved',
              sourceLabel: 'معتمد للصرف',
              ticketNumber: linkedTicket?.ticket_number || 'تذكرة صيانة',
              assetLabel: linkedTicket?.asset
                ? `${linkedTicket.asset.display_name} (${linkedTicket.asset.asset_tag})`
                : '—',
              recipientName,
              unitId,
              unitName,
              actorId: requesterEmp?.id || pr.requested_by || '',
              actorName: requesterEmp?.full_name || 'غير محدد',
              timestamp: pr.reviewed_at || pr.submitted_at,
            });
          }
        });
      });

    return rows.sort((a, b) => b.timestamp - a.timestamp);
  }, [transactions, partRequests, tickets, items, employees, orgUnits]);

  const filterRows = (
    itemId: string,
    dType: string,
    engId: string,
    unitId: string,
    from: string,
    to: string
  ) => {
    const fromMs = from ? new Date(`${from}T00:00:00`).getTime() : null;
    const toMs = to ? new Date(`${to}T23:59:59.999`).getTime() : null;

    let unitSet: Set<string> | null = null;
    if (unitId !== 'all') {
      unitSet = new Set<string>([unitId]);
      let added = true;
      while (added) {
        added = false;
        for (const u of orgUnits) {
          if (!unitSet.has(u.id) && u.parent_unit_id && unitSet.has(u.parent_unit_id)) {
            unitSet.add(u.id);
            added = true;
          }
        }
      }
    }

    return allDispenseRows.filter((row) => {
      if (itemId !== 'all' && row.itemId !== itemId) return false;
      if (dType !== 'all' && row.sourceKind !== dType) return false;
      if (engId !== 'all' && row.actorId !== engId) return false;
      if (unitSet && (!row.unitId || !unitSet.has(row.unitId))) return false;
      if (fromMs !== null && row.timestamp < fromMs) return false;
      if (toMs !== null && row.timestamp > toMs) return false;
      return true;
    });
  };

  const filteredRows = useMemo(
    () =>
      filterRows(
        filterItemId,
        filterDispenseType,
        filterEngineerId,
        filterUnitId,
        dateFrom,
        dateTo
      ),
    [allDispenseRows, filterItemId, filterDispenseType, filterEngineerId, filterUnitId, dateFrom, dateTo]
  );

  const draftMatchedCount = useMemo(
    () =>
      filterRows(
        draftItemId,
        draftDispenseType,
        draftEngineerId,
        draftUnitId,
        draftDateFrom,
        draftDateTo
      ).length,
    [allDispenseRows, draftItemId, draftDispenseType, draftEngineerId, draftUnitId, draftDateFrom, draftDateTo]
  );

  const itemOptions = useMemo<FilterOptionItem[]>(
    () => [
      { id: 'all', label: 'الكل' },
      ...items.map((i) => ({ id: i.id, label: i.name_ar, sublabel: i.sku })),
    ],
    [items]
  );

  const engineerOptions = useMemo<FilterOptionItem[]>(
    () => [
      { id: 'all', label: 'الكل' },
      ...engineersList.map((e) => ({ id: e.id, label: e.full_name })),
    ],
    [engineersList]
  );

  const orgUnitOptions = useMemo<FilterOptionItem[]>(
    () => [
      { id: 'all', label: 'الكل' },
      ...orgUnits.map((u) => ({ id: u.id, label: u.name })),
    ],
    [orgUnits]
  );

  const activeFiltersSummary = useMemo<ActiveFilterChip[]>(() => {
    const list: ActiveFilterChip[] = [];
    if (filterItemId !== 'all') {
      const it = items.find((i) => i.id === filterItemId);
      if (it) list.push({ key: 'item', label: 'الصنف', value: it.name_ar });
    }
    if (filterDispenseType !== 'all') {
      const opt = DISPENSE_TYPE_OPTIONS.find((o) => o.id === filterDispenseType);
      if (opt) list.push({ key: 'type', label: 'النوع', value: opt.label });
    }
    if (filterEngineerId !== 'all') {
      const eng = employees.find((e) => e.id === filterEngineerId);
      if (eng) list.push({ key: 'engineer', label: 'المهندس', value: eng.full_name });
    }
    if (filterUnitId !== 'all') {
      const u = orgUnits.find((x) => x.id === filterUnitId);
      if (u) list.push({ key: 'unit', label: 'الإدارة', value: u.name });
    }
    if (dateFrom && dateTo) {
      list.push({ key: 'period', label: 'الفترة', value: `من ${dateFrom} إلى ${dateTo}` });
    } else if (dateFrom) {
      list.push({ key: 'from', label: 'من', value: dateFrom });
    } else if (dateTo) {
      list.push({ key: 'to', label: 'إلى', value: dateTo });
    }
    return list;
  }, [
    filterItemId,
    filterDispenseType,
    filterEngineerId,
    filterUnitId,
    dateFrom,
    dateTo,
    items,
    employees,
    orgUnits,
  ]);

  const hasActiveFilters = activeFiltersSummary.length > 0;

  const resetFilters = () => {
    setFilterItemId('all');
    setFilterDispenseType('all');
    setFilterEngineerId('all');
    setFilterUnitId('all');
    setDateFrom('');
    setDateTo('');
  };

  const clearSingleFilter = (key: string) => {
    if (key === 'item') setFilterItemId('all');
    else if (key === 'type') setFilterDispenseType('all');
    else if (key === 'engineer') setFilterEngineerId('all');
    else if (key === 'unit') setFilterUnitId('all');
    else if (key === 'period') {
      setDateFrom('');
      setDateTo('');
    } else if (key === 'from') setDateFrom('');
    else if (key === 'to') setDateTo('');
  };

  const openFiltersDialog = () => {
    setDraftItemId(filterItemId);
    setDraftDispenseType(filterDispenseType);
    setDraftEngineerId(filterEngineerId);
    setDraftUnitId(filterUnitId);
    setDraftDateFrom(dateFrom);
    setDraftDateTo(dateTo);
    setOpenDropdownKey(null);
    setShowFiltersDialog(true);
  };

  const resetDraftFilters = () => {
    setDraftItemId('all');
    setDraftDispenseType('all');
    setDraftEngineerId('all');
    setDraftUnitId('all');
    setDraftDateFrom('');
    setDraftDateTo('');
    setOpenDropdownKey(null);
  };

  const applyDraftFilters = () => {
    setFilterItemId(draftItemId);
    setFilterDispenseType(draftDispenseType);
    setFilterEngineerId(draftEngineerId);
    setFilterUnitId(draftUnitId);
    setDateFrom(draftDateFrom);
    setDateTo(draftDateTo);
    setOpenDropdownKey(null);
    setShowFiltersDialog(false);
  };

  useEffect(() => {
    if (!showFiltersDialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (openDropdownKey) setOpenDropdownKey(null);
        else setShowFiltersDialog(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showFiltersDialog, openDropdownKey]);

  const stats = useMemo(() => {
    const totalOps = filteredRows.length;
    const totalQty = filteredRows.reduce((s, r) => s + r.quantity, 0);
    const ticketOps = filteredRows.filter((r) => r.sourceKind === 'ticket_issue').length;
    const approvedOrDirect = filteredRows.filter((r) => r.sourceKind !== 'ticket_issue').length;
    return { totalOps, totalQty, ticketOps, approvedOrDirect };
  }, [filteredRows]);

  const summaryCards: SummaryCardSpec[] = [
    {
      key: 'ops',
      label: 'إجمالي العمليات',
      mobileLabel: 'العمليات',
      value: stats.totalOps,
      gradientClass: 'from-white to-[#DCE6F5]',
      borderClass: 'border-slate-200/90',
      labelColorClass: 'text-slate-800',
      valueColorClass: 'text-[#0F172A]',
      iconColorClass: 'text-slate-500',
      icon: PackageCheck,
    },
    {
      key: 'qty',
      label: 'الكميات المصروفة',
      mobileLabel: 'الكميات',
      value: stats.totalQty,
      gradientClass: 'from-white to-[#FEF3C7]',
      borderClass: 'border-amber-200/90',
      labelColorClass: 'text-amber-900',
      valueColorClass: 'text-amber-700',
      iconColorClass: 'text-amber-500',
      icon: Boxes,
    },
    {
      key: 'ticket_ops',
      label: 'صرف للتذاكر',
      mobileLabel: 'تذاكر',
      value: stats.ticketOps,
      gradientClass: 'from-white to-[#D1FAE5]',
      borderClass: 'border-emerald-200/90',
      labelColorClass: 'text-emerald-900',
      valueColorClass: 'text-emerald-700',
      iconColorClass: 'text-emerald-500',
      icon: Wrench,
    },
    {
      key: 'other_ops',
      label: 'معتمد / مباشر',
      mobileLabel: 'معتمد/مباشر',
      value: stats.approvedOrDirect,
      gradientClass: 'from-white to-[#CFE3FF]',
      borderClass: 'border-sky-200/90',
      labelColorClass: 'text-sky-900',
      valueColorClass: 'text-sky-700',
      iconColorClass: 'text-[#3B82F6]',
      icon: CheckCircle2,
    },
  ];

  const smartPdfFileName = useMemo(() => {
    const base = 'تقرير_عمليات_صرف_قطع_الغيار';
    if (activeFiltersSummary.length === 0) return `${base}.pdf`;
    const parts = activeFiltersSummary.map((f) => sanitizeFileSegment(`${f.label}-${f.value}`));
    return `${base}_${parts.join('_')}.pdf`;
  }, [activeFiltersSummary]);

  const paginatedPages = useMemo(() => paginateRows(filteredRows), [filteredRows]);

  return (
    <div className="space-y-4 sm:space-y-5 pb-36 sm:pb-28 relative">
      <ReportWorkspaceHeader
        title="عمليات صرف قطع الغيار"
        subtitle="سجل عمليات صرف واعتماد قطع الغيار للتذاكر والمخزون مع التصدير بصيغة PDF"
        onBack={onBack}
        hasActiveFilters={hasActiveFilters}
        activeFiltersSummary={activeFiltersSummary}
        onResetFilters={resetFilters}
        onClearSingleFilter={clearSingleFilter}
        onOpenFiltersDialog={openFiltersDialog}
        exportStatus={exportStatus}
        onDismissExportStatus={() => setExportStatus(null)}
      />

      <ReportSummaryRow cards={summaryCards} />

      <section
        aria-label="نتائج عمليات الصرف"
        className="bg-white/95 rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs"
      >
        <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F172A]">
            <PackageCheck className="w-4 h-4 text-amber-600" />
            <span>سجل عمليات صرف قطع الغيار</span>
          </div>
          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            {filteredRows.length} عملية
          </span>
        </div>

        {filteredRows.length === 0 ? (
          <div className="p-10 text-center space-y-2.5">
            <p className="text-sm font-extrabold text-[#0F172A]">لا توجد عمليات صرف مطابقة</p>
            <p className="text-xs text-slate-500">جرّب تعديل الفلاتر أو إعادة ضبطها لعرض كافة العمليات.</p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                عرض جميع العمليات
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto bg-slate-50/70 px-2.5 py-1.5">
              <table className="w-full text-right border-separate border-spacing-y-1.5 text-[11px]">
                <thead>
                  <tr className="text-slate-600">
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">#</th>
                    <th className="py-1.5 px-3 font-bold">قطعة الغيار</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">الكمية</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">التذكرة / المرجع</th>
                    <th className="py-1.5 px-2.5 font-bold">الجهاز</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">الجهة المستهدفة</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">المهندس / المنفذ</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">التاريخ</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredRows.map((row, idx) => (
                    <tr key={row.id} className="bg-white hover:bg-amber-50/35 shadow-2xs transition-colors">
                      <td className="py-1.5 px-2.5 font-mono tabular-nums text-slate-400 border-y border-r border-slate-200/80 rounded-r-xl">
                        {idx + 1}
                      </td>
                      <td className="py-1.5 px-3 max-w-[210px] border-y border-slate-200/80">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-bold text-[#0F172A] truncate">{row.itemName}</span>
                          <span className="text-[10px] text-slate-400 font-mono shrink-0">
                            · {row.itemSku}
                          </span>
                        </div>
                      </td>
                      <td className="py-1.5 px-2.5 font-mono tabular-nums font-extrabold text-[#0F172A] whitespace-nowrap border-y border-slate-200/80">
                        {row.quantity}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono tabular-nums font-bold text-slate-800 whitespace-nowrap border-y border-slate-200/80">
                        {row.ticketNumber}
                      </td>
                      <td className="py-1.5 px-2.5 text-slate-600 max-w-[160px] border-y border-slate-200/80">
                        <span className="truncate block">{row.assetLabel}</span>
                      </td>
                      <td className="py-1.5 px-2.5 max-w-[190px] border-y border-slate-200/80">
                        <div className="font-bold text-slate-800 truncate leading-tight">
                          {row.recipientName}
                        </div>
                        <div className="font-normal text-[10px] text-slate-500 truncate leading-tight mt-0.5">
                          {row.unitName}
                        </div>
                      </td>
                      <td className="py-1.5 px-2.5 text-slate-700 font-medium whitespace-nowrap border-y border-slate-200/80">
                        {row.actorName}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono tabular-nums text-slate-500 whitespace-nowrap border-y border-l border-slate-200/80 rounded-l-xl">
                        {formatDateArabic(row.timestamp)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden p-2.5 space-y-2 bg-slate-50/70">
              {filteredRows.map((row) => (
                <div
                  key={row.id}
                  className="bg-white rounded-xl border border-slate-200/80 px-3.5 py-2 space-y-1 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] leading-tight">
                    <span className="font-mono tabular-nums font-bold text-[#0F172A]">
                      {row.ticketNumber}
                    </span>
                    <span className="font-mono tabular-nums text-slate-400 shrink-0">
                      {formatDateArabic(row.timestamp)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs font-extrabold text-[#0F172A]">
                    <span className="truncate">{row.itemName}</span>
                    <span className="font-mono tabular-nums text-amber-700 shrink-0">
                      × {row.quantity}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-slate-600 flex items-center justify-between gap-2 leading-tight">
                    <div className="min-w-0">
                      <div className="font-bold text-slate-800 truncate">{row.recipientName}</div>
                      <div className="font-normal text-slate-500 truncate">{row.unitName}</div>
                    </div>
                    <div className="text-left shrink-0 text-slate-600">{row.actorName}</div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <ReportFilterDialogShell
        isOpen={showFiltersDialog}
        title="تصفية عمليات صرف قطع الغيار"
        subtitle="حدد الصنف أو نوع الصرف أو المهندس أو الفترة الزمنية"
        matchedCount={draftMatchedCount}
        onClose={() => {
          setOpenDropdownKey(null);
          setShowFiltersDialog(false);
        }}
        onResetDraft={resetDraftFilters}
        onApply={applyDraftFilters}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SmartFilterField
            id="dispense-filter-item"
            label="قطعة الغيار"
            icon={<Package className="w-3.5 h-3.5 text-slate-400" />}
            value={draftItemId}
            onChange={setDraftItemId}
            options={itemOptions}
            isOpen={openDropdownKey === 'item'}
            onToggleOpen={() => setOpenDropdownKey((p) => (p === 'item' ? null : 'item'))}
            onClose={() => setOpenDropdownKey(null)}
          />

          <SmartFilterField
            id="dispense-filter-type"
            label="نوع الصرف"
            icon={<PackageCheck className="w-3.5 h-3.5 text-slate-400" />}
            value={draftDispenseType}
            onChange={setDraftDispenseType}
            options={DISPENSE_TYPE_OPTIONS}
            isOpen={openDropdownKey === 'type'}
            onToggleOpen={() => setOpenDropdownKey((p) => (p === 'type' ? null : 'type'))}
            onClose={() => setOpenDropdownKey(null)}
          />

          <SmartFilterField
            id="dispense-filter-engineer"
            label="المهندس / المنفذ"
            icon={<Wrench className="w-3.5 h-3.5 text-slate-400" />}
            value={draftEngineerId}
            onChange={setDraftEngineerId}
            options={engineerOptions}
            isOpen={openDropdownKey === 'eng'}
            onToggleOpen={() => setOpenDropdownKey((p) => (p === 'eng' ? null : 'eng'))}
            onClose={() => setOpenDropdownKey(null)}
            dropUpOnMobile
          />

          <SmartFilterField
            id="dispense-filter-unit"
            label="الإدارة أو الدائرة"
            icon={<Building2 className="w-3.5 h-3.5 text-slate-400" />}
            value={draftUnitId}
            onChange={setDraftUnitId}
            options={orgUnitOptions}
            isOpen={openDropdownKey === 'unit'}
            onToggleOpen={() => setOpenDropdownKey((p) => (p === 'unit' ? null : 'unit'))}
            onClose={() => setOpenDropdownKey(null)}
            dropUpOnMobile
          />
        </div>

        <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="dispense-from" className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>من تاريخ</span>
              </label>
              {draftDateFrom && (
                <button type="button" onClick={() => setDraftDateFrom('')} className="text-[10px] font-bold text-rose-600 cursor-pointer">
                  مسح
                </button>
              )}
            </div>
            <input
              id="dispense-from"
              type="date"
              value={draftDateFrom}
              onChange={(e) => setDraftDateFrom(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4A90D9] focus:bg-white cursor-pointer"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="dispense-to" className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>إلى تاريخ</span>
              </label>
              {draftDateTo && (
                <button type="button" onClick={() => setDraftDateTo('')} className="text-[10px] font-bold text-rose-600 cursor-pointer">
                  مسح
                </button>
              )}
            </div>
            <input
              id="dispense-to"
              type="date"
              value={draftDateTo}
              onChange={(e) => setDraftDateTo(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4A90D9] focus:bg-white cursor-pointer"
            />
          </div>
        </div>
      </ReportFilterDialogShell>

      <ReportPdfExportControl
        disabled={filteredRows.length === 0}
        recordCount={filteredRows.length}
        smartPdfFileName={smartPdfFileName}
        pdfPagesContainerRef={pdfPagesContainerRef}
        onStatusChange={setExportStatus}
      />

      <div
        ref={pdfPagesContainerRef}
        aria-hidden="true"
        className="fixed -left-[10000px] top-0 pointer-events-none select-none"
      >
        {paginatedPages.map((pageRows, pageIdx) => (
          <div
            key={pageIdx}
            data-pdf-page="true"
            dir="rtl"
            className="w-[794px] h-[1123px] bg-white text-slate-900 p-8 flex flex-col justify-between font-sans"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b-2 border-slate-800">
                <div>
                  <p className="text-[11px] font-bold text-slate-600">
                    المحكمة العليا — الإدارة العامة لتقنية المعلومات
                  </p>
                  <h1 className="text-lg font-extrabold text-slate-900 mt-0.5">
                    تقرير عمليات صرف قطع الغيار
                  </h1>
                </div>
                <div className="text-left text-[11px] text-slate-600 space-y-0.5">
                  <div>
                    تاريخ الإصدار:{' '}
                    <span className="font-mono font-bold text-slate-900">
                      {new Date().toLocaleDateString('ar-SA')}
                    </span>
                  </div>
                  <div>
                    أعدّه: <span className="font-bold text-slate-900">{currentExporterName}</span>
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-extrabold text-slate-800">معايير الاستعلام:</span>
                {activeFiltersSummary.length === 0 ? (
                  <span className="text-slate-600">كافة عمليات الصرف (بدون فلاتر)</span>
                ) : (
                  activeFiltersSummary.map((f) => (
                    <span key={f.key} className="text-slate-700">
                      <span className="font-bold">{f.label}:</span> {f.value}
                    </span>
                  ))
                )}
              </div>

              <table className="w-full text-right border-collapse text-[10px] border border-slate-300">
                <thead>
                  <tr className="bg-slate-800 text-white">
                    <th className="py-2 px-2 border border-slate-700">#</th>
                    <th className="py-2 px-2 border border-slate-700">قطعة الغيار</th>
                    <th className="py-2 px-2 border border-slate-700">الكمية</th>
                    <th className="py-2 px-2 border border-slate-700">التذكرة / المرجع</th>
                    <th className="py-2 px-2 border border-slate-700">الجهة المستهدفة</th>
                    <th className="py-2 px-2 border border-slate-700">المنفذ / المهندس</th>
                    <th className="py-2 px-2 border border-slate-700">التاريخ</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row, rowIdx) => {
                    const globalIdx = pageIdx * ROWS_PER_PAGE + rowIdx + 1;
                    return (
                      <tr key={row.id} className={rowIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                        <td className="py-2 px-2 border border-slate-200 font-mono">{globalIdx}</td>
                        <td className="py-2 px-2 border border-slate-200 font-bold">{row.itemName}</td>
                        <td className="py-2 px-2 border border-slate-200 font-mono font-bold">
                          {row.quantity}
                        </td>
                        <td className="py-2 px-2 border border-slate-200 font-mono">{row.ticketNumber}</td>
                        <td className="py-2 px-2 border border-slate-200">
                          <div className="font-bold text-slate-900 leading-tight">
                            {row.recipientName}
                          </div>
                          <div className="font-normal text-slate-600 leading-tight mt-0.5">
                            {row.unitName}
                          </div>
                        </td>
                        <td className="py-2 px-2 border border-slate-200">{row.actorName}</td>
                        <td className="py-2 px-2 border border-slate-200 font-mono whitespace-nowrap">
                          {formatDateArabic(row.timestamp)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
              <span>نظام إدارة الأصول والدعم الفني — تقرير عمليات صرف قطع الغيار</span>
              <span className="font-mono">
                صفحة {pageIdx + 1} من {paginatedPages.length}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ========================================================================= */
/* REPORT 4: ENGINEERS ACHIEVEMENT ("إنجاز المهندسين")                       */
/* ========================================================================= */
interface EngineerPerfRow {
  id: string;
  name: string;
  positionName: string;
  unitName: string;
  totalAssigned: number;
  leaderCount: number;
  inWorkCount: number;
  completedCount: number;
  completionRate: number;
  avgRating: number | null;
}

const PRIORITY_FILTER_OPTIONS: FilterOptionItem[] = [
  { id: 'all', label: 'الكل', dotClass: 'bg-slate-400' },
  { id: 'critical', label: 'حرجة', dotClass: 'bg-rose-600' },
  { id: 'high', label: 'عالية', dotClass: 'bg-orange-500' },
  { id: 'medium', label: 'متوسطة', dotClass: 'bg-sky-600' },
  { id: 'low', label: 'منخفضة', dotClass: 'bg-slate-500' },
];

const PERF_BAND_OPTIONS: FilterOptionItem[] = [
  { id: 'all', label: 'الكل', dotClass: 'bg-slate-400' },
  { id: 'high', label: 'متميز (75%+)', dotClass: 'bg-emerald-600' },
  { id: 'medium', label: 'قيد المتابعة (<75%)', dotClass: 'bg-amber-500' },
  { id: 'active', label: 'لديه مهام جارية', dotClass: 'bg-sky-600' },
];

export const EngineersPerformanceReportWorkspace: React.FC<ExtraReportProps> = ({
  dbRevision,
  currentExporterName,
  onBack,
}) => {
  const [filterEngineerId, setFilterEngineerId] = useState('all');
  const [filterPriority, setFilterPriority] = useState('all');
  const [filterPerfBand, setFilterPerfBand] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [showFiltersDialog, setShowFiltersDialog] = useState(false);
  const [draftEngineerId, setDraftEngineerId] = useState('all');
  const [draftPriority, setDraftPriority] = useState('all');
  const [draftPerfBand, setDraftPerfBand] = useState('all');
  const [draftDateFrom, setDraftDateFrom] = useState('');
  const [draftDateTo, setDraftDateTo] = useState('');
  const [openDropdownKey, setOpenDropdownKey] = useState<string | null>(null);

  const [exportStatus, setExportStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const pdfPagesContainerRef = useRef<HTMLDivElement>(null);

  const tickets = useMemo(() => db.getTickets(), [dbRevision]);
  const employees = useMemo(() => db.getEmployees(), [dbRevision]);
  const orgUnits = useMemo(() => db.getOrgUnits(), [dbRevision]);

  const engineersList = useMemo(() => {
    const assignedIds = new Set<string>();
    tickets.forEach((t) => {
      getTicketTechIds(t).forEach((id) => assignedIds.add(id));
    });
    return employees.filter((emp) => {
      const role = emp.user?.role;
      const pos = emp.position?.name?.toLowerCase() || '';
      return (
        role === 'network_engineer' ||
        role === 'support_engineer' ||
        pos.includes('مهندس') ||
        pos.includes('فني') ||
        pos.includes('صيانة') ||
        pos.includes('دعم') ||
        assignedIds.has(emp.id)
      );
    });
  }, [employees, tickets]);

  const computePerformanceRows = (
    engId: string,
    priority: string,
    band: string,
    from: string,
    to: string
  ): EngineerPerfRow[] => {
    const fromMs = from ? new Date(`${from}T00:00:00`).getTime() : null;
    const toMs = to ? new Date(`${to}T23:59:59.999`).getTime() : null;

    const scopedTickets = tickets.filter((t) => {
      if (t.status === 'cancelled') return false;
      if (priority !== 'all' && t.priority !== priority) return false;
      if (fromMs !== null && t.created_at < fromMs) return false;
      if (toMs !== null && t.created_at > toMs) return false;
      return true;
    });

    return engineersList
      .filter((eng) => engId === 'all' || eng.id === engId)
      .map((eng) => {
        const myTickets = scopedTickets.filter((t) => getTicketTechIds(t).includes(eng.id));
        const leaderCount = myTickets.filter((t) => getTicketTechIds(t)[0] === eng.id).length;
        const completed = myTickets.filter((t) => t.status === 'completed');
        const inWork = myTickets.filter((t) => t.status !== 'completed' && t.status !== 'submitted');
        const totalAssigned = myTickets.length;
        const completedCount = completed.length;
        const completionRate =
          totalAssigned > 0 ? Math.round((completedCount / totalAssigned) * 100) : 0;

        const rated = completed.filter(
          (t) => typeof t.completion_rating === 'number' && !isNaN(t.completion_rating)
        );
        const avgRating =
          rated.length > 0
            ? Math.round(
                (rated.reduce((sum, t) => sum + (t.completion_rating || 0), 0) / rated.length) * 10
              ) / 10
            : null;

        const unitName = orgUnits.find((u) => u.id === eng.organizational_unit_id)?.name || 'تقنية المعلومات';

        return {
          id: eng.id,
          name: eng.full_name,
          positionName: eng.position?.name || 'مهندس دعم فني',
          unitName,
          totalAssigned,
          leaderCount,
          inWorkCount: inWork.length,
          completedCount,
          completionRate,
          avgRating,
        };
      })
      .filter((row) => {
        if (band === 'high') return row.totalAssigned > 0 && row.completionRate >= 75;
        if (band === 'medium') return row.totalAssigned > 0 && row.completionRate < 75;
        if (band === 'active') return row.inWorkCount > 0;
        return true;
      })
      .sort((a, b) => b.completedCount - a.completedCount || b.completionRate - a.completionRate);
  };

  const perfRows = useMemo(
    () =>
      computePerformanceRows(
        filterEngineerId,
        filterPriority,
        filterPerfBand,
        dateFrom,
        dateTo
      ),
    [engineersList, tickets, orgUnits, filterEngineerId, filterPriority, filterPerfBand, dateFrom, dateTo]
  );

  const draftMatchedCount = useMemo(
    () =>
      computePerformanceRows(
        draftEngineerId,
        draftPriority,
        draftPerfBand,
        draftDateFrom,
        draftDateTo
      ).length,
    [engineersList, tickets, orgUnits, draftEngineerId, draftPriority, draftPerfBand, draftDateFrom, draftDateTo]
  );

  const engineerOptions = useMemo<FilterOptionItem[]>(
    () => [
      { id: 'all', label: 'الكل' },
      ...engineersList.map((e) => ({ id: e.id, label: e.full_name })),
    ],
    [engineersList]
  );

  const activeFiltersSummary = useMemo<ActiveFilterChip[]>(() => {
    const list: ActiveFilterChip[] = [];
    if (filterEngineerId !== 'all') {
      const eng = employees.find((e) => e.id === filterEngineerId);
      if (eng) list.push({ key: 'engineer', label: 'المهندس', value: eng.full_name });
    }
    if (filterPriority !== 'all') {
      list.push({
        key: 'priority',
        label: 'الأولوية',
        value: getPriorityLabel(filterPriority),
      });
    }
    if (filterPerfBand !== 'all') {
      const b = PERF_BAND_OPTIONS.find((x) => x.id === filterPerfBand);
      if (b) list.push({ key: 'band', label: 'الإنجاز', value: b.label });
    }
    if (dateFrom && dateTo) {
      list.push({ key: 'period', label: 'الفترة', value: `من ${dateFrom} إلى ${dateTo}` });
    } else if (dateFrom) {
      list.push({ key: 'from', label: 'من', value: dateFrom });
    } else if (dateTo) {
      list.push({ key: 'to', label: 'إلى', value: dateTo });
    }
    return list;
  }, [filterEngineerId, filterPriority, filterPerfBand, dateFrom, dateTo, employees]);

  const hasActiveFilters = activeFiltersSummary.length > 0;

  const resetFilters = () => {
    setFilterEngineerId('all');
    setFilterPriority('all');
    setFilterPerfBand('all');
    setDateFrom('');
    setDateTo('');
  };

  const clearSingleFilter = (key: string) => {
    if (key === 'engineer') setFilterEngineerId('all');
    else if (key === 'priority') setFilterPriority('all');
    else if (key === 'band') setFilterPerfBand('all');
    else if (key === 'period') {
      setDateFrom('');
      setDateTo('');
    } else if (key === 'from') setDateFrom('');
    else if (key === 'to') setDateTo('');
  };

  const openFiltersDialog = () => {
    setDraftEngineerId(filterEngineerId);
    setDraftPriority(filterPriority);
    setDraftPerfBand(filterPerfBand);
    setDraftDateFrom(dateFrom);
    setDraftDateTo(dateTo);
    setOpenDropdownKey(null);
    setShowFiltersDialog(true);
  };

  const resetDraftFilters = () => {
    setDraftEngineerId('all');
    setDraftPriority('all');
    setDraftPerfBand('all');
    setDraftDateFrom('');
    setDraftDateTo('');
    setOpenDropdownKey(null);
  };

  const applyDraftFilters = () => {
    setFilterEngineerId(draftEngineerId);
    setFilterPriority(draftPriority);
    setFilterPerfBand(draftPerfBand);
    setDateFrom(draftDateFrom);
    setDateTo(draftDateTo);
    setOpenDropdownKey(null);
    setShowFiltersDialog(false);
  };

  useEffect(() => {
    if (!showFiltersDialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (openDropdownKey) setOpenDropdownKey(null);
        else setShowFiltersDialog(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showFiltersDialog, openDropdownKey]);

  const stats = useMemo(() => {
    const count = perfRows.length;
    const totalAssigned = perfRows.reduce((s, r) => s + r.totalAssigned, 0);
    const totalCompleted = perfRows.reduce((s, r) => s + r.completedCount, 0);
    const overallRate = totalAssigned > 0 ? Math.round((totalCompleted / totalAssigned) * 100) : 0;
    return { count, totalAssigned, totalCompleted, overallRate };
  }, [perfRows]);

  const summaryCards: SummaryCardSpec[] = [
    {
      key: 'engs',
      label: 'عدد المهندسين',
      mobileLabel: 'المهندسين',
      value: stats.count,
      gradientClass: 'from-white to-[#DCE6F5]',
      borderClass: 'border-slate-200/90',
      labelColorClass: 'text-slate-800',
      valueColorClass: 'text-[#0F172A]',
      iconColorClass: 'text-slate-500',
      icon: Users,
    },
    {
      key: 'assigned',
      label: 'التذاكر المسندة',
      mobileLabel: 'المسندة',
      value: stats.totalAssigned,
      gradientClass: 'from-white to-[#CFE3FF]',
      borderClass: 'border-sky-200/90',
      labelColorClass: 'text-sky-900',
      valueColorClass: 'text-sky-700',
      iconColorClass: 'text-[#3B82F6]',
      icon: Wrench,
    },
    {
      key: 'done',
      label: 'المهام المنجزة',
      mobileLabel: 'المنجزة',
      value: stats.totalCompleted,
      gradientClass: 'from-white to-[#D1FAE5]',
      borderClass: 'border-emerald-200/90',
      labelColorClass: 'text-emerald-900',
      valueColorClass: 'text-emerald-700',
      iconColorClass: 'text-emerald-500',
      icon: CheckCircle2,
    },
    {
      key: 'rate',
      label: 'نسبة الإنجاز',
      mobileLabel: 'الإنجاز',
      value: `${stats.overallRate}%`,
      gradientClass: 'from-white to-[#E0E7FF]',
      borderClass: 'border-indigo-200/90',
      labelColorClass: 'text-indigo-900',
      valueColorClass: 'text-indigo-700',
      iconColorClass: 'text-indigo-500',
      icon: Award,
    },
  ];

  const smartPdfFileName = useMemo(() => {
    const base = 'تقرير_انجاز_المهندسين';
    if (activeFiltersSummary.length === 0) return `${base}.pdf`;
    const parts = activeFiltersSummary.map((f) => sanitizeFileSegment(`${f.label}-${f.value}`));
    return `${base}_${parts.join('_')}.pdf`;
  }, [activeFiltersSummary]);

  const paginatedPages = useMemo(() => paginateRows(perfRows), [perfRows]);

  return (
    <div className="space-y-4 sm:space-y-5 pb-36 sm:pb-28 relative">
      <ReportWorkspaceHeader
        title="إنجاز المهندسين"
        subtitle="قياس أداء المهندسين ومعدلات الإنجاز وتقييمات الجودة مع التصدير بصيغة PDF"
        onBack={onBack}
        hasActiveFilters={hasActiveFilters}
        activeFiltersSummary={activeFiltersSummary}
        onResetFilters={resetFilters}
        onClearSingleFilter={clearSingleFilter}
        onOpenFiltersDialog={openFiltersDialog}
        exportStatus={exportStatus}
        onDismissExportStatus={() => setExportStatus(null)}
      />

      <ReportSummaryRow cards={summaryCards} />

      <section
        aria-label="نتائج إنجاز المهندسين"
        className="bg-white/95 rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs"
      >
        <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F172A]">
            <Award className="w-4 h-4 text-indigo-600" />
            <span>مؤشرات الأداء والإنجاز للمهندسين</span>
          </div>
          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            {perfRows.length} مهندس
          </span>
        </div>

        {perfRows.length === 0 ? (
          <div className="p-10 text-center space-y-2.5">
            <p className="text-sm font-extrabold text-[#0F172A]">لا توجد نتائج مطابقة لمعايير البحث</p>
            <p className="text-xs text-slate-500">جرّب تعديل الفلاتر أو إعادة ضبطها.</p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                عرض جميع المهندسين
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto bg-slate-50/70 px-2.5 py-1.5">
              <table className="w-full text-right border-separate border-spacing-y-1.5 text-[11px]">
                <thead>
                  <tr className="text-slate-600">
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">#</th>
                    <th className="py-1.5 px-3 font-bold">اسم المهندس</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">المسمى / الإدارة</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">المسندة</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">بصفته قائداً</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">قيد العمل</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">المكتملة</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">نسبة الإنجاز</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">التقييم</th>
                  </tr>
                </thead>
                <tbody>
                  {perfRows.map((row, idx) => (
                    <tr key={row.id} className="bg-white hover:bg-indigo-50/35 shadow-2xs transition-colors">
                      <td className="py-1.5 px-2.5 font-mono tabular-nums text-slate-400 border-y border-r border-slate-200/80 rounded-r-xl">
                        {idx + 1}
                      </td>
                      <td className="py-1.5 px-3 font-bold text-[#0F172A] whitespace-nowrap border-y border-slate-200/80">
                        {row.name}
                      </td>
                      <td className="py-1.5 px-2.5 text-slate-600 whitespace-nowrap border-y border-slate-200/80">
                        {row.positionName} · <span className="text-slate-400">{row.unitName}</span>
                      </td>
                      <td className="py-1.5 px-2.5 font-mono tabular-nums font-bold text-slate-800 border-y border-slate-200/80">
                        {row.totalAssigned}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono tabular-nums text-sky-700 font-bold border-y border-slate-200/80">
                        {row.leaderCount}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono tabular-nums text-amber-700 font-bold border-y border-slate-200/80">
                        {row.inWorkCount}
                      </td>
                      <td className="py-1.5 px-2.5 font-mono tabular-nums text-emerald-700 font-extrabold border-y border-slate-200/80">
                        {row.completedCount}
                      </td>
                      <td className="py-1.5 px-2.5 border-y border-slate-200/80">
                        <div className="inline-flex items-center gap-2">
                          <div className="w-16 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                row.completionRate >= 75
                                  ? 'bg-emerald-600'
                                  : row.completionRate >= 40
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                              } ${
                                row.completionRate >= 96
                                  ? 'w-full'
                                  : row.completionRate >= 85
                                  ? 'w-11/12'
                                  : row.completionRate >= 75
                                  ? 'w-3/4'
                                  : row.completionRate >= 65
                                  ? 'w-2/3'
                                  : row.completionRate >= 50
                                  ? 'w-1/2'
                                  : row.completionRate >= 35
                                  ? 'w-1/3'
                                  : row.completionRate >= 20
                                  ? 'w-1/4'
                                  : row.completionRate > 0
                                  ? 'w-1/6'
                                  : 'w-0'
                              }`}
                            />
                          </div>
                          <span className="font-mono tabular-nums font-bold text-[#0F172A]">
                            {row.completionRate}%
                          </span>
                        </div>
                      </td>
                      <td className="py-1.5 px-2.5 font-mono tabular-nums font-bold text-indigo-700 whitespace-nowrap border-y border-l border-slate-200/80 rounded-l-xl">
                        {row.avgRating !== null ? (
                          <span className="inline-flex items-center gap-1">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                            <span>{row.avgRating}/10</span>
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden p-2.5 space-y-2 bg-slate-50/70">
              {perfRows.map((row) => (
                <div
                  key={row.id}
                  className="bg-white rounded-xl border border-slate-200/80 px-3.5 py-2 space-y-1 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#0F172A] truncate">{row.name}</span>
                    <span className="font-mono tabular-nums text-[11px] font-black text-indigo-700 shrink-0">
                      {row.completionRate}% إنجاز
                    </span>
                  </div>
                  <div className="text-[10.5px] text-slate-500 truncate">{row.positionName}</div>
                  <div className="text-[10.5px] font-mono tabular-nums text-slate-700 flex items-center justify-between gap-2">
                    <span>
                      مسندة: {row.totalAssigned} · مكتملة: {row.completedCount} · جارية: {row.inWorkCount}
                    </span>
                    <span className="text-indigo-700 font-bold shrink-0">
                      {row.avgRating !== null ? `${row.avgRating}/10` : '—'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <ReportFilterDialogShell
        isOpen={showFiltersDialog}
        title="تصفية تقرير إنجاز المهندسين"
        subtitle="حدد المهندس أو أولوية التذاكر أو مستوى الإنجاز والفترة"
        matchedCount={draftMatchedCount}
        onClose={() => {
          setOpenDropdownKey(null);
          setShowFiltersDialog(false);
        }}
        onResetDraft={resetDraftFilters}
        onApply={applyDraftFilters}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SmartFilterField
            id="engperf-filter-eng"
            label="المهندس"
            icon={<User className="w-3.5 h-3.5 text-slate-400" />}
            value={draftEngineerId}
            onChange={setDraftEngineerId}
            options={engineerOptions}
            isOpen={openDropdownKey === 'eng'}
            onToggleOpen={() => setOpenDropdownKey((p) => (p === 'eng' ? null : 'eng'))}
            onClose={() => setOpenDropdownKey(null)}
          />

          <SmartFilterField
            id="engperf-filter-priority"
            label="أولوية التذاكر"
            icon={<AlertTriangle className="w-3.5 h-3.5 text-slate-400" />}
            value={draftPriority}
            onChange={setDraftPriority}
            options={PRIORITY_FILTER_OPTIONS}
            isOpen={openDropdownKey === 'priority'}
            onToggleOpen={() => setOpenDropdownKey((p) => (p === 'priority' ? null : 'priority'))}
            onClose={() => setOpenDropdownKey(null)}
          />

          <div className="sm:col-span-2">
            <SmartFilterField
              id="engperf-filter-band"
              label="مستوى الإنجاز"
              icon={<Award className="w-3.5 h-3.5 text-slate-400" />}
              value={draftPerfBand}
              onChange={setDraftPerfBand}
              options={PERF_BAND_OPTIONS}
              isOpen={openDropdownKey === 'band'}
              onToggleOpen={() => setOpenDropdownKey((p) => (p === 'band' ? null : 'band'))}
              onClose={() => setOpenDropdownKey(null)}
            />
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="engperf-from" className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>من تاريخ</span>
              </label>
              {draftDateFrom && (
                <button type="button" onClick={() => setDraftDateFrom('')} className="text-[10px] font-bold text-rose-600 cursor-pointer">
                  مسح
                </button>
              )}
            </div>
            <input
              id="engperf-from"
              type="date"
              value={draftDateFrom}
              onChange={(e) => setDraftDateFrom(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4A90D9] focus:bg-white cursor-pointer"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="engperf-to" className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>إلى تاريخ</span>
              </label>
              {draftDateTo && (
                <button type="button" onClick={() => setDraftDateTo('')} className="text-[10px] font-bold text-rose-600 cursor-pointer">
                  مسح
                </button>
              )}
            </div>
            <input
              id="engperf-to"
              type="date"
              value={draftDateTo}
              onChange={(e) => setDraftDateTo(e.target.value)}
              className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4A90D9] focus:bg-white cursor-pointer"
            />
          </div>
        </div>
      </ReportFilterDialogShell>

      <ReportPdfExportControl
        disabled={perfRows.length === 0}
        recordCount={perfRows.length}
        smartPdfFileName={smartPdfFileName}
        pdfPagesContainerRef={pdfPagesContainerRef}
        onStatusChange={setExportStatus}
      />

      <div
        ref={pdfPagesContainerRef}
        aria-hidden="true"
        className="fixed -left-[10000px] top-0 pointer-events-none select-none"
      >
        {paginatedPages.map((pageRows, pageIdx) => (
          <div
            key={pageIdx}
            data-pdf-page="true"
            dir="rtl"
            className="w-[794px] h-[1123px] bg-white text-slate-900 p-8 flex flex-col justify-between font-sans"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b-2 border-slate-800">
                <div>
                  <p className="text-[11px] font-bold text-slate-600">
                    المحكمة العليا — الإدارة العامة لتقنية المعلومات
                  </p>
                  <h1 className="text-lg font-extrabold text-slate-900 mt-0.5">
                    تقرير إنجاز المهندسين
                  </h1>
                </div>
                <div className="text-left text-[11px] text-slate-600 space-y-0.5">
                  <div>
                    تاريخ الإصدار:{' '}
                    <span className="font-mono font-bold text-slate-900">
                      {new Date().toLocaleDateString('ar-SA')}
                    </span>
                  </div>
                  <div>
                    أعدّه: <span className="font-bold text-slate-900">{currentExporterName}</span>
                  </div>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="font-extrabold text-slate-800">معايير الاستعلام:</span>
                {activeFiltersSummary.length === 0 ? (
                  <span className="text-slate-600">كافة المهندسين (بدون فلاتر)</span>
                ) : (
                  activeFiltersSummary.map((f) => (
                    <span key={f.key} className="text-slate-700">
                      <span className="font-bold">{f.label}:</span> {f.value}
                    </span>
                  ))
                )}
              </div>

              <table className="w-full text-right border-collapse text-[10px] border border-slate-300">
                <thead>
                  <tr className="bg-slate-800 text-white">
                    <th className="py-2 px-2 border border-slate-700">#</th>
                    <th className="py-2 px-2 border border-slate-700">اسم المهندس</th>
                    <th className="py-2 px-2 border border-slate-700">المسمى الوظيفي</th>
                    <th className="py-2 px-2 border border-slate-700">المسندة</th>
                    <th className="py-2 px-2 border border-slate-700">قيد العمل</th>
                    <th className="py-2 px-2 border border-slate-700">المكتملة</th>
                    <th className="py-2 px-2 border border-slate-700">نسبة الإنجاز</th>
                    <th className="py-2 px-2 border border-slate-700">التقييم</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((row, rowIdx) => {
                    const globalIdx = pageIdx * ROWS_PER_PAGE + rowIdx + 1;
                    return (
                      <tr key={row.id} className={rowIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
                        <td className="py-2 px-2 border border-slate-200 font-mono">{globalIdx}</td>
                        <td className="py-2 px-2 border border-slate-200 font-bold">{row.name}</td>
                        <td className="py-2 px-2 border border-slate-200">{row.positionName}</td>
                        <td className="py-2 px-2 border border-slate-200 font-mono font-bold">
                          {row.totalAssigned}
                        </td>
                        <td className="py-2 px-2 border border-slate-200 font-mono">
                          {row.inWorkCount}
                        </td>
                        <td className="py-2 px-2 border border-slate-200 font-mono font-bold">
                          {row.completedCount}
                        </td>
                        <td className="py-2 px-2 border border-slate-200 font-mono font-bold">
                          {row.completionRate}%
                        </td>
                        <td className="py-2 px-2 border border-slate-200 font-mono">
                          {row.avgRating !== null ? `${row.avgRating}/10` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
              <span>نظام إدارة الأصول والدعم الفني — تقرير إنجاز المهندسين</span>
              <span className="font-mono">
                صفحة {pageIdx + 1} من {paginatedPages.length}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* ========================================================================= */
/* REPORT 5: SPECIFIC DEVICE OPERATIONS ("العمليات على جهاز محدد")           */
/* ========================================================================= */
interface DeviceTicketOperationRow {
  id: string;
  ticketNumber: string;
  issueTitle: string;
  issueDescription: string;
  completionNotes: string;
  parts: Array<{
    itemId: string;
    name: string;
    quantity: number;
  }>;
  engineerName: string;
  status: string;
  statusLabel: string;
  statusStyle: string;
  timestamp: number;
}

export const AssetOperationsReportWorkspace: React.FC<ExtraReportProps> = ({
  dbRevision,
  currentExporterName,
  onBack,
}) => {
  // Mandatory sequential filters (empty string = not yet selected)
  const [filterUnitId, setFilterUnitId] = useState('');
  const [filterEmployeeId, setFilterEmployeeId] = useState('');
  const [filterAssetId, setFilterAssetId] = useState('');
  // Optional date range
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [showFiltersDialog, setShowFiltersDialog] = useState(false);
  const [draftUnitId, setDraftUnitId] = useState('');
  const [draftEmployeeId, setDraftEmployeeId] = useState('');
  const [draftAssetId, setDraftAssetId] = useState('');
  const [draftDateFrom, setDraftDateFrom] = useState('');
  const [draftDateTo, setDraftDateTo] = useState('');
  const [openDropdownKey, setOpenDropdownKey] = useState<string | null>(null);

  const [exportStatus, setExportStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const pdfPagesContainerRef = useRef<HTMLDivElement>(null);

  const assets = useMemo(() => db.getAssets(), [dbRevision]);
  const tickets = useMemo(() => db.getTickets(), [dbRevision]);
  const transactions = useMemo(() => db.getTransactions(), [dbRevision]);
  const employees = useMemo(() => db.getEmployees(), [dbRevision]);
  const orgUnits = useMemo(() => db.getOrgUnits(), [dbRevision]);
  const items = useMemo(() => db.getInventoryItems(), [dbRevision]);

  const hasAllMandatoryFilters = Boolean(filterUnitId && filterEmployeeId && filterAssetId);
  const draftAllMandatorySelected = Boolean(draftUnitId && draftEmployeeId && draftAssetId);

  // Step 1 options: Organizational Units (mandatory)
  const unitOptions = useMemo<FilterOptionItem[]>(
    () =>
      orgUnits.map((u) => {
        const parent = u.parent_unit_id
          ? orgUnits.find((p) => p.id === u.parent_unit_id)
          : undefined;
        return {
          id: u.id,
          label: u.name,
          sublabel: parent?.name,
        };
      }),
    [orgUnits]
  );

  // Step 2 options: Employees belonging ONLY to the selected unit (mandatory)
  const draftEmployeeOptions = useMemo<FilterOptionItem[]>(() => {
    if (!draftUnitId) return [];
    return employees
      .filter((e) => e.organizational_unit_id === draftUnitId)
      .map((e) => ({
        id: e.id,
        label: e.full_name,
        sublabel: e.employee_code || undefined,
      }));
  }, [employees, draftUnitId]);

  // Step 3 options: Assets assigned ONLY to the selected employee (mandatory)
  const draftAssetOptions = useMemo<FilterOptionItem[]>(() => {
    if (!draftEmployeeId) return [];
    return assets
      .filter((a) => a.assigned_employee_id === draftEmployeeId)
      .map((a) => ({
        id: a.id,
        label: a.display_name,
        sublabel: a.asset_tag,
      }));
  }, [assets, draftEmployeeId]);

  const buildOpsForAsset = (
    targetAssetId: string,
    from: string,
    to: string
  ): DeviceTicketOperationRow[] => {
    if (!targetAssetId) return [];
    const fromMs = from ? new Date(`${from}T00:00:00`).getTime() : null;
    const toMs = to ? new Date(`${to}T23:59:59.999`).getTime() : null;

    return tickets
      .filter((ticket) => {
        if (ticket.asset_id !== targetAssetId) return false;
        if (fromMs !== null && ticket.created_at < fromMs) return false;
        if (toMs !== null && ticket.created_at > toMs) return false;
        return true;
      })
      .map((ticket) => {
        // Gather completion notes from completion_summary or latest completion/engineer comment
        let completionNotes = (ticket.completion_summary || '').trim();
        if (!completionNotes) {
          const histories = db.getTicketHistories(ticket.id);
          const engHist = histories.find(
            (h) =>
              (h.action === 'submit_completion' || h.action === 'start_work') &&
              h.comment &&
              h.comment.trim() !== '' &&
              h.comment.trim() !== 'تغيير حالة التذكرة'
          );
          if (engHist?.comment) {
            completionNotes = engHist.comment.trim();
          }
        }
        if (!completionNotes) {
          completionNotes = 'لم تُسجل ملاحظات إنجاز بعد';
        }

        // Gather dispensed spare parts for this ticket without double-counting
        const partsQtyByItem = new Map<string, number>();
        transactions
          .filter(
            (tx) =>
              tx.transaction_type === 'issue' &&
              tx.reference_type === 'ticket' &&
              tx.reference_id === ticket.id
          )
          .forEach((tx) => {
            partsQtyByItem.set(tx.item_id, (partsQtyByItem.get(tx.item_id) || 0) + tx.quantity);
          });

        const partReqTotals = new Map<string, number>();
        (ticket.partRequests || []).forEach((pr) => {
          (pr.lines || []).forEach((line) => {
            const issued = line.quantity_issued || 0;
            if (issued > 0) {
              partReqTotals.set(
                line.inventory_item_id,
                (partReqTotals.get(line.inventory_item_id) || 0) + issued
              );
            }
          });
        });

        partReqTotals.forEach((issuedQty, itemId) => {
          const current = partsQtyByItem.get(itemId) || 0;
          if (issuedQty > current) {
            partsQtyByItem.set(itemId, issuedQty);
          }
        });

        const parts = Array.from(partsQtyByItem.entries()).map(([itemId, quantity]) => {
          const invItem = items.find((i) => i.id === itemId);
          return {
            itemId,
            name: invItem?.name_ar || 'قطعة غيار',
            quantity,
          };
        });

        const techNames =
          ticket.technicians && ticket.technicians.length > 0
            ? ticket.technicians.map((t) => t.full_name).join('، ')
            : ticket.technician?.full_name || 'غير معين';

        return {
          id: ticket.id,
          ticketNumber: ticket.ticket_number,
          issueTitle: ticket.subject || 'بلاغ صيانة',
          issueDescription: (ticket.description || '').trim(),
          completionNotes,
          parts,
          engineerName: techNames,
          status: ticket.status,
          statusLabel: getStatusLabel(ticket.status),
          statusStyle: getStatusStyle(ticket.status),
          timestamp: ticket.created_at,
        };
      })
      .sort((a, b) => b.timestamp - a.timestamp);
  };

  const filteredOps = useMemo(() => {
    if (!hasAllMandatoryFilters) return [];
    return buildOpsForAsset(filterAssetId, dateFrom, dateTo);
  }, [hasAllMandatoryFilters, filterAssetId, dateFrom, dateTo, tickets, transactions, items, dbRevision]);

  const draftMatchedCount = useMemo(() => {
    if (!draftAllMandatorySelected) return 0;
    return buildOpsForAsset(draftAssetId, draftDateFrom, draftDateTo).length;
  }, [
    draftAllMandatorySelected,
    draftAssetId,
    draftDateFrom,
    draftDateTo,
    tickets,
    transactions,
    items,
    dbRevision,
  ]);

  const selectedUnitObj = useMemo(
    () => (filterUnitId ? orgUnits.find((u) => u.id === filterUnitId) || null : null),
    [orgUnits, filterUnitId]
  );

  const selectedEmployeeObj = useMemo(
    () => (filterEmployeeId ? employees.find((e) => e.id === filterEmployeeId) || null : null),
    [employees, filterEmployeeId]
  );

  const selectedAssetObj = useMemo(
    () => (filterAssetId ? assets.find((a) => a.id === filterAssetId) || null : null),
    [assets, filterAssetId]
  );

  const activeFiltersSummary = useMemo<ActiveFilterChip[]>(() => {
    const list: ActiveFilterChip[] = [];
    if (filterUnitId && selectedUnitObj) {
      list.push({ key: 'unit', label: 'الإدارة', value: selectedUnitObj.name });
    }
    if (filterEmployeeId && selectedEmployeeObj) {
      list.push({ key: 'employee', label: 'الموظف', value: selectedEmployeeObj.full_name });
    }
    if (filterAssetId && selectedAssetObj) {
      list.push({
        key: 'asset',
        label: 'الجهاز',
        value: `${selectedAssetObj.display_name} (${selectedAssetObj.asset_tag})`,
      });
    }
    if (dateFrom && dateTo) {
      list.push({ key: 'period', label: 'الفترة', value: `من ${dateFrom} إلى ${dateTo}` });
    } else if (dateFrom) {
      list.push({ key: 'from', label: 'من', value: dateFrom });
    } else if (dateTo) {
      list.push({ key: 'to', label: 'إلى', value: dateTo });
    }
    return list;
  }, [
    filterUnitId,
    selectedUnitObj,
    filterEmployeeId,
    selectedEmployeeObj,
    filterAssetId,
    selectedAssetObj,
    dateFrom,
    dateTo,
  ]);

  const hasActiveFilters = activeFiltersSummary.length > 0;

  const resetFilters = () => {
    setFilterUnitId('');
    setFilterEmployeeId('');
    setFilterAssetId('');
    setDateFrom('');
    setDateTo('');
  };

  const clearSingleFilter = (key: string) => {
    if (key === 'unit') {
      setFilterUnitId('');
      setFilterEmployeeId('');
      setFilterAssetId('');
    } else if (key === 'employee') {
      setFilterEmployeeId('');
      setFilterAssetId('');
    } else if (key === 'asset') {
      setFilterAssetId('');
    } else if (key === 'period') {
      setDateFrom('');
      setDateTo('');
    } else if (key === 'from') {
      setDateFrom('');
    } else if (key === 'to') {
      setDateTo('');
    }
  };

  const openFiltersDialog = () => {
    setDraftUnitId(filterUnitId);
    setDraftEmployeeId(filterEmployeeId);
    setDraftAssetId(filterAssetId);
    setDraftDateFrom(dateFrom);
    setDraftDateTo(dateTo);
    setOpenDropdownKey(null);
    setShowFiltersDialog(true);
  };

  const resetDraftFilters = () => {
    setDraftUnitId('');
    setDraftEmployeeId('');
    setDraftAssetId('');
    setDraftDateFrom('');
    setDraftDateTo('');
    setOpenDropdownKey(null);
  };

  const applyDraftFilters = () => {
    if (!draftAllMandatorySelected) return;
    setFilterUnitId(draftUnitId);
    setFilterEmployeeId(draftEmployeeId);
    setFilterAssetId(draftAssetId);
    setDateFrom(draftDateFrom);
    setDateTo(draftDateTo);
    setOpenDropdownKey(null);
    setShowFiltersDialog(false);
  };

  useEffect(() => {
    if (!showFiltersDialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (openDropdownKey) setOpenDropdownKey(null);
        else setShowFiltersDialog(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showFiltersDialog, openDropdownKey]);

  const stats = useMemo(() => {
    const totalOps = filteredOps.length;
    const completedCount = filteredOps.filter((o) => o.status === 'completed').length;
    const activeCount = filteredOps.filter(
      (o) => o.status !== 'completed' && o.status !== 'cancelled'
    ).length;
    const partsQty = filteredOps.reduce(
      (sum, o) => sum + o.parts.reduce((pSum, p) => pSum + p.quantity, 0),
      0
    );
    return { totalOps, completedCount, activeCount, partsQty };
  }, [filteredOps]);

  const summaryCards: SummaryCardSpec[] = [
    {
      key: 'total',
      label: 'إجمالي التذاكر',
      mobileLabel: 'التذاكر',
      value: stats.totalOps,
      gradientClass: 'from-white to-[#DCE6F5]',
      borderClass: 'border-slate-200/90',
      labelColorClass: 'text-slate-800',
      valueColorClass: 'text-[#0F172A]',
      iconColorClass: 'text-slate-500',
      icon: Activity,
    },
    {
      key: 'completed',
      label: 'العمليات المكتملة',
      mobileLabel: 'مكتملة',
      value: stats.completedCount,
      gradientClass: 'from-white to-[#D1FAE5]',
      borderClass: 'border-emerald-200/90',
      labelColorClass: 'text-emerald-900',
      valueColorClass: 'text-emerald-700',
      iconColorClass: 'text-emerald-500',
      icon: CheckCircle2,
    },
    {
      key: 'active',
      label: 'قيد التنفيذ',
      mobileLabel: 'قيد التنفيذ',
      value: stats.activeCount,
      gradientClass: 'from-white to-[#DBEAFE]',
      borderClass: 'border-blue-200/90',
      labelColorClass: 'text-blue-900',
      valueColorClass: 'text-blue-700',
      iconColorClass: 'text-blue-500',
      icon: Wrench,
    },
    {
      key: 'parts',
      label: 'القطع المصروفة',
      mobileLabel: 'القطع',
      value: stats.partsQty,
      gradientClass: 'from-white to-[#FCE7F3]',
      borderClass: 'border-rose-200/90',
      labelColorClass: 'text-rose-900',
      valueColorClass: 'text-rose-700',
      iconColorClass: 'text-rose-500',
      icon: Package,
    },
  ];

  const smartPdfFileName = useMemo(() => {
    const base = 'تقرير_العمليات_على_جهاز';
    if (activeFiltersSummary.length === 0) return `${base}.pdf`;
    const parts = activeFiltersSummary.map((f) => sanitizeFileSegment(`${f.label}-${f.value}`));
    return `${base}_${parts.join('_')}.pdf`;
  }, [activeFiltersSummary]);

  const paginatedPages = useMemo(() => paginateRows(filteredOps), [filteredOps]);

  const applyDisabledHint = !draftUnitId
    ? 'الخطوة 1: اختر الإدارة أو الدائرة أولاً للمتابعة'
    : !draftEmployeeId
    ? 'الخطوة 2: اختر الموظف من الإدارة أو الدائرة المحددة'
    : !draftAssetId
    ? 'الخطوة 3: اختر الجهاز المعين للموظف المحدد'
    : undefined;

  return (
    <div className="space-y-4 sm:space-y-5 pb-36 sm:pb-28 relative">
      <ReportWorkspaceHeader
        title="العمليات على جهاز محدد"
        subtitle="تتبع شامل لجميع عمليات الصيانة وقطع الغيار المرتبطة بالجهاز مع التصدير بصيغة PDF"
        onBack={onBack}
        hasActiveFilters={hasActiveFilters}
        activeFiltersSummary={activeFiltersSummary}
        onResetFilters={resetFilters}
        onClearSingleFilter={clearSingleFilter}
        onOpenFiltersDialog={openFiltersDialog}
        exportStatus={exportStatus}
        onDismissExportStatus={() => setExportStatus(null)}
      />

      {hasAllMandatoryFilters && selectedAssetObj && (
        <section
          aria-label="بيانات الجهاز والموظف والإدارة"
          className="bg-gradient-to-l from-white to-[#FCE7F3]/75 rounded-2xl border border-rose-200/90 px-4 py-3.5 shadow-xs"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                <Cpu className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-rose-700 block">اسم الجهاز</span>
                <div className="text-sm sm:text-base font-black text-[#0F172A] truncate">
                  {selectedAssetObj.display_name}
                </div>
                <div className="text-[11px] text-slate-500 font-mono truncate">
                  {selectedAssetObj.asset_tag}
                  {selectedAssetObj.serial_number ? ` · S/N: ${selectedAssetObj.serial_number}` : ''}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:items-center gap-3 sm:gap-5 pt-2 sm:pt-0 border-t sm:border-t-0 border-rose-200/60">
              <div className="min-w-0">
                <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                  <User className="w-3 h-3 text-rose-600 shrink-0" />
                  <span>الموظف</span>
                </span>
                <span className="text-xs font-extrabold text-[#0F172A] block truncate mt-0.5">
                  {selectedEmployeeObj?.full_name || 'غير محدد'}
                </span>
              </div>

              <div className="min-w-0">
                <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1">
                  <Building2 className="w-3 h-3 text-rose-600 shrink-0" />
                  <span>الإدارة أو الدائرة</span>
                </span>
                <span className="text-xs font-extrabold text-[#0F172A] block truncate mt-0.5">
                  {selectedUnitObj?.name || 'غير محدد'}
                </span>
              </div>
            </div>
          </div>
        </section>
      )}

      <ReportSummaryRow cards={summaryCards} />

      <section
        aria-label="سجل العمليات على الجهاز"
        className="bg-white/95 rounded-2xl border border-slate-200/90 overflow-hidden shadow-xs"
      >
        <div className="px-4 py-2.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F172A]">
            <Cpu className="w-4 h-4 text-rose-600" />
            <span>سجل العمليات وقطع الغيار للجهاز</span>
          </div>
          <span className="text-[11px] text-slate-500 font-mono tabular-nums">
            {filteredOps.length} عملية
          </span>
        </div>

        {!hasAllMandatoryFilters ? (
          <div className="p-8 sm:p-10 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
              <Cpu className="w-6 h-6" />
            </div>
            <div className="space-y-1 max-w-md mx-auto">
              <p className="text-sm font-extrabold text-[#0F172A]">
                حدد الإدارة والموظف والجهاز لعرض التقرير
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                لإصدار التقرير وتفعيل التصدير بصيغة PDF، يرجى تحديد الإدارة أو الدائرة ثم الموظف
                التابع لها ثم الجهاز المعين له بالترتيب.
              </p>
            </div>
            <button
              type="button"
              onClick={openFiltersDialog}
              className="mt-1 px-4 py-2.5 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <span>تحديد معايير التقرير</span>
            </button>
          </div>
        ) : filteredOps.length === 0 ? (
          <div className="p-10 text-center space-y-2.5">
            <p className="text-sm font-extrabold text-[#0F172A]">
              لا توجد عمليات مسجلة على هذا الجهاز ضمن المعايير المحددة
            </p>
            <p className="text-xs text-slate-500">
              يمكنك تعديل الفترة الزمنية أو اختيار جهاز آخر من نافذة التصفية.
            </p>
            <button
              type="button"
              onClick={openFiltersDialog}
              className="mt-2 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
            >
              تعديل الفلاتر
            </button>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto bg-slate-50/70 px-2.5 py-1.5">
              <table className="w-full text-right border-separate border-spacing-y-1.5 text-[11px]">
                <thead>
                  <tr className="text-slate-600">
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">#</th>
                    <th className="py-1.5 px-3 font-bold">المشكلة حسب التذكرة</th>
                    <th className="py-1.5 px-3 font-bold">ملاحظات الإنجاز للمهندس</th>
                    <th className="py-1.5 px-3 font-bold">القطع المصروفة</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">المهندس</th>
                    <th className="py-1.5 px-2.5 font-bold whitespace-nowrap">التاريخ والحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOps.map((op, idx) => (
                    <tr
                      key={op.id}
                      className="bg-white hover:bg-rose-50/35 shadow-2xs transition-colors align-top"
                    >
                      <td className="py-2 px-2.5 font-mono tabular-nums text-slate-400 border-y border-r border-slate-200/80 rounded-r-xl">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3 max-w-[230px] border-y border-slate-200/80">
                        <div className="font-bold text-[#0F172A] leading-snug">{op.issueTitle}</div>
                        {op.issueDescription && op.issueDescription !== op.issueTitle && (
                          <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-2 leading-relaxed">
                            {op.issueDescription}
                          </div>
                        )}
                        <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                          {op.ticketNumber}
                        </div>
                      </td>
                      <td className="py-2 px-3 max-w-[240px] border-y border-slate-200/80 text-slate-700 leading-relaxed whitespace-normal">
                        {op.completionNotes}
                      </td>
                      <td className="py-2 px-3 min-w-[170px] border-y border-slate-200/80">
                        {op.parts.length === 0 ? (
                          <span className="text-slate-400">لا توجد قطع مصروفة</span>
                        ) : (
                          <div className="space-y-1">
                            {op.parts.map((part) => (
                              <div
                                key={part.itemId}
                                className="flex items-start justify-between gap-2 text-[10.5px] leading-snug text-slate-800"
                              >
                                <span className="flex items-start gap-1 min-w-0">
                                  <span className="text-rose-500 font-bold shrink-0">•</span>
                                  <span className="font-semibold">{part.name}</span>
                                </span>
                                <span className="font-mono tabular-nums font-bold text-rose-700 shrink-0">
                                  × {part.quantity}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-2.5 text-slate-800 font-semibold whitespace-nowrap border-y border-slate-200/80">
                        {op.engineerName}
                      </td>
                      <td className="py-2 px-2.5 whitespace-nowrap border-y border-l border-slate-200/80 rounded-l-xl">
                        <div className="font-mono tabular-nums font-bold text-slate-800 leading-tight">
                          {formatDateArabic(op.timestamp)}
                        </div>
                        <div className={`text-[10.5px] font-bold leading-tight mt-1 ${op.statusStyle}`}>
                          {op.statusLabel}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="md:hidden p-2.5 space-y-2 bg-slate-50/70">
              {filteredOps.map((op) => (
                <div
                  key={op.id}
                  className="bg-white rounded-xl border border-slate-200/80 px-3.5 py-2.5 space-y-1.5 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2 text-[11px] leading-tight">
                    <span className="font-mono tabular-nums font-bold text-slate-500">
                      {op.ticketNumber}
                    </span>
                    <div className="text-left shrink-0">
                      <div className="font-mono tabular-nums font-bold text-slate-800">
                        {formatDateArabic(op.timestamp)}
                      </div>
                      <div className={`text-[10px] font-bold mt-0.5 ${op.statusStyle}`}>
                        {op.statusLabel}
                      </div>
                    </div>
                  </div>

                  <div className="text-xs font-extrabold text-[#0F172A] leading-snug">
                    {op.issueTitle}
                  </div>
                  {op.issueDescription && op.issueDescription !== op.issueTitle && (
                    <div className="text-[10.5px] text-slate-500 leading-relaxed">
                      {op.issueDescription}
                    </div>
                  )}

                  <div className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-[10.5px] text-slate-700 leading-relaxed">
                    <span className="font-bold text-slate-900">ملاحظات الإنجاز: </span>
                    <span>{op.completionNotes}</span>
                  </div>

                  {op.parts.length > 0 && (
                    <div className="p-2 rounded-lg bg-rose-50/60 border border-rose-100 space-y-0.5">
                      <span className="text-[10px] font-bold text-rose-800 block">
                        القطع المصروفة:
                      </span>
                      {op.parts.map((part) => (
                        <div
                          key={part.itemId}
                          className="flex items-center justify-between gap-2 text-[10.5px] text-slate-800"
                        >
                          <span>• {part.name}</span>
                          <span className="font-mono tabular-nums font-bold text-rose-700">
                            × {part.quantity}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="text-[10.5px] text-slate-600 pt-0.5">
                    <span className="font-bold text-slate-800">المهندس: </span>
                    <span>{op.engineerName}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      <ReportFilterDialogShell
        isOpen={showFiltersDialog}
        title="تصفية تقرير العمليات على جهاز محدد"
        subtitle="اختر الإدارة ثم الموظف ثم الجهاز بالترتيب التسلسلي، مع إمكانية تحديد الفترة اختيارياً"
        matchedCount={draftMatchedCount}
        onClose={() => {
          setOpenDropdownKey(null);
          setShowFiltersDialog(false);
        }}
        onResetDraft={resetDraftFilters}
        onApply={applyDraftFilters}
        applyDisabled={!draftAllMandatorySelected}
        applyDisabledHint={applyDisabledHint}
      >
        <div className="space-y-4">
          <SmartFilterField
            id="assetops-filter-unit"
            label="1. الإدارة أو الدائرة"
            icon={<Building2 className="w-3.5 h-3.5 text-slate-400" />}
            value={draftUnitId}
            onChange={(val) => {
              setDraftUnitId(val);
              setDraftEmployeeId('');
              setDraftAssetId('');
              setOpenDropdownKey(null);
            }}
            options={unitOptions}
            isOpen={openDropdownKey === 'unit'}
            onToggleOpen={() => setOpenDropdownKey((p) => (p === 'unit' ? null : 'unit'))}
            onClose={() => setOpenDropdownKey(null)}
            required
            placeholder="اختر الإدارة أو الدائرة..."
            emptyMessage="لا توجد إدارات أو دوائر مسجلة"
          />

          <SmartFilterField
            id="assetops-filter-employee"
            label="2. الموظف"
            icon={<User className="w-3.5 h-3.5 text-slate-400" />}
            value={draftEmployeeId}
            onChange={(val) => {
              setDraftEmployeeId(val);
              setDraftAssetId('');
              setOpenDropdownKey(null);
            }}
            options={draftEmployeeOptions}
            isOpen={openDropdownKey === 'employee'}
            onToggleOpen={() => setOpenDropdownKey((p) => (p === 'employee' ? null : 'employee'))}
            onClose={() => setOpenDropdownKey(null)}
            required
            disabled={!draftUnitId}
            disabledHint="اختر الإدارة أو الدائرة أولاً"
            placeholder="اختر الموظف ضمن الإدارة المحددة..."
            emptyMessage="لا يوجد موظفون مسجلون في هذه الإدارة أو الدائرة"
          />

          <SmartFilterField
            id="assetops-filter-asset"
            label="3. الجهاز"
            icon={<Cpu className="w-3.5 h-3.5 text-slate-400" />}
            value={draftAssetId}
            onChange={(val) => {
              setDraftAssetId(val);
              setOpenDropdownKey(null);
            }}
            options={draftAssetOptions}
            isOpen={openDropdownKey === 'asset'}
            onToggleOpen={() => setOpenDropdownKey((p) => (p === 'asset' ? null : 'asset'))}
            onClose={() => setOpenDropdownKey(null)}
            required
            disabled={!draftEmployeeId}
            disabledHint="اختر الموظف أولاً"
            placeholder="اختر الجهاز المعين للموظف..."
            emptyMessage="لا توجد أجهزة معينة لهذا الموظف"
          />
        </div>

        <div className="pt-3 border-t border-slate-100 space-y-2">
          <span className="block text-[11px] font-bold text-slate-500">
            4. الفترة الزمنية (اختياري)
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="assetops-from"
                  className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]"
                >
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>من تاريخ</span>
                </label>
                {draftDateFrom && (
                  <button
                    type="button"
                    onClick={() => setDraftDateFrom('')}
                    className="text-[10px] font-bold text-rose-600 cursor-pointer"
                  >
                    مسح
                  </button>
                )}
              </div>
              <input
                id="assetops-from"
                type="date"
                value={draftDateFrom}
                onChange={(e) => setDraftDateFrom(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4A90D9] focus:bg-white cursor-pointer"
              />
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="assetops-to"
                  className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]"
                >
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>إلى تاريخ</span>
                </label>
                {draftDateTo && (
                  <button
                    type="button"
                    onClick={() => setDraftDateTo('')}
                    className="text-[10px] font-bold text-rose-600 cursor-pointer"
                  >
                    مسح
                  </button>
                )}
              </div>
              <input
                id="assetops-to"
                type="date"
                value={draftDateTo}
                onChange={(e) => setDraftDateTo(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#4A90D9] focus:bg-white cursor-pointer"
              />
            </div>
          </div>
        </div>
      </ReportFilterDialogShell>

      <ReportPdfExportControl
        disabled={!hasAllMandatoryFilters}
        recordCount={filteredOps.length}
        smartPdfFileName={smartPdfFileName}
        pdfPagesContainerRef={pdfPagesContainerRef}
        onStatusChange={setExportStatus}
      />

      <div
        ref={pdfPagesContainerRef}
        aria-hidden="true"
        className="fixed -left-[10000px] top-0 pointer-events-none select-none"
      >
        {paginatedPages.map((pageRows, pageIdx) => (
          <div
            key={pageIdx}
            data-pdf-page="true"
            dir="rtl"
            className="w-[794px] h-[1123px] bg-white text-slate-900 p-8 flex flex-col justify-between font-sans"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b-2 border-slate-800">
                <div>
                  <p className="text-[11px] font-bold text-slate-600">
                    المحكمة العليا — الإدارة العامة لتقنية المعلومات
                  </p>
                  <h1 className="text-lg font-extrabold text-slate-900 mt-0.5">
                    تقرير العمليات على جهاز محدد
                  </h1>
                </div>
                <div className="text-left text-[11px] text-slate-600 space-y-0.5">
                  <div>
                    تاريخ الإصدار:{' '}
                    <span className="font-mono font-bold text-slate-900">
                      {new Date().toLocaleDateString('ar-SA')}
                    </span>
                  </div>
                  <div>
                    أعدّه: <span className="font-bold text-slate-900">{currentExporterName}</span>
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-300 grid grid-cols-3 gap-3 text-[11px]">
                <div>
                  <span className="text-slate-500 font-bold block">اسم الجهاز:</span>
                  <span className="font-extrabold text-slate-900">
                    {selectedAssetObj
                      ? `${selectedAssetObj.display_name} (${selectedAssetObj.asset_tag})`
                      : 'غير محدد'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 font-bold block">الموظف:</span>
                  <span className="font-extrabold text-slate-900">
                    {selectedEmployeeObj?.full_name || 'غير محدد'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 font-bold block">الإدارة أو الدائرة:</span>
                  <span className="font-extrabold text-slate-900">
                    {selectedUnitObj?.name || 'غير محدد'}
                  </span>
                </div>
                {(dateFrom || dateTo) && (
                  <div className="col-span-3 pt-1.5 border-t border-slate-200 text-[10.5px] text-slate-700">
                    <span className="font-bold">الفترة المحددة: </span>
                    <span>
                      {dateFrom && dateTo
                        ? `من ${dateFrom} إلى ${dateTo}`
                        : dateFrom
                        ? `من ${dateFrom}`
                        : `إلى ${dateTo}`}
                    </span>
                  </div>
                )}
              </div>

              <table className="w-full text-right border-collapse text-[10px] border border-slate-300">
                <thead>
                  <tr className="bg-slate-800 text-white">
                    <th className="py-2 px-2 border border-slate-700">#</th>
                    <th className="py-2 px-2 border border-slate-700">المشكلة حسب التذكرة</th>
                    <th className="py-2 px-2 border border-slate-700">ملاحظات الإنجاز للمهندس</th>
                    <th className="py-2 px-2 border border-slate-700">القطع المصروفة</th>
                    <th className="py-2 px-2 border border-slate-700">المهندس</th>
                    <th className="py-2 px-2 border border-slate-700">التاريخ والحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-6 px-3 text-center text-slate-500 border border-slate-200"
                      >
                        لا توجد عمليات مسجلة على هذا الجهاز ضمن الفترة المحددة
                      </td>
                    </tr>
                  ) : (
                    pageRows.map((op, rowIdx) => {
                      const globalIdx = pageIdx * ROWS_PER_PAGE + rowIdx + 1;
                      return (
                        <tr
                          key={op.id}
                          className={`${rowIdx % 2 === 0 ? 'bg-white' : 'bg-slate-50'} align-top`}
                        >
                          <td className="py-2 px-2 border border-slate-200 font-mono">{globalIdx}</td>
                          <td className="py-2 px-2 border border-slate-200">
                            <div className="font-bold text-slate-900">{op.issueTitle}</div>
                            {op.issueDescription && op.issueDescription !== op.issueTitle && (
                              <div className="text-[9.5px] text-slate-600 mt-0.5">
                                {op.issueDescription}
                              </div>
                            )}
                            <div className="text-[9px] font-mono text-slate-500 mt-0.5">
                              {op.ticketNumber}
                            </div>
                          </td>
                          <td className="py-2 px-2 border border-slate-200 text-slate-700 leading-relaxed">
                            {op.completionNotes}
                          </td>
                          <td className="py-2 px-2 border border-slate-200">
                            {op.parts.length === 0 ? (
                              <span className="text-slate-400">لا توجد</span>
                            ) : (
                              <div className="space-y-0.5">
                                {op.parts.map((part) => (
                                  <div key={part.itemId} className="leading-snug">
                                    • {part.name}{' '}
                                    <span className="font-mono font-bold">(× {part.quantity})</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-2 border border-slate-200 font-semibold">
                            {op.engineerName}
                          </td>
                          <td className="py-2 px-2 border border-slate-200 whitespace-nowrap">
                            <div className="font-mono font-bold text-slate-900 leading-tight">
                              {formatDateArabic(op.timestamp)}
                            </div>
                            <div className="font-bold text-slate-700 leading-tight mt-0.5">
                              {op.statusLabel}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-500">
              <span>نظام إدارة الأصول والدعم الفني — تقرير العمليات على جهاز محدد</span>
              <span className="font-mono">
                صفحة {pageIdx + 1} من {paginatedPages.length}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
