import React from 'react';
import { Bell, Check, X, CheckCircle2, AlertTriangle, Info, Clock } from 'lucide-react';
import { db } from '../data/localDb';
import { InAppNotification } from '../types';

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTicket?: (ticketId: string) => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  isOpen,
  onClose,
  onSelectTicket,
}) => {
  if (!isOpen) return null;

  const notifications = db.getNotifications();

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      <div
        className="absolute inset-0 bg-black/25 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 left-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md glass-card-t1 shadow-2xl p-6 flex flex-col justify-between border-r border-white/80 animate-in slide-in-from-left duration-200">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b pb-3 border-gray-100">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-[#4A90D9]" />
                <h3 className="text-base font-bold text-[#1A1A2E]">صندوق الإشعارات والتنبيهات</h3>
              </div>
              <button
                onClick={onClose}
                className="p-1 rounded-lg hover:bg-gray-100 text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 max-h-[75vh] overflow-y-auto pr-1">
              {notifications.map((notif) => {
                const icon =
                  notif.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : notif.type === 'warning' || notif.type === 'alert' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                  ) : (
                    <Info className="w-4 h-4 text-blue-500" />
                  );

                return (
                  <div
                    key={notif.id}
                    onClick={() => {
                      db.markNotificationAsRead(notif.id);
                      if (notif.reference_id && onSelectTicket) {
                        onSelectTicket(notif.reference_id);
                        onClose();
                      }
                    }}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      notif.is_read
                        ? 'bg-white/60 border-white/70 opacity-80'
                        : 'bg-white border-blue-200 shadow-sm'
                    }`}
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="mt-0.5 shrink-0">{icon}</div>
                      <div className="space-y-1 flex-1">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-[#1A1A2E]">{notif.title}</h4>
                          <span className="text-[10px] text-[#8E8E93] font-mono">
                            {new Date(notif.created_at).toLocaleTimeString('ar-SA')}
                          </span>
                        </div>
                        <p className="text-xs text-[#4A4A5A] leading-relaxed">{notif.message}</p>
                      </div>
                    </div>
                  </div>
                );
              })}

              {notifications.length === 0 && (
                <div className="text-center py-12 text-gray-400 text-xs">
                  لا توجد إشعارات جديدة حالياً
                </div>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-gray-100">
            <button
              onClick={onClose}
              className="w-full py-2.5 rounded-xl glass-button-t4 text-xs font-bold text-[#1A1A2E]"
            >
              إغلاق
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
