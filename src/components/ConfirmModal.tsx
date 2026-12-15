import React, { useEffect } from 'react';
import {
  Trash2,
  AlertTriangle,
  Info,
  CheckCircle2,
  ShieldAlert,
  X,
} from 'lucide-react';

export type ConfirmDialogVariant = 'danger' | 'warning' | 'info' | 'success';

export interface ConfirmModalProps {
  isOpen: boolean;
  title?: string;
  subtitle?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isDanger?: boolean;
  variant?: ConfirmDialogVariant;
  onConfirm: () => void;
  onClose: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title = 'تأكيد الإجراء',
  subtitle = 'يرجى المراجعة والتأكيد للمتابعة',
  message,
  confirmText = 'نعم، تأكيد',
  cancelText = 'إلغاء',
  isDanger,
  variant,
  onConfirm,
  onClose,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Resolve visual variant (backward compatible with isDanger)
  const resolvedVariant: ConfirmDialogVariant =
    variant ?? (isDanger === false ? 'info' : 'danger');

  const variantStyles = {
    danger: {
      topBar: 'from-rose-500 via-rose-600 to-rose-500',
      iconBox: 'bg-rose-50 text-rose-600 border-rose-200/80',
      icon: <Trash2 className="w-5 h-5" />,
      confirmBtn:
        'bg-rose-600 hover:bg-rose-700 shadow-rose-600/25 focus:ring-rose-500',
      badge: 'إجراء حساس',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    },
    warning: {
      topBar: 'from-amber-400 via-amber-500 to-amber-400',
      iconBox: 'bg-amber-50 text-amber-600 border-amber-200/80',
      icon: <AlertTriangle className="w-5 h-5" />,
      confirmBtn:
        'bg-amber-600 hover:bg-amber-700 shadow-amber-600/25 focus:ring-amber-500',
      badge: 'تنبيه وتأكيد',
      badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    },
    info: {
      topBar: 'from-[#4A90D9] via-sky-500 to-[#4A90D9]',
      iconBox: 'bg-[#D6E8FA]/70 text-[#4A90D9] border-[#4A90D9]/25',
      icon: <Info className="w-5 h-5" />,
      confirmBtn:
        'bg-[#4A90D9] hover:bg-[#3a7bc8] shadow-[#4A90D9]/25 focus:ring-[#4A90D9]',
      badge: 'تأكيد العملية',
      badgeClass: 'bg-[#D6E8FA]/60 text-[#2b6cb0] border-[#4A90D9]/25',
    },
    success: {
      topBar: 'from-emerald-500 via-emerald-600 to-emerald-500',
      iconBox: 'bg-emerald-50 text-emerald-600 border-emerald-200/80',
      icon: <CheckCircle2 className="w-5 h-5" />,
      confirmBtn:
        'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/25 focus:ring-emerald-500',
      badge: 'اعتماد وتنفيذ',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    },
  }[resolvedVariant];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
      className="fixed inset-0 z-[9999] bg-[#1A1A2E]/55 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="glass-card-t1 rounded-3xl max-w-md w-full overflow-hidden border border-white/80 shadow-2xl text-right animate-in zoom-in-95 duration-150"
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Identity Accent Strip */}
        <div className={`h-1.5 w-full bg-gradient-to-r ${variantStyles.topBar}`} />

        <div className="p-6 space-y-4">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`p-3 rounded-2xl border shrink-0 shadow-xs ${variantStyles.iconBox}`}
              >
                {variantStyles.icon}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3
                    id="confirm-dialog-title"
                    className="text-base font-extrabold text-[#1A1A2E] leading-snug"
                  >
                    {title}
                  </h3>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${variantStyles.badgeClass}`}
                  >
                    {variantStyles.badge}
                  </span>
                </div>
                <p className="text-[11px] text-[#4A4A5A] mt-0.5 font-medium">{subtitle}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Message Body */}
          <div className="p-4 rounded-2xl bg-slate-50/90 border border-slate-200/80 text-xs sm:text-sm text-[#1A1A2E] leading-relaxed whitespace-pre-line font-medium">
            <div className="flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <span className="flex-1">{message}</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl glass-button-t4 border border-slate-200 text-[#4A4A5A] hover:text-[#1A1A2E] text-xs font-bold transition-all cursor-pointer"
            >
              {cancelText}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              autoFocus
              className={`px-5 py-2.5 rounded-xl text-white text-xs font-bold transition-all shadow-md cursor-pointer active:scale-95 focus:outline-none focus:ring-2 focus:ring-offset-1 ${variantStyles.confirmBtn}`}
            >
              {confirmText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
