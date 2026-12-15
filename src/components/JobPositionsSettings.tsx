import React, { useState } from 'react';
import {
  Briefcase,
  Plus,
  Edit2,
  Trash2,
  X,
  Building2,
  Users,
} from 'lucide-react';
import { db } from '../data/localDb';
import { JobPosition, JobType } from '../types';
import { useConfirm } from '../context/ConfirmContext';
import { useToast } from '../context/ToastContext';

export const JobPositionsSettings: React.FC = () => {
  const { confirmDialog } = useConfirm();
  const { showToast } = useToast();
  const currentUser = db.getCurrentUser();
  const jobPositions = db.getJobPositions();
  const orgUnits = db.getOrgUnits();
  const employees = db.getEmployees();

  // Modals & form state
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingJob, setEditingJob] = useState<JobPosition | null>(null);

  const [jobName, setJobName] = useState('');
  const [jobType, setJobType] = useState<JobType>('technical');
  const [jobUnitId, setJobUnitId] = useState('');

  const handleCreateJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobName.trim()) return;

    try {
      db.saveJobPosition({
        name: jobName.trim(),
        job_type: jobType,
        is_department_specific: !!jobUnitId,
        organizational_unit_id: jobUnitId || null,
      });
      setShowAddModal(false);
      setJobName('');
      setJobType('technical');
      setJobUnitId('');
      showToast('success', 'تمت إضافة المسمى الوظيفي بنجاح.');
    } catch (err: any) {
      showToast('error', err?.message || 'حدث خطأ أثناء إضافة المسمى الوظيفي');
    }
  };

  const openEditJob = (j: JobPosition) => {
    setEditingJob(j);
    setJobName(j.name);
    setJobType(j.job_type);
    setJobUnitId(j.organizational_unit_id || '');
  };

  const handleUpdateJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingJob || !jobName.trim()) return;

    confirmDialog({
      title: 'تأكيد تعديل المسمى الوظيفي',
      message: `هل أنت متأكد من حفظ التعديلات على المسمى الوظيفي "${jobName.trim()}"؟`,
      confirmText: 'نعم، حفظ التعديلات',
      variant: 'warning',
      onConfirm: () => {
        try {
          db.saveJobPosition({
            id: editingJob.id,
            name: jobName.trim(),
            job_type: jobType,
            is_department_specific: !!jobUnitId,
            organizational_unit_id: jobUnitId || null,
          });
          setEditingJob(null);
          showToast('success', 'تم تحديث بيانات المسمى الوظيفي بنجاح.');
        } catch (err: any) {
          showToast('error', err?.message || 'خطأ أثناء تعديل المسمى الوظيفي');
        }
      },
    });
  };

  const handleDeleteJob = (id: string) => {
    const targetJob = jobPositions.find((j) => j.id === id);
    const linkedEmployeesCount = employees.filter((e) => e.job_position_id === id).length;

    if (linkedEmployeesCount > 0) {
      showToast(
        'error',
        `لا يمكن حذف المسمى الوظيفي "${targetJob?.name || ''}" لأنه مرتبط بـ ${linkedEmployeesCount} موظف حالي؛ يرجى تعديل مسمياتهم الوظيفية أولاً.`,
        { title: 'تعذر حذف المسمى الوظيفي' }
      );
      return;
    }

    confirmDialog({
      title: 'تأكيد حذف المسمى الوظيفي',
      message: `هل أنت متأكد من حذف المسمى الوظيفي "${targetJob?.name || ''}"؟`,
      isDanger: true,
      onConfirm: () => {
        try {
          db.deleteJobPosition(id);
          showToast('success', 'تم حذف المسمى الوظيفي بنجاح.');
        } catch (err: any) {
          showToast('error', err?.message || 'تعذر حذف المسمى الوظيفي.', {
            title: 'تعذر حذف المسمى الوظيفي',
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
            <Briefcase className="w-5 h-5 text-[#4A90D9]" />
            <span>المسميات الوظيفية والتوصيف الإداري</span>
          </h3>
          <p className="text-xs text-[#4A4A5A] mt-0.5">
            إدارة المسميات والتوصيفات الفنية والإدارية وربطها بالوحدات التنظيمية لصلاحية مدير النظام
          </p>
        </div>

        <button
          onClick={() => {
            setJobName('');
            setJobType('technical');
            setJobUnitId('');
            setShowAddModal(true);
          }}
          className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#4A90D9] hover:bg-[#3b7dc1] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#4A90D9]/20 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة مسمى وظيفي</span>
        </button>
      </div>

      {/* Jobs Grid */}
      <div className="glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-4">
        <div className="flex items-center justify-between border-b border-gray-100 pb-3">
          <span className="text-xs font-bold text-[#1A1A2E]">المسميات المسجلة بالنظام</span>
          <span className="text-xs text-[#8E8E93] bg-white px-2.5 py-1 rounded-full border border-gray-200">
            إجمالي المسميات: {jobPositions.length}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {jobPositions.map((job) => {
            const empCount = employees.filter((e) => e.job_position_id === job.id).length;
            return (
              <div
                key={job.id}
                className="p-4 rounded-2xl bg-white/80 border border-white/90 space-y-3 flex flex-col justify-between shadow-sm hover:border-blue-200 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-[#1A1A2E]">{job.name}</h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 shrink-0">
                      {job.job_type === 'technical'
                        ? 'فني تقني'
                        : job.job_type === 'administrative'
                        ? 'إداري'
                        : 'أخصائي/قضائي'}
                    </span>
                  </div>
                  <div className="flex items-center flex-wrap gap-x-3 gap-y-1 mt-1.5">
                    {job.organizational_unit_id ? (
                      <p className="text-[11px] text-[#4A90D9] font-semibold flex items-center gap-1">
                        <Building2 className="w-3 h-3 inline shrink-0" />
                        <span>
                          مخصص لـ:{' '}
                          {orgUnits.find((u) => u.id === job.organizational_unit_id)?.name}
                        </span>
                      </p>
                    ) : (
                      <p className="text-[11px] text-gray-400">عام لكافة الإدارات</p>
                    )}
                    <span className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Users className="w-3 h-3 text-slate-400" />
                      <span>{empCount} موظف</span>
                    </span>
                  </div>
                </div>

              <div className="pt-2.5 border-t border-gray-100 flex items-center justify-between">
                <button
                  onClick={() => openEditJob(job)}
                  className="px-2.5 py-1 rounded-lg glass-button-t4 text-xs font-bold text-[#4A90D9] hover:bg-blue-50 flex items-center gap-1"
                >
                  <Edit2 className="w-3 h-3" />
                  <span>تعديل</span>
                </button>
                {currentUser?.role === 'system_admin' && (
                  <button
                    onClick={() => handleDeleteJob(job.id)}
                    className="px-2.5 py-1 rounded-lg glass-button-t4 text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>حذف</span>
                  </button>
                )}
              </div>
              </div>
            );
          })}

          {jobPositions.length === 0 && (
            <div className="col-span-full p-12 text-center text-gray-500 text-xs space-y-2">
              <Briefcase className="w-10 h-10 mx-auto text-gray-400 opacity-50" />
              <p>لا توجد مسميات وظيفية مسجلة حالياً.</p>
              <button
                onClick={() => setShowAddModal(true)}
                className="px-4 py-2 rounded-xl bg-[#4A90D9] text-white font-bold text-xs"
              >
                إضافة أول مسمى وظيفي
              </button>
            </div>
          )}
        </div>
      </div>

      {/* CREATE JOB MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateJob}
            className="glass-card-t1 rounded-3xl max-w-md w-full p-6 space-y-4 border border-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-base font-bold text-[#1A1A2E]">إضافة مسمى وظيفي جديد</h3>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-gray-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">المسمى الوظيفي *</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: مهندس شبكات وبنية تحتية"
                  value={jobName}
                  onChange={(e) => setJobName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">التصنيف الوظيفي</label>
                <select
                  value={jobType}
                  onChange={(e) => setJobType(e.target.value as JobType)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-bold"
                >
                  <option value="technical">فني تقني</option>
                  <option value="administrative">إداري</option>
                  <option value="judicial">أخصائي / قضائي</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">تخصيص لوحدة تنظيمية (اختياري)</label>
                <select
                  value={jobUnitId}
                  onChange={(e) => setJobUnitId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                >
                  <option value="">-- عام لكافة الوحدات --</option>
                  {orgUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex gap-2 pt-2 border-t border-gray-100">
              <button type="submit" className="flex-1 py-2 rounded-xl bg-[#4A90D9] text-white text-xs font-bold">
                حفظ المسمى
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

      {/* EDIT JOB MODAL */}
      {editingJob && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleUpdateJob}
            className="glass-card-t1 rounded-3xl max-w-md w-full p-6 space-y-4 border border-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="text-base font-bold text-[#1A1A2E]">تعديل المسمى الوظيفي</h3>
              <button type="button" onClick={() => setEditingJob(null)} className="text-gray-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">المسمى الوظيفي *</label>
                <input
                  type="text"
                  required
                  value={jobName}
                  onChange={(e) => setJobName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">التصنيف الوظيفي</label>
                <select
                  value={jobType}
                  onChange={(e) => setJobType(e.target.value as JobType)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-bold"
                >
                  <option value="technical">فني تقني</option>
                  <option value="administrative">إداري</option>
                  <option value="judicial">أخصائي / قضائي</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">تخصيص لوحدة تنظيمية (اختياري)</label>
                <select
                  value={jobUnitId}
                  onChange={(e) => setJobUnitId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                >
                  <option value="">-- عام لكافة الوحدات --</option>
                  {orgUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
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
                    handleDeleteJob(editingJob.id);
                    setEditingJob(null);
                  }}
                  className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف المسمى</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setEditingJob(null)}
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
