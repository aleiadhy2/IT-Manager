import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  SlidersHorizontal,
  RotateCcw,
  FileText,
  FolderOpen,
  FolderCheck,
  Smartphone,
  Download,
  X,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  Check,
  Search,
} from 'lucide-react';
import { toJpeg } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { MaintenanceTicket } from '../../types';

export interface FilterOptionItem {
  id: string;
  label: string;
  sublabel?: string;
  dotClass?: string;
}

export interface ActiveFilterChip {
  key: string;
  label: string;
  value: string;
}

export const COLORED_BUTTON_PALETTES = [
  {
    dot: 'bg-sky-600',
    activeClass: 'bg-sky-600 text-white border-sky-600 shadow-xs',
    inactiveClass: 'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100',
  },
  {
    dot: 'bg-emerald-600',
    activeClass: 'bg-emerald-600 text-white border-emerald-600 shadow-xs',
    inactiveClass: 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100',
  },
  {
    dot: 'bg-amber-500',
    activeClass: 'bg-amber-500 text-white border-amber-500 shadow-xs',
    inactiveClass: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100',
  },
  {
    dot: 'bg-violet-600',
    activeClass: 'bg-violet-600 text-white border-violet-600 shadow-xs',
    inactiveClass: 'bg-violet-50 text-violet-800 border-violet-200 hover:bg-violet-100',
  },
  {
    dot: 'bg-orange-500',
    activeClass: 'bg-orange-500 text-white border-orange-500 shadow-xs',
    inactiveClass: 'bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-100',
  },
] as const;

export const ALL_BUTTON_PALETTE = {
  dot: 'bg-slate-400',
  activeClass: 'bg-slate-800 text-white border-slate-800 shadow-xs',
  inactiveClass: 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100',
} as const;

export const STATUS_OPTIONS: FilterOptionItem[] = [
  { id: 'all', label: 'الكل', dotClass: 'bg-slate-400' },
  { id: 'submitted', label: 'مقدمة', dotClass: 'bg-sky-600' },
  { id: 'in_progress', label: 'قيد التنفيذ', dotClass: 'bg-blue-600' },
  { id: 'awaiting_parts_approval', label: 'بانتظار اعتماد القطع', dotClass: 'bg-amber-500' },
  { id: 'parts_approved', label: 'اعتماد القطع', dotClass: 'bg-emerald-600' },
  { id: 'parts_partially_approved', label: 'قبول جزئي للقطع', dotClass: 'bg-indigo-600' },
  { id: 'parts_rejected', label: 'قطع معادة', dotClass: 'bg-rose-600' },
  { id: 'completion_submitted', label: 'مراجعة الإنجاز', dotClass: 'bg-violet-600' },
  { id: 'completed', label: 'مكتملة', dotClass: 'bg-emerald-600' },
  { id: 'returned_for_revision', label: 'معادة للمراجعة', dotClass: 'bg-orange-500' },
  { id: 'cancelled', label: 'ملغاة', dotClass: 'bg-slate-500' },
];

export const getStatusLabel = (status: string): string => {
  return STATUS_OPTIONS.find((s) => s.id === status)?.label || status;
};

export const getStatusStyle = (status: string): string => {
  switch (status) {
    case 'submitted':
      return 'text-sky-700';
    case 'in_progress':
      return 'text-blue-700';
    case 'awaiting_parts_approval':
      return 'text-amber-700';
    case 'parts_approved':
    case 'completed':
      return 'text-emerald-700';
    case 'parts_partially_approved':
      return 'text-indigo-700';
    case 'parts_rejected':
      return 'text-rose-700';
    case 'completion_submitted':
      return 'text-violet-700';
    case 'returned_for_revision':
      return 'text-orange-700';
    case 'cancelled':
      return 'text-slate-600';
    default:
      return 'text-slate-700';
  }
};

export const getPriorityLabel = (priority?: string): string => {
  switch (priority) {
    case 'critical':
      return 'حرجة';
    case 'high':
      return 'عالية';
    case 'medium':
      return 'متوسطة';
    case 'low':
      return 'منخفضة';
    default:
      return priority || 'متوسطة';
  }
};

