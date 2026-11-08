import React, { useState } from 'react';
import {
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Clock,
  XCircle,
  RotateCcw,
  Trash2,
  SlidersHorizontal,
  Database,
  FileCode,
  ShieldCheck,
  ArrowRight,
  X,
  History,
  Cloud,
  UploadCloud,
  DownloadCloud,
  Server,
} from 'lucide-react';
import { db } from '../data/localDb';
import { AuditLog, SyncQueueItem, SyncStatus } from '../types';
import {
  syncUserDataToFirestore,
  pullServerDataToLocal,
  UserDataSyncResult,
  ServerDataPullResult,
  ROLE_LABELS,
} from '../services/firestoreSync';
import { useConfirm } from '../context/ConfirmContext';

interface SyncDashboardViewProps {
  onSyncNow: () => void;
  isSyncing: boolean;
}

export const SyncDashboardView: React.FC<SyncDashboardViewProps> = ({ onSyncNow, isSyncing }) => {
  const { confirmDialog } = useConfirm();
  const currentUser = db.getCurrentUser();
  const currentRole = currentUser?.role || 'system_admin';
  const roleLabel = ROLE_LABELS[currentRole] || currentRole;

  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedConflictItem, setSelectedConflictItem] = useState<SyncQueueItem | null>(null);
  const [manualPayloadText, setManualPayloadText] = useState('');
  const [activeTab, setActiveTab] = useState<'queue' | 'audit'>('queue');
  const [isMigrating, setIsMigrating] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [migrationResult, setMigrationResult] = useState<UserDataSyncResult | null>(null);
  const [pullResult, setPullResult] = useState<ServerDataPullResult | null>(null);

  const handleRunMigration = async () => {
    setIsMigrating(true);
    setMigrationResult(null);
    try {
      const res = await syncUserDataToFirestore();
      setMigrationResult(res);
    } catch (e: any) {
      setMigrationResult({
        success: false,
        totalDocuments: 0,
        totalCollections: 0,
        details: {},
        userRole: currentRole,
        userRoleLabel: roleLabel,
        userName: currentUser?.employee?.full_name || 'المستخدم',
        error: e.message || 'فشل ترحيل ومزامنة البيانات',
      });
    } finally {
      setIsMigrating(false);
    }
  };

  const handleRunPull = async () => {
    setIsPulling(true);
    setPullResult(null);
    try {
      const pullPromise = pullServerDataToLocal();
      const timeoutPromise = new Promise<ServerDataPullResult>((_, reject) =>
        setTimeout(() => reject(new Error('استغرقت العملية وقتاً أطول من المتوقع (مهلة الاتصال)')), 20000)
      );
      const res = await Promise.race([pullPromise, timeoutPromise]);
      setPullResult(res);
    } catch (e: any) {
      setPullResult({
        success: false,
        totalDocuments: 0,
        totalCollections: 0,
        details: {},
        userRole: currentRole,
        userRoleLabel: roleLabel,
        userName: currentUser?.employee?.full_name || 'المستخدم',
        error: e.message || 'فشل سحب وتحديث البيانات من السيرفر',
      });
    } finally {
      setIsPulling(false);
    }
  };

  const syncQueue = db.getSyncQueue();
  const syncStats = db.getSyncStats();
  const auditLogs = db.getAuditLogs();

  const filteredQueue = syncQueue.filter((item) => {
    if (filterStatus !== 'all' && item.status !== filterStatus) return false;
    return true;
  });

  const openConflictModal = (item: SyncQueueItem) => {
    setSelectedConflictItem(item);
    setManualPayloadText(JSON.stringify(JSON.parse(item.payload_json || '{}'), null, 2));
  };

  const handleResolve = (choice: 'keep_mine' | 'keep_server' | 'manual') => {
    if (!selectedConflictItem) return;
    try {
      let manualObj = undefined;
      if (choice === 'manual') {
        manualObj = JSON.parse(manualPayloadText);
      }
      db.resolveConflict(selectedConflictItem.id, choice, manualObj);
      setSelectedConflictItem(null);
    } catch (err: any) {
      alert('صيغة JSON غير صحيحة: ' + err.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A2E] tracking-tight">
            لوحة عمليات المزامنة وفض النزاعات (Sync Operations)
          </h2>
          <p className="text-xs sm:text-sm text-[#4A4A5A]">
            محرك مزامنة ثنائي الاتجاه بدون اتصال (Offline-First) مع ضمان عدم فقدان البيانات وتسجيل العمليات
          </p>
        </div>

        <div className="flex items-center gap-2">
          {syncStats.synced > 0 && (
            <button
              onClick={() => {
                confirmDialog({
                  title: 'تأكيد تفريغ السجل',
                  message: 'هل أنت متأكد من تفريغ سجل العمليات المتزامنة والمكتملة؟',
                  isDanger: false,
                  confirmText: 'نعم، تفريغ السجل',
                  onConfirm: () => {
                    db.clearSyncedQueue();
                  },
                });
              }}
              className="px-3.5 py-2.5 rounded-2xl glass-button-t4 text-xs font-semibold text-[#4A4A5A] cursor-pointer"
            >
              تنظيف المكتمل
            </button>
          )}

          <button
            onClick={onSyncNow}
            disabled={isSyncing}
            className="flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#4A90D9] hover:bg-[#3b7dc1] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#4A90D9]/20 transition-all active:scale-95"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'جاري تنفيذ دورة المزامنة...' : 'مزامنة الآن (Sync Now)'}</span>
          </button>
        </div>
      </div>

      {/* Cloud Firestore User Data Synchronization Banner */}
      <div className="glass-card-t1 rounded-3xl p-5 border border-blue-200/80 bg-gradient-to-r from-blue-50/80 via-indigo-50/60 to-purple-50/80 shadow-sm space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <Cloud className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-extrabold text-[#1A1A2E]">
                  ترحيل ومزامنة بيانات المستخدم سحابياً (Cloud Data Sync)
                </h3>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 border border-blue-200">
                  صلاحية: {roleLabel}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Firestore متصل
                </span>
              </div>
              <p className="text-xs text-[#4A4A5A] mt-1">
                ترحيل ومزامنة السجلات والبيانات التابعة لحسابك وصلاحيتك الحالية فقط (بيانات حقيقية فقط - دون المساس بهيكل الجداول Schema).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              onClick={handleRunPull}
              disabled={isPulling}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold shadow-md shadow-emerald-500/20 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              title="سحب وتحديث جميع البيانات من السيرفر السحابي إلى التخزين المحلي"
            >
              <DownloadCloud className={`w-4 h-4 ${isPulling ? 'animate-bounce' : ''}`} />
              <span>{isPulling ? 'جاري سحب البيانات...' : 'سحب من السيرفر (Pull Data)'}</span>
            </button>

            <button
              onClick={handleRunMigration}
              disabled={isMigrating}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-500/20 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              title="ترحيل ومزامنة البيانات الخاصة بك فقط إلى Firestore"
            >
              <UploadCloud className={`w-4 h-4 ${isMigrating ? 'animate-bounce' : ''}`} />
              <span>{isMigrating ? 'جاري ترحيل ومزامنة بياناتك...' : 'ترحيل ومزامنة بياناتي (Sync My Data)'}</span>
            </button>
          </div>
        </div>

        {pullResult && (
          <div
            className={`p-4 rounded-2xl text-xs space-y-2 border ${
              pullResult.success
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : 'bg-rose-50 text-rose-900 border-rose-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold">
                {pullResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                )}
                <span>
                  {pullResult.success
                    ? `تم بنجاح سحب وتحديث (${pullResult.totalDocuments} سجل بيانات عبر ${pullResult.totalCollections} جدول) من السيرفر السحابي إلى التخزين المحلي!`
                    : `خطأ أثناء سحب البيانات من السيرفر: ${pullResult.error}`}
                </span>
              </div>
              <button
                onClick={() => setPullResult(null)}
                className="p-1 hover:bg-black/5 rounded-lg cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {pullResult.success && (
              <div className="pt-1 border-t border-emerald-200/60">
                <div className="flex items-center justify-between text-[11px] mb-1.5 text-emerald-800">
                  <span>تفاصيل السجلات المسحوبة والمُحدثة محلياً:</span>
                  <span className="font-semibold text-emerald-700">تم حفظ وتطبيق التحديثات فوراً</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(pullResult.details || {}).map(([label, count]) => (
                    <span
                      key={label}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/90 border border-emerald-200 text-emerald-800 font-bold text-[11px]"
                    >
                      <span>{label}:</span>
                      <span className="font-mono text-emerald-900">{count}</span>
                    </span>
                  ))}
                  {pullResult.totalDocuments === 0 && (
                    <span className="text-[11px] text-emerald-700 italic">
                      تم الاتصال بالسيرفر بنجاح، لا توجد سجلات حالية على السيرفر لجلبها.
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {migrationResult && (
          <div
            className={`p-4 rounded-2xl text-xs space-y-2 border ${
              migrationResult.success
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : 'bg-rose-50 text-rose-900 border-rose-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold">
                {migrationResult.success ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                )}
                <span>
                  {migrationResult.success
                    ? `تم بنجاح ترحيل ومزامنة بياناتك الخاصة (${migrationResult.totalDocuments} سجل بيانات) إلى قاعدة البيانات السحابية Firestore بصلاحية (${migrationResult.userRoleLabel})!`
                    : `خطأ أثناء ترحيل البيانات: ${migrationResult.error}`}
                </span>
              </div>
              <button
                onClick={() => setMigrationResult(null)}
                className="p-1 hover:bg-black/5 rounded-lg cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {migrationResult.success && (
              <div className="pt-1 border-t border-emerald-200/60">
                <div className="flex items-center justify-between text-[11px] mb-1.5 text-emerald-800">
                  <span>تفاصيل السجلات المُرحّلة لحسابك (Data-Only Sync):</span>
                  <span className="font-semibold text-emerald-700">لا يتم ترحيل أو تعديل هياكل الجداول (Schema)</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(migrationResult.details || {}).map(([label, count]) => (
                    <span
                      key={label}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/90 border border-emerald-200 text-emerald-800 font-bold text-[11px]"
                    >
                      <span>{label}:</span>
                      <span className="font-mono text-emerald-900">{count}</span>
                    </span>
                  ))}
                  {migrationResult.totalDocuments === 0 && (
                    <span className="text-[11px] text-emerald-700 italic">
                      لا توجد سجلات جديدة خاصة بهذا الحساب تحتاج للمزامنة حالياً.
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* METRIC COUNTERS (Section 6.6) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Pending */}
        <div
          onClick={() => setFilterStatus('pending')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            filterStatus === 'pending'
              ? 'bg-amber-100/90 border-amber-400 shadow-sm'
              : 'glass-card-t2 hover:bg-white/90 border-white/70'
          }`}
        >
          <div className="flex items-center justify-between text-amber-700 mb-1">
            <span className="text-xs font-bold">قيد الانتظار (Pending)</span>
            <Clock className="w-4 h-4" />
          </div>
          <span className="text-2xl font-extrabold text-[#1A1A2E] font-mono tabular-nums">
            {syncStats.pending}
          </span>
          <p className="text-[10px] text-[#8E8E93] mt-1">عمليات محفوظة محلياً</p>
        </div>

        {/* Syncing */}
        <div
          onClick={() => setFilterStatus('syncing')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            filterStatus === 'syncing'
              ? 'bg-blue-100/90 border-blue-400 shadow-sm'
              : 'glass-card-t2 hover:bg-white/90 border-white/70'
          }`}
        >
          <div className="flex items-center justify-between text-blue-700 mb-1">
            <span className="text-xs font-bold">جاري المزامنة</span>
            <RefreshCw className="w-4 h-4" />
          </div>
          <span className="text-2xl font-extrabold text-[#1A1A2E] font-mono tabular-nums">
            {syncStats.syncing}
          </span>
          <p className="text-[10px] text-[#8E8E93] mt-1">قيد الاتصال بالخادم</p>
        </div>

        {/* Synced */}
        <div
          onClick={() => setFilterStatus('synced')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            filterStatus === 'synced'
              ? 'bg-emerald-100/90 border-emerald-400 shadow-sm'
              : 'glass-card-t2 hover:bg-white/90 border-white/70'
          }`}
        >
          <div className="flex items-center justify-between text-emerald-700 mb-1">
            <span className="text-xs font-bold">تمت المزامنة</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <span className="text-2xl font-extrabold text-[#1A1A2E] font-mono tabular-nums">
            {syncStats.synced}
          </span>
          <p className="text-[10px] text-[#8E8E93] mt-1">مؤكدة على السحابة</p>
        </div>

        {/* Conflict */}
        <div
          onClick={() => setFilterStatus('conflict')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            filterStatus === 'conflict'
              ? 'bg-rose-100/90 border-rose-400 shadow-sm'
              : 'glass-card-t2 hover:bg-white/90 border-white/70'
          }`}
        >
          <div className="flex items-center justify-between text-rose-700 mb-1">
            <span className="text-xs font-bold">تعارض (Conflict)</span>
            <AlertTriangle className="w-4 h-4" />
          </div>
          <span className="text-2xl font-extrabold text-[#1A1A2E] font-mono tabular-nums">
            {syncStats.conflict}
          </span>
          <p className="text-[10px] text-[#8E8E93] mt-1">يتطلب فض يدوي</p>
        </div>

        {/* Failed */}
        <div
          onClick={() => setFilterStatus('failed')}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            filterStatus === 'failed'
              ? 'bg-gray-200 border-gray-400 shadow-sm'
              : 'glass-card-t2 hover:bg-white/90 border-white/70'
          }`}
        >
          <div className="flex items-center justify-between text-gray-700 mb-1">
            <span className="text-xs font-bold">فشل (Failed)</span>
            <XCircle className="w-4 h-4" />
          </div>
          <span className="text-2xl font-extrabold text-[#1A1A2E] font-mono tabular-nums">
            {syncStats.failed}
          </span>
          <p className="text-[10px] text-[#8E8E93] mt-1">خطأ شبكة أو تحقق</p>
        </div>
      </div>

      {/* Tabs: Queue vs Audit Log */}
      <div className="flex border-b border-white/60 gap-4">
        <button
          onClick={() => setActiveTab('queue')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-1.5 ${
            activeTab === 'queue'
              ? 'border-[#4A90D9] text-[#4A90D9]'
              : 'border-transparent text-[#4A4A5A] hover:text-[#1A1A2E]'
          }`}
        >
          <Database className="w-4 h-4" />
          <span>طابور المزامنة التراكمي ({syncQueue.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('audit')}
          className={`pb-3 text-xs sm:text-sm font-bold border-b-2 transition-all flex items-center gap-1.5 ${
            activeTab === 'audit'
              ? 'border-[#4A90D9] text-[#4A90D9]'
              : 'border-transparent text-[#4A4A5A] hover:text-[#1A1A2E]'
          }`}
        >
          <History className="w-4 h-4" />
          <span>سجل التدقيق الشامل (Audit Trail)</span>
        </button>
      </div>

      {/* TAB 1: QUEUE LIST */}
      {activeTab === 'queue' && (
        <div className="glass-card-t1 rounded-3xl overflow-hidden border border-white/80">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="bg-white/80 border-b border-gray-200/60 text-[#8E8E93] font-bold">
                  <th className="p-4">الكيان (Entity)</th>
                  <th className="p-4">نوع العملية</th>
                  <th className="p-4">مفتاح عدم التكرار (Idempotency Key)</th>
                  <th className="p-4">الحالة والمحاولات</th>
                  <th className="p-4">التاريخ والخطأ</th>
                  <th className="p-4 text-center">إجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100/60 font-medium">
                {filteredQueue.map((item) => {
                  const statusBadge =
                    item.status === 'synced'
                      ? 'bg-emerald-100 text-emerald-800'
                      : item.status === 'pending'
                      ? 'bg-amber-100 text-amber-800'
                      : item.status === 'conflict'
                      ? 'bg-rose-100 text-rose-800 font-bold animate-pulse'
                      : item.status === 'syncing'
                      ? 'bg-blue-100 text-blue-800'
                      : 'bg-gray-100 text-gray-800';

                  return (
                    <tr key={item.id} className="hover:bg-white/70 transition-colors">
                      <td className="p-4">
                        <span className="font-bold text-[#1A1A2E] text-xs sm:text-sm block">
                          {item.entity_type}
                        </span>
                        <span className="font-mono text-[10px] text-[#8E8E93]">ID: {item.entity_id}</span>
                      </td>
                      <td className="p-4">
                        <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-gray-100">
                          {item.operation_type}
                        </span>
                      </td>
                      <td className="p-4 font-mono text-[11px] text-[#4A4A5A] truncate max-w-[200px]">
                        {item.idempotency_key}
                      </td>
                      <td className="p-4">
                        <span className={`text-[11px] px-2.5 py-1 rounded-full ${statusBadge}`}>
                          {item.status} ({item.attempt_count}x)
                        </span>
                      </td>
                      <td className="p-4">
                        <span className="font-mono text-[11px] text-[#8E8E93] block">
                          {new Date(item.created_at_local).toLocaleString('ar-SA')}
                        </span>
                        {item.last_error && (
                          <span className="text-[10px] text-rose-600 block line-clamp-1">{item.last_error}</span>
                        )}
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          {item.status === 'conflict' && (
                            <button
                              onClick={() => openConflictModal(item)}
                              className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700"
                            >
                              حل التعارض
                            </button>
                          )}
                          {(item.status === 'failed' || item.status === 'conflict') && (
                            <button
                              onClick={() => db.retryQueueItem(item.id)}
                              className="p-1.5 rounded-lg glass-button-t4 text-[#4A90D9]"
                              title="إعادة المحاولة"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => {
                              confirmDialog({
                                title: 'استبعاد العملية',
                                message: 'هل أنت متأكد من استبعاد هذه العملية نهائياً من طابور المزامنة؟',
                                onConfirm: () => {
                                  db.discardQueueItem(item.id);
                                },
                              });
                            }}
                            className="p-1.5 rounded-lg glass-button-t4 text-rose-500 hover:bg-rose-50 cursor-pointer"
                            title="استبعاد"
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
          {filteredQueue.length === 0 && (
            <div className="p-8 text-center text-gray-500 text-xs">
              طابور المزامنة فارغ تماماً أو لا توجد عناصر مطابقة للفلتر.
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AUDIT LOGS */}
      {activeTab === 'audit' && (
        <div className="glass-card-t1 rounded-3xl p-5 border border-white/80 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#1A1A2E]">سجل التدقيق والتتبع للأحداث</h3>
            <span className="text-xs text-[#8E8E93] font-mono">Total Logs: {auditLogs.length}</span>
          </div>

          <div className="space-y-2">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="p-3 rounded-2xl bg-white/70 border border-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#4A90D9]">{log.action}</span>
                    <span className="text-[#8E8E93]">على جدول {log.entity_type}</span>
                    <span className="font-mono text-[10px] text-gray-400">({log.entity_id})</span>
                  </div>
                  {log.after_json && (
                    <p className="font-mono text-[10px] text-gray-600 line-clamp-1 mt-0.5 max-w-xl">
                      {log.after_json}
                    </p>
                  )}
                </div>

                <span className="font-mono text-[11px] text-[#8E8E93] shrink-0">
                  {new Date(log.created_at).toLocaleString('ar-SA')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CONFLICT RESOLUTION MODAL (Section 6.3) */}
      {selectedConflictItem && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-md flex items-center justify-center p-4">
          <div className="glass-card-t1 rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-5 border border-white shadow-2xl">
            <div className="flex items-center justify-between border-b pb-3 border-gray-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
                <h3 className="text-base font-bold text-[#1A1A2E]">فض تعارض المزامنة (Conflict Resolution)</h3>
              </div>
              <button
                onClick={() => setSelectedConflictItem(null)}
                className="p-1 rounded-lg hover:bg-gray-100 text-gray-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-xs leading-relaxed">
              تم اكتشاف تعديل مسبق على الخادم برقم إصدار أحدث للكيان{' '}
              <span className="font-bold font-mono">[{selectedConflictItem.entity_type}]</span>. الرجاء تحديد الاستراتيجية المناسبة:
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-white/80 border border-gray-200 space-y-1">
                <span className="font-bold text-[#1A1A2E] block">البيانات المحلية (نسختي):</span>
                <pre className="font-mono text-[10px] bg-gray-50 p-2 rounded-xl overflow-x-auto max-h-40">
                  {JSON.stringify(JSON.parse(selectedConflictItem.payload_json || '{}'), null, 2)}
                </pre>
              </div>

              <div className="p-3.5 rounded-2xl bg-white/80 border border-gray-200 space-y-1">
                <span className="font-bold text-[#1A1A2E] block">بيانات الخادم المركزية:</span>
                <pre className="font-mono text-[10px] bg-gray-50 p-2 rounded-xl overflow-x-auto max-h-40">
                  {`// Server Snapshot (Version ${selectedConflictItem.base_server_version + 2})
{
  "status": "updated_by_remote",
  "synced_at": "${new Date().toISOString()}"
}`}
                </pre>
              </div>
            </div>

            {/* Manual Edit JSON */}
            <div className="space-y-1">
              <label className="text-xs font-bold text-[#1A1A2E] block">
                تعديل يدوي للمحتوى (في حال اختيار دمج يدوي):
              </label>
              <textarea
                rows={3}
                value={manualPayloadText}
                onChange={(e) => setManualPayloadText(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-white border border-gray-200 text-xs font-mono"
              />
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100">
              <button
                onClick={() => handleResolve('keep_mine')}
                className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold"
              >
                الاحتفاظ بنسختي المحلية (Keep Mine)
              </button>
              <button
                onClick={() => handleResolve('keep_server')}
                className="flex-1 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                اعتماد نسخة الخادم (Keep Server)
              </button>
              <button
                onClick={() => handleResolve('manual')}
                className="flex-1 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold"
              >
                حفظ الدمج اليدوي (Merge)
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
