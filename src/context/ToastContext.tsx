import React, { createContext, useCallback, useContext, useEffect, useRef, useState, ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  title?: string;
}

export interface ToastContextType {
  showToast: (type: ToastType, message: string, options?: { title?: string; duration?: number }) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const dismissToast = useCallback((id: string) => {
    if (timersRef.current[id]) {
      clearTimeout(timersRef.current[id]);
      delete timersRef.current[id];
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (type: ToastType, message: string, options?: { title?: string; duration?: number }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const defaultDuration = type === 'error' || type === 'warning' ? 6500 : 3800;
      const duration = options?.duration ?? defaultDuration;

      setToasts((prev) => [...prev.slice(-3), { id, type, message, title: options?.title }]);

      if (duration > 0) {
        timersRef.current[id] = setTimeout(() => {
          dismissToast(id);
        }, duration);
      }
    },
    [dismissToast]
  );

  useEffect(() => {
    return () => {
      Object.values(timersRef.current).forEach((timer) => clearTimeout(timer));
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast, dismissToast }}>
      {children}
      {toasts.length > 0 && (
        <div
          dir="rtl"
          aria-live="polite"
          className="fixed bottom-24 sm:bottom-6 left-4 right-4 sm:right-auto sm:left-6 z-[120] flex flex-col gap-2.5 sm:w-[390px] max-w-[calc(100vw-2rem)] pointer-events-none"
        >
          {toasts.map((toast) => {
            const isError = toast.type === 'error';
            const isSuccess = toast.type === 'success';
            const isWarning = toast.type === 'warning';

            const containerStyle = isSuccess
              ? 'border-emerald-200/90 shadow-emerald-900/10'
              : isError
              ? 'border-rose-200/90 shadow-rose-900/15'
              : isWarning
              ? 'border-amber-200/90 shadow-amber-900/10'
              : 'border-blue-200/90 shadow-blue-900/10';

            const badgeStyle = isSuccess
              ? 'bg-emerald-100 text-emerald-700'
              : isError
              ? 'bg-rose-100 text-rose-600'
              : isWarning
              ? 'bg-amber-100 text-amber-700'
              : 'bg-blue-100 text-[#4A90D9]';

            const defaultTitle = isSuccess
              ? 'تمت العملية بنجاح'
              : isError
              ? 'تعذر تنفيذ الإجراء'
              : isWarning
              ? 'تنبيه'
              : 'إشعار';

            return (
              <div
                key={toast.id}
                role={isError || isWarning ? 'alert' : 'status'}
                className={`pointer-events-auto bg-white/95 backdrop-blur-xl rounded-2xl border p-3.5 shadow-2xl flex items-start gap-3 animate-in slide-in-from-bottom-3 duration-200 ${containerStyle}`}
              >
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${badgeStyle}`}>
                  {isSuccess ? (
                    <CheckCircle2 className="w-5 h-5" />
                  ) : isError || isWarning ? (
                    <AlertTriangle className="w-5 h-5" />
                  ) : (
                    <Info className="w-5 h-5" />
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-xs font-extrabold text-[#1A1A2E]">
                    {toast.title || defaultTitle}
                  </p>
                  <p className="text-xs font-semibold text-[#4A4A5A] mt-0.5 leading-relaxed break-words">
                    {toast.message}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer shrink-0"
                  aria-label="إغلاق الإشعار"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
};

export const useToast = (): ToastContextType => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