export const sanitizeFileSegment = (value: string): string => {
  return value
    .trim()
    .replace(/[\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, '_');
};

export const formatDateArabic = (ts?: number | string | null): string => {
  if (!ts) return '—';
  const d = new Date(ts);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('ar-SA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
};

export const getTicketTechIds = (t: MaintenanceTicket): string[] => {
  if (Array.isArray(t.assigned_technician_ids) && t.assigned_technician_ids.length > 0) {
    return t.assigned_technician_ids.filter(Boolean);
  }
  return t.assigned_technician_id ? [t.assigned_technician_id] : [];
};

/* ========================================================================= */
/* SMART FILTER FIELD (Colored buttons for <5 items, Custom dropdown >=5)    */
/* ========================================================================= */
interface SmartFilterFieldProps {
  id: string;
  label: string;
  icon: React.ReactNode;
  value: string;
  onChange: (val: string) => void;
  options: FilterOptionItem[];
  isOpen: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  dropUpOnMobile?: boolean;
  required?: boolean;
  allowClear?: boolean;
  placeholder?: string;
  disabled?: boolean;
  disabledHint?: string;
  emptyMessage?: string;
  inlineMenu?: boolean;
}

export const SmartFilterField: React.FC<SmartFilterFieldProps> = ({
  id,
  label,
  icon,
  value,
  onChange,
  options,
  isOpen,
  onToggleOpen,
  onClose,
  dropUpOnMobile = false,
  required = false,
  allowClear,
  placeholder = 'الكل',
  disabled = false,
  disabledHint,
  emptyMessage = 'لا توجد خيارات متاحة',
  inlineMenu = true,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const nonAllCount = useMemo(
    () => options.filter((o) => o.id !== 'all').length,
    [options]
  );
  const useColoredButtons = !disabled && options.length > 0 && nonAllCount < 5;
  const canClear = allowClear ?? !required;

  useEffect(() => {
    if (!isOpen || disabled) {
      setSearchQuery('');
      return;
    }
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen, disabled, onClose]);

  const selectedOption = options.find((o) => o.id === value);

  const filteredMenuOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.sublabel && opt.sublabel.toLowerCase().includes(q))
    );
  }, [options, searchQuery]);

  if (disabled) {
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-bold text-slate-400">
            {icon}
            <span>{label}</span>
            {required && <span className="text-rose-500 text-[10px] font-extrabold">* إجباري</span>}
          </span>
        </div>
        <div className="w-full h-10 px-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-400 flex items-center justify-between gap-2 cursor-not-allowed">
          <span className="truncate">{disabledHint || placeholder}</span>
          <ChevronDown className="w-4 h-4 text-slate-300 shrink-0" />
        </div>
      </div>
    );
  }

  if (options.length === 0) {
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
            {icon}
            <span>{label}</span>
            {required && <span className="text-rose-600 text-[10px] font-extrabold">* إجباري</span>}
          </span>
        </div>
        <div className="w-full min-h-10 px-3 py-2 rounded-xl border border-amber-200 bg-amber-50/70 text-[11px] font-bold text-amber-800 flex items-center gap-2">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>{emptyMessage}</span>
        </div>
      </div>
    );
  }

  if (useColoredButtons) {
    let colorIdx = 0;
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
            {icon}
            <span>{label}</span>
            {required && <span className="text-rose-600 text-[10px] font-extrabold">* إجباري</span>}
          </span>
          <span className="text-[10px] font-mono tabular-nums text-slate-400">
            {nonAllCount} {nonAllCount === 1 ? 'خيار' : 'خيارات'}
          </span>
        </div>
        <div
          role="radiogroup"
          aria-label={label}
          className="p-2 rounded-xl bg-slate-50 border border-slate-200/90 flex flex-wrap items-center gap-1.5"
        >
          {options.map((opt) => {
            const isAll = opt.id === 'all';
            const palette = isAll
              ? ALL_BUTTON_PALETTE
              : COLORED_BUTTON_PALETTES[colorIdx++ % COLORED_BUTTON_PALETTES.length];
            const isActive = value === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={isActive}
                onClick={() => onChange(opt.id)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A90D9] ${
                  isActive ? palette.activeClass : palette.inactiveClass
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isActive ? 'bg-white' : palette.dot
                  }`}
                />
                <span>{opt.label}</span>
                {opt.sublabel && (
                  <span
                    className={`text-[10px] font-mono ${
                      isActive ? 'text-white/85' : 'text-slate-500'
                    }`}
                  >
                    ({opt.sublabel})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="space-y-1.5 relative">
      <label
        htmlFor={id}
        className="flex items-center justify-between gap-2 text-xs font-bold text-[#0F172A]"
      >
        <span className="flex items-center gap-1.5">
          {icon}
          <span>{label}</span>
          {required && <span className="text-rose-600 text-[10px] font-extrabold">* إجباري</span>}
        </span>
        {canClear && value && value !== 'all' && (
          <button
            type="button"
            onClick={() => {
              onChange('all');
              onClose();
            }}
            className="text-[10px] font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
          >
            مسح
          </button>
        )}
      </label>

      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={onToggleOpen}
        className={`w-full h-10 px-3 rounded-xl border text-xs flex items-center justify-between gap-2 transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A90D9] ${
          isOpen
            ? 'bg-white border-[#4A90D9] ring-2 ring-[#4A90D9]/15 shadow-xs'
            : 'bg-slate-50 hover:bg-white border-slate-200'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              selectedOption?.dotClass ||
              (!value || value === 'all' ? 'bg-slate-400' : 'bg-[#4A90D9]')
            }`}
          />
          <span
            className={`truncate ${
              !selectedOption || value === 'all'
                ? 'text-slate-500 font-semibold'
                : 'text-[#0F172A] font-bold'
            }`}
          >
            {selectedOption?.label || placeholder}
          </span>
          {selectedOption?.sublabel && (
            <span className="text-[10px] text-slate-400 font-mono truncate shrink-0">
              ({selectedOption.sublabel})
            </span>
          )}
        </span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-[#4A90D9]' : 'text-slate-400'
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label={label}
          className={
            inlineMenu
              ? 'relative z-50 mt-1.5 bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden'
              : `absolute right-0 left-0 z-50 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden ${
                  dropUpOnMobile
                    ? 'bottom-full mb-1.5 sm:bottom-auto sm:top-full sm:mt-1.5 sm:mb-0'
                    : 'top-full mt-1.5'
                }`
          }
        >
          {options.length >= 6 && (
            <div className="p-2 border-b border-slate-100 bg-slate-50/80">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`ابحث في ${label}...`}
                  autoFocus
                  className="w-full h-8 pr-8 pl-2.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#4A90D9] focus:ring-1 focus:ring-[#4A90D9]"
                />
              </div>
            </div>
          )}

          <div className="max-h-52 overflow-y-auto p-1.5 space-y-0.5">
            {filteredMenuOptions.length === 0 ? (
              <div className="py-4 text-center text-[11px] text-slate-400">
                لا توجد نتائج مطابقة
              </div>
            ) : (
              filteredMenuOptions.map((opt, idx) => {
                const isSelected = value === opt.id;
                const dotColor =
                  opt.dotClass ||
                  (opt.id === 'all'
                    ? 'bg-slate-400'
                    : COLORED_BUTTON_PALETTES[idx % COLORED_BUTTON_PALETTES.length].dot);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.id);
                      onClose();
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg text-right text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-sky-50 text-sky-900 font-bold'
                        : 'text-slate-700 hover:bg-slate-50 font-medium'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
                      <span className="truncate">{opt.label}</span>
                      {opt.sublabel && (
                        <span className="text-[10px] text-slate-400 truncate shrink-0">
                          ({opt.sublabel})
                        </span>
                      )}
                    </span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#4A90D9] shrink-0" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* ========================================================================= */
/* SHARED SUMMARY ROW (4 cards in single row matching Report Button style)   */
/* ========================================================================= */
export interface SummaryCardSpec {
  key: string;
  label: string;
  mobileLabel?: string;
  value: string | number;
  gradientClass: string;
  borderClass: string;
  labelColorClass: string;
  valueColorClass: string;
  iconColorClass: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean }>;
}

export const ReportSummaryRow: React.FC<{ cards: SummaryCardSpec[] }> = ({ cards }) => (
  <section aria-label="ملخص نتائج الاستعلام" className="grid grid-cols-4 gap-2 sm:gap-3">
    {cards.map((card) => {
      const IconComp = card.icon;
      return (
        <div
          key={card.key}
          className={`relative overflow-hidden bg-gradient-to-l ${card.gradientClass} rounded-xl sm:rounded-2xl px-2.5 py-2.5 sm:px-4 sm:py-3 border ${card.borderClass} shadow-[0_8px_20px_-6px_rgba(15,23,42,0.16)]`}
        >
          <div className="relative z-10 min-w-0">
            <span className={`text-[10px] sm:text-xs font-black ${card.labelColorClass} block truncate`}>
              {card.mobileLabel ? (
                <>
                  <span className="sm:hidden">{card.mobileLabel}</span>
                  <span className="hidden sm:inline">{card.label}</span>
                </>
              ) : (
                card.label
              )}
            </span>
            <span
              className={`text-base sm:text-2xl font-black ${card.valueColorClass} font-mono tabular-nums mt-0.5 block leading-tight`}
            >
              {card.value}
            </span>
          </div>
          <IconComp
            className={`pointer-events-none absolute -left-2 sm:left-1 top-1/2 -translate-y-1/2 -rotate-12 w-16 h-16 sm:w-24 sm:h-24 ${card.iconColorClass} opacity-[0.30] sm:opacity-[0.39]`}
            strokeWidth={1.5}
            aria-hidden={true}
          />
        </div>
      );
    })}
  </section>
);

/* ========================================================================= */
/* SHARED REPORT WORKSPACE HEADER + ACTIVE FILTER CHIPS                      */
/* ========================================================================= */
interface ReportWorkspaceHeaderProps {
  title: string;
  subtitle: string;
  onBack: () => void;
  hasActiveFilters: boolean;
  activeFiltersSummary: ActiveFilterChip[];
  onResetFilters: () => void;
  onClearSingleFilter: (key: string) => void;
  onOpenFiltersDialog: () => void;
  exportStatus: { type: 'success' | 'error'; message: string } | null;
  onDismissExportStatus: () => void;
}

export const ReportWorkspaceHeader: React.FC<ReportWorkspaceHeaderProps> = ({
  title,
  subtitle,
  onBack,
  hasActiveFilters,
  activeFiltersSummary,
  onResetFilters,
  onClearSingleFilter,
  onOpenFiltersDialog,
  exportStatus,
  onDismissExportStatus,
}) => (
  <>
    <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start sm:items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          className="px-3 py-2 rounded-xl bg-white/95 hover:bg-white border border-slate-200 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <ArrowRight className="w-4 h-4" />
          <span>التقارير</span>
        </button>

        <div className="space-y-0.5">
          <h2 className="text-lg sm:text-2xl font-extrabold text-[#0F172A] tracking-tight">
            {title}
          </h2>
          <p className="text-xs text-[#475569]">{subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 self-start sm:self-auto">
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="px-3 py-2 rounded-xl bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة ضبط</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenFiltersDialog}
          className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-slate-800 text-white text-xs font-extrabold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-xs shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4A90D9]"
        >
          <SlidersHorizontal className="w-4 h-4 text-sky-400" />
          <span>تصفية البحث</span>
          {hasActiveFilters && (
            <span className="px-1.5 py-0.5 rounded-md bg-sky-500 text-white font-mono tabular-nums text-[10px] font-extrabold">
              {activeFiltersSummary.length}
            </span>
          )}
        </button>
      </div>
    </header>

    {hasActiveFilters && (
      <section
        aria-label="الفلاتر المطبقة"
        className="bg-white/95 rounded-2xl border border-slate-200/90 px-3.5 py-2.5 flex flex-wrap items-center gap-2"
      >
        <span className="text-[11px] font-bold text-slate-500 ml-1">الفلاتر النشطة:</span>
        {activeFiltersSummary.map((item) => (
          <span
            key={item.key}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-sky-900 text-[11px] font-bold"
          >
            <span className="text-sky-700">{item.label}:</span>
            <span>{item.value}</span>
            <button
              type="button"
              onClick={() => onClearSingleFilter(item.key)}
              className="p-0.5 rounded hover:bg-sky-200/70 text-sky-700 cursor-pointer"
              aria-label={`إزالة فلتر ${item.label}`}
            >
              <X className="w-3 h-3" />
            </button>
          </span>
        ))}
      </section>
    )}

    {exportStatus && (
      <div
        role="status"
        className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-xs sm:text-sm font-bold ${
          exportStatus.type === 'success'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : 'bg-rose-50 border-rose-200 text-rose-800'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {exportStatus.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span className="truncate">{exportStatus.message}</span>
        </div>
        <button
          type="button"
          onClick={onDismissExportStatus}
          className="p-1 rounded-lg hover:bg-black/5 cursor-pointer shrink-0"
          aria-label="إغلاق التنبيه"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    )}
  </>
);

/* ========================================================================= */
/* SHARED POPUP FILTER DIALOG SHELL                                          */
/* ========================================================================= */
interface ReportFilterDialogShellProps {
  isOpen: boolean;
  title: string;
  subtitle: string;
  matchedCount: number;
  onClose: () => void;
  onResetDraft: () => void;
  onApply: () => void;
  applyDisabled?: boolean;
  applyDisabledHint?: string;
  children: React.ReactNode;
}

export const ReportFilterDialogShell: React.FC<ReportFilterDialogShellProps> = ({
  isOpen,
  title,
  subtitle,
  matchedCount,
  onClose,
  onResetDraft,
  onApply,
  applyDisabled = false,
  applyDisabledHint,
  children,
}) => {
  if (!isOpen) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-filters-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-white rounded-t-3xl sm:rounded-2xl max-w-2xl w-full border border-slate-200 shadow-2xl flex flex-col max-h-[90vh] sm:max-h-[90vh]">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-50 border border-sky-200 text-[#4A90D9] flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-4 h-4" />
            </div>
            <div>
              <h3 id="report-filters-dialog-title" className="text-sm font-extrabold text-[#0F172A]">
                {title}
              </h3>
              <p className="text-[11px] text-slate-500">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            aria-label="إغلاق نافذة التصفية"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">{children}</div>

        {applyDisabled && applyDisabledHint && (
          <div className="px-5 py-2 bg-amber-50 border-t border-amber-200/80 text-[11px] font-bold text-amber-800 flex items-center gap-2 shrink-0">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>{applyDisabledHint}</span>
          </div>
        )}

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 shrink-0 rounded-b-2xl">
          <button
            type="button"
            onClick={onResetDraft}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة ضبط الكل</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={onApply}
              disabled={applyDisabled}
              className="px-4 py-2 rounded-xl bg-[#4A90D9] hover:bg-[#3a7bc8] text-white text-xs font-extrabold inline-flex items-center gap-2 transition-colors cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span>عرض النتائج</span>
              <span className="px-1.5 py-0.5 rounded-md bg-white/20 font-mono tabular-nums text-[10px]">
                {matchedCount}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ========================================================================= */
/* SHARED FLOATING RED PDF BUTTON + PHONE FOLDER SAVE DIALOG                 */
/* ========================================================================= */
interface ReportPdfExportControlProps {
  disabled: boolean;
  recordCount: number;
  smartPdfFileName: string;
  pdfPagesContainerRef: React.RefObject<HTMLDivElement | null>;
  onStatusChange: (status: { type: 'success' | 'error'; message: string } | null) => void;
}

export const ReportPdfExportControl: React.FC<ReportPdfExportControlProps> = ({
  disabled,
  recordCount,
  smartPdfFileName,
  pdfPagesContainerRef,
  onStatusChange,
}) => {
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  const buildPdfDocument = async (): Promise<jsPDF> => {
    const container = pdfPagesContainerRef.current;
    if (!container) throw new Error('تعذر تجهيز صفحات التقرير للتصدير');

    const pageElements = Array.from(
      container.querySelectorAll<HTMLElement>('[data-pdf-page="true"]')
    );
    if (pageElements.length === 0) throw new Error('لا توجد صفحات صالحة للتصدير');

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    for (let i = 0; i < pageElements.length; i++) {
      if (i > 0) pdf.addPage('a4', 'portrait');
      const imgData = await toJpeg(pageElements[i], {
        quality: 0.96,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
        skipFonts: true,
      });
      pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
    }

    return pdf;
  };

  const handleSaveToPickedPhoneFolder = async (
    mode: 'picker' | 'downloads' | 'documents',
    folderLabel: string
  ) => {
    if (isExporting) return;
    setIsExporting(true);
    onStatusChange(null);

    try {
      const hasDirectoryPicker = typeof (window as any).showDirectoryPicker === 'function';

      if (mode === 'picker' && hasDirectoryPicker) {
        try {
          const dirHandle = await (window as any).showDirectoryPicker({ mode: 'readwrite' });
          const pdf = await buildPdfDocument();
          const pdfBlob = pdf.output('blob');
          const fileHandle = await dirHandle.getFileHandle(smartPdfFileName, { create: true });
          const writable = await fileHandle.createWritable();
          await writable.write(pdfBlob);
          await writable.close();

          setShowSaveDialog(false);
          onStatusChange({
            type: 'success',
            message: `تم حفظ التقرير (${smartPdfFileName}) داخل المجلد "${dirHandle.name}" بنجاح.`,
          });
          setTimeout(() => onStatusChange(null), 5000);
          return;
        } catch (pickerErr: any) {
          if (pickerErr?.name === 'AbortError') {
            setIsExporting(false);
            return;
          }
        }
      }

      const pdf = await buildPdfDocument();
      pdf.save(smartPdfFileName);
      setShowSaveDialog(false);
      onStatusChange({
        type: 'success',
        message: `تم حفظ التقرير باسم "${smartPdfFileName}" في (${folderLabel}) بنجاح.`,
      });
      setTimeout(() => onStatusChange(null), 5000);
    } catch (err: any) {
      console.error('Report PDF export error:', err);
      onStatusChange({
        type: 'error',
        message: err?.message || 'حدث خطأ أثناء حفظ التقرير بصيغة PDF، يرجى المحاولة مرة أخرى.',
      });
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setShowSaveDialog(true)}
        disabled={disabled}
        aria-label="تصدير وحفظ التقرير بصيغة PDF"
        title="حفظ التقرير بصيغة PDF"
        className="fixed bottom-24 md:bottom-8 left-5 md:left-8 z-40 flex items-center gap-2 px-4 py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 active:scale-95 text-white font-extrabold text-xs shadow-xl shadow-rose-900/30 border border-rose-400/40 transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2"
      >
        <FileText className="w-5 h-5 shrink-0" aria-hidden="true" />
        <span className="font-mono tracking-wider font-extrabold">PDF</span>
      </button>

      {showSaveDialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="save-pdf-dialog-title"
          className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div className="bg-white rounded-t-3xl sm:rounded-2xl max-w-md w-full border border-slate-200 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 id="save-pdf-dialog-title" className="text-sm font-extrabold text-[#0F172A]">
                    اختيار موقع حفظ التقرير في الهاتف
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    اختر المجلد ليتم حفظ التقرير مباشرة بالاسم المدمج
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !isExporting && setShowSaveDialog(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-slate-500 font-semibold">
                  <span>اسم الملف الناتج:</span>
                  <span className="font-mono tabular-nums">{recordCount} سجل</span>
                </div>
                <p className="text-xs font-extrabold text-[#0F172A] break-all leading-relaxed">
                  {smartPdfFileName}
                </p>
              </div>

              <div className="space-y-2">
                <span className="block text-xs font-bold text-slate-700">اختر مجلد الحفظ:</span>

                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => handleSaveToPickedPhoneFolder('picker', 'المجلد المحدد في الجهاز')}
                  className="w-full p-3.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <div className="flex items-center gap-3 text-right min-w-0">
                    <FolderOpen className="w-5 h-5 shrink-0" />
                    <div className="min-w-0">
                      <span className="block text-xs font-extrabold">
                        استعراض مجلدات الهاتف / اختيار مجلد
                      </span>
                      <span className="block text-[11px] text-rose-100 truncate">
                        فتح مستعرض المجلدات لاختيار المسار والحفظ مباشرة
                      </span>
                    </div>
                  </div>
                  {isExporting ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <Download className="w-4 h-4 shrink-0" />
                  )}
                </button>

                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => handleSaveToPickedPhoneFolder('downloads', 'التنزيلات / Downloads')}
                  className="w-full p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800 flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <div className="flex items-center gap-3 text-right">
                    <FolderCheck className="w-4 h-4 text-[#4A90D9] shrink-0" />
                    <div>
                      <span className="block text-xs font-bold">مجلد التنزيلات (Downloads)</span>
                      <span className="block text-[11px] text-slate-500">
                        حفظ سريع في تنزيلات الهاتف
                      </span>
                    </div>
                  </div>
                  <Download className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => handleSaveToPickedPhoneFolder('documents', 'المستندات / Documents')}
                  className="w-full p-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800 flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <div className="flex items-center gap-3 text-right">
                    <FolderCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <span className="block text-xs font-bold">مجلد المستندات (Documents)</span>
                      <span className="block text-[11px] text-slate-500">
                        حفظ في مستندات الجهاز
                      </span>
                    </div>
                  </div>
                  <Download className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => setShowSaveDialog(false)}
                className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer disabled:opacity-50"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
