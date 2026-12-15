import React, { useState, useRef } from 'react';
import {
  Sliders,
  ShieldCheck,
  Database,
  SlidersHorizontal,
  HardDrive,
  FileCheck2,
  Download,
  CheckCircle2,
  Lock,
  Building2,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  ArrowUpRight,
  Layers,
  Fingerprint,
  Cloud,
  UploadCloud,
  DownloadCloud,
  AlertTriangle,
  X,
  Package,
} from 'lucide-react';
import { FormBuilderView } from './FormBuilderView';
import { OrgStructureSettings } from './OrgStructureSettings';
import { JobPositionsSettings } from './JobPositionsSettings';
import { ItemCatalogSettings } from './ItemCatalogSettings';
import { db } from '../data/localDb';
import { syncUserDataToFirestore, pullServerDataToLocal, UserDataSyncResult } from '../services/firestoreSync';
import { useConfirm } from '../context/ConfirmContext';

export const SettingsView: React.FC = () => {
  const { confirmDialog } = useConfirm();
  const currentUser = db.getCurrentUser();
  const [activeSubTab, setActiveSubTab] = useState<'forms' | 'org_structure' | 'job_positions' | 'item_catalog' | 'system' | 'database'>('forms');
  const [backupSuccess, setBackupSuccess] = useState(false);
  const [biometricEnabled, setBiometricEnabled] = useState(
    localStorage.getItem('it_support_biometric_enabled') === 'true'
  );
  const [isMigrating, setIsMigrating] = useState(false);
  const [isPulling, setIsPulling] = useState(false);
  const [migrationStatus, setMigrationStatus] = useState<{ success: boolean; message: string } | null>(null);

  const handlePullFromFirestore = () => {
    confirmDialog({
      title: 'تأكيد سحب البيانات من السيرفر',
      message: 'سيتم سحب وتحديث البيانات من السيرفر السحابي إلى قاعدة البيانات المحلية. هل تريد المتابعة؟',
      confirmText: 'نعم، سحب البيانات',
      variant: 'warning',
      onConfirm: async () => {
        setIsPulling(true);
        setMigrationStatus(null);
        try {
          const pullPromise = pullServerDataToLocal();
          const timeoutPromise = new Promise<any>((_, reject) =>
            setTimeout(() => reject(new Error('استغرقت العملية وقتاً أطول من المتوقع (مهلة الاتصال)')), 20000)
          );
          const res = await Promise.race([pullPromise, timeoutPromise]);
          if (res.success) {
            setMigrationStatus({
              success: true,
              message: `تم بنجاح سحب وتحديث بياناتك (${res.totalDocuments} سجل بيانات عبر ${res.totalCollections} جدول) من Cloud Firestore إلى قاعدة البيانات المحلية!`,
            });
          } else {
            setMigrationStatus({
              success: false,
              message: res.error || 'حدث خطأ أثناء سحب البيانات من السيرفر',
            });
          }
        } catch (err: any) {
          setMigrationStatus({
            success: false,
            message: err.message || 'فشل الاتصال بقاعدة بيانات Firestore السحابية',
          });
        } finally {
          setIsPulling(false);
        }
      },
    });
  };

  const handleMigrateToFirestore = () => {
    confirmDialog({
      title: 'تأكيد رفع ومزامنة البيانات',
      message: 'هل أنت متأكد من رفع ومزامنة بياناتك المحلية إلى السيرفر السحابي الآن؟',
      confirmText: 'نعم، رفع ومزامنة',
      variant: 'info',
      onConfirm: async () => {
        setIsMigrating(true);
        setMigrationStatus(null);
        try {
          const res = await syncUserDataToFirestore();
          if (res.success) {
            setMigrationStatus({
              success: true,
              message: `تم بنجاح ترحيل ومزامنة بياناتك الخاصة (${res.totalDocuments} سجل بيانات) إلى Cloud Firestore بصلاحية (${res.userRoleLabel}) بدون المساس بهيكل الجداول!`,
            });
          } else {
            setMigrationStatus({
              success: false,
              message: res.error || 'حدث خطأ أثناء ترحيل البيانات إلى Firestore',
            });
          }
        } catch (err: any) {
          setMigrationStatus({
            success: false,
            message: err.message || 'فشل الاتصال بقاعدة بيانات Firestore',
          });
        } finally {
          setIsMigrating(false);
        }
      },
    });
  };

  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Guard: Only system_admin can access Settings
  if (currentUser?.role !== 'system_admin') {
    return (
      <div className="glass-card-t1 rounded-3xl p-10 text-center max-w-lg mx-auto space-y-4 my-12 border border-rose-200">
        <div className="w-16 h-16 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto shadow-inner">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-[#1A1A2E]">صلاحية الوصول مقيدة</h2>
        <p className="text-sm text-[#4A4A5A] leading-relaxed">
          قسم الإعدادات والهيكل التنظيمي والمسميات وقوالب النماذج مخصص فقط لمدير النظام (System Admin). يرجى التبديل لدور مدير النظام من القائمة العلوية للوصول إلى هذا القسم.
        </p>
      </div>
    );
  }

  const handleExportBackup = () => {
    const data = {
      timestamp: new Date().toISOString(),
      assets: db.getAssets(),
      assetTypes: db.getAssetTypes(),
      tickets: db.getTickets(),
      inventory: db.getInventoryItems(),
      employees: db.getEmployees(),
      orgUnits: db.getOrgUnits(),
      jobPositions: db.getJobPositions(),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `it_support_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupSuccess(true);
    setTimeout(() => setBackupSuccess(false), 3000);
  };

  const assetCount = db.getAssets().length;
  const assetTypeCount = db.getAssetTypes().length;
  const ticketCount = db.getTickets().length;
  const inventoryCount = db.getInventoryItems().length;
  const empCount = db.getEmployees().length;
  const orgCount = db.getOrgUnits().length;
  const jobCount = db.getJobPositions().length;
  const itemCatalogsCount = db.getItemCatalogs().length;

  const scrollToCard = (index: number) => {
    if (!scrollContainerRef.current) return;
    const container = scrollContainerRef.current;
    const cards = container.querySelectorAll<HTMLElement>('.settings-square-card');
    const targetCard = cards[index];
    if (!targetCard) return;

    const totalCards = cards.length;
    if (index === 0) {
      // First card: Do not center, keep at the start
      targetCard.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
    } else if (index === totalCards - 1) {
      // Last card: Do not center, keep at the end
      targetCard.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'end' });
    } else {
      // Any middle card: Center directly in the middle of the screen
      targetCard.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  };

  const scroll = (direction: 'next' | 'prev') => {
    const currentIndex = settingsCards.findIndex((c) => c.id === activeSubTab);
    const targetIndex = direction === 'next'
      ? Math.min(currentIndex + 1, settingsCards.length - 1)
      : Math.max(currentIndex - 1, 0);

    if (targetIndex !== currentIndex) {
      setActiveSubTab(settingsCards[targetIndex].id);
      scrollToCard(targetIndex);
    } else if (scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      const card = container.querySelector('.settings-square-card') as HTMLElement;
      const scrollAmount = card ? card.offsetWidth + 14 : 160;
      const delta = direction === 'next' ? -scrollAmount : scrollAmount;
      container.scrollBy({ left: delta, behavior: 'smooth' });
    }
  };

  // 5 distinct vibrant square cards configuration
  const settingsCards = [
    {
      id: 'forms' as const,
      title: 'قوالب ونماذج الأصول',
      tag: 'محرك النماذج',
      stat: `${assetTypeCount} قوالب جاهزة`,
      description: 'تخصيص الحقول، وترتيب الصفوف، ونماذج إدخال الأصول التقنية',
      icon: Sliders,
      colorName: 'بنفسجي نيوني',
      accentGlow: 'from-indigo-500/20 to-purple-500/20',
      activeGradient: 'bg-gradient-to-br from-indigo-600 via-indigo-700 to-purple-900 text-white border-indigo-400 shadow-2xl shadow-indigo-600/35 ring-4 ring-indigo-400/40',
      inactiveCard: 'bg-gradient-to-br from-white/95 via-indigo-50/50 to-purple-50/30 border-indigo-200/90 text-[#1A1A2E] hover:border-indigo-400 hover:shadow-xl hover:shadow-indigo-500/15',
      iconBoxActive: 'bg-white/20 text-white shadow-inner backdrop-blur-md border border-white/30',
      iconBoxInactive: 'bg-gradient-to-tr from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/30',
      badgeActive: 'bg-white/20 text-white border border-white/30',
      badgeInactive: 'bg-indigo-100 text-indigo-800 border border-indigo-200',
      descActive: 'text-indigo-100',
      descInactive: 'text-[#5C5C70]',
      bottomActiveText: 'القسم النشط حالياً',
      bottomInactiveText: 'استعراض النماذج',
    },
    {
      id: 'org_structure' as const,
      title: 'الهيكل التنظيمي',
      tag: 'الهيكل الإداري',
      stat: `${orgCount} وحدات تنظيمية`,
      description: 'إدارة الشجرة الإدارية، الفروع، الإدارات العامة، والأقسام الفرعية',
      icon: Building2,
      colorName: 'زمردي رقمي',
      accentGlow: 'from-emerald-500/20 to-teal-500/20',
      activeGradient: 'bg-gradient-to-br from-emerald-600 via-teal-700 to-cyan-900 text-white border-emerald-400 shadow-2xl shadow-emerald-600/35 ring-4 ring-emerald-400/40',
      inactiveCard: 'bg-gradient-to-br from-white/95 via-emerald-50/50 to-teal-50/30 border-emerald-200/90 text-[#1A1A2E] hover:border-emerald-400 hover:shadow-xl hover:shadow-emerald-500/15',
      iconBoxActive: 'bg-white/20 text-white shadow-inner backdrop-blur-md border border-white/30',
      iconBoxInactive: 'bg-gradient-to-tr from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-500/30',
      badgeActive: 'bg-white/20 text-white border border-white/30',
      badgeInactive: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
      descActive: 'text-emerald-100',
      descInactive: 'text-[#5C5C70]',
      bottomActiveText: 'القسم النشط حالياً',
      bottomInactiveText: 'تعديل الهيكل',
    },
    {
      id: 'job_positions' as const,
      title: 'المسميات الوظيفية',
      tag: 'الكادر البشري',
      stat: `${jobCount} مسمى وظيفي`,
      description: 'التوصيف المهني، مستويات المسؤولية، وربط الوظائف بالوحدات الإدارية',
      icon: Briefcase,
      colorName: 'عنبري دافئ',
      accentGlow: 'from-amber-500/20 to-orange-500/20',
      activeGradient: 'bg-gradient-to-br from-amber-500 via-orange-600 to-rose-700 text-white border-amber-300 shadow-2xl shadow-amber-600/35 ring-4 ring-amber-400/40',
      inactiveCard: 'bg-gradient-to-br from-white/95 via-amber-50/50 to-orange-50/30 border-amber-200/90 text-[#1A1A2E] hover:border-amber-400 hover:shadow-xl hover:shadow-amber-500/15',
      iconBoxActive: 'bg-white/20 text-white shadow-inner backdrop-blur-md border border-white/30',
      iconBoxInactive: 'bg-gradient-to-tr from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/30',
      badgeActive: 'bg-white/20 text-white border border-white/30',
      badgeInactive: 'bg-amber-100 text-amber-800 border border-amber-200',
      descActive: 'text-amber-100',
      descInactive: 'text-[#5C5C70]',
      bottomActiveText: 'القسم النشط حالياً',
      bottomInactiveText: 'إدارة المسميات',
    },
    {
      id: 'system' as const,
      title: 'حوكمة وسياسات النظام',
      tag: 'الأمان والتحكم',
      stat: '4 مستويات صلاحية',
      description: 'مصفوفة الصلاحيات (RBAC)، اتفاقيات مستوى الخدمة (SLA)، وقواعد التدقيق',
      icon: ShieldCheck,
      colorName: 'ياقوتي ملكي',
      accentGlow: 'from-rose-500/20 to-pink-500/20',
      activeGradient: 'bg-gradient-to-br from-rose-600 via-pink-700 to-purple-950 text-white border-rose-400 shadow-2xl shadow-rose-600/35 ring-4 ring-rose-400/40',
      inactiveCard: 'bg-gradient-to-br from-white/95 via-rose-50/50 to-pink-50/30 border-rose-200/90 text-[#1A1A2E] hover:border-rose-400 hover:shadow-xl hover:shadow-rose-500/15',
      iconBoxActive: 'bg-white/20 text-white shadow-inner backdrop-blur-md border border-white/30',
      iconBoxInactive: 'bg-gradient-to-tr from-rose-600 to-pink-600 text-white shadow-md shadow-rose-500/30',
      badgeActive: 'bg-white/20 text-white border border-white/30',
      badgeInactive: 'bg-rose-100 text-rose-800 border border-rose-200',
      descActive: 'text-rose-100',
      descInactive: 'text-[#5C5C70]',
      bottomActiveText: 'القسم النشط حالياً',
      bottomInactiveText: 'عرض الصلاحيات',
    },
    {
      id: 'item_catalog' as const,
      title: 'إدارة وتهيئة القطع والأصناف',
      tag: 'تهيئة القطع',
      stat: `${itemCatalogsCount} قطع مسجلة`,
      description: 'إدارة البيانات الأساسية لقطع الغيار والبرمجيات والأجهزة وتوحيد أسمائها',
      icon: Package,
      colorName: 'سماوي تقني',
      accentGlow: 'from-cyan-500/20 to-blue-500/20',
      activeGradient: 'bg-gradient-to-br from-cyan-600 via-teal-700 to-blue-950 text-white border-cyan-400 shadow-2xl shadow-cyan-600/35 ring-4 ring-cyan-400/40',
      inactiveCard: 'bg-gradient-to-br from-white/95 via-cyan-50/50 to-blue-50/30 border-cyan-200/90 text-[#1A1A2E] hover:border-cyan-400 hover:shadow-xl hover:shadow-cyan-500/15',
      iconBoxActive: 'bg-white/20 text-white shadow-inner backdrop-blur-md border border-white/30',
      iconBoxInactive: 'bg-gradient-to-tr from-cyan-600 to-blue-600 text-white shadow-md shadow-cyan-500/30',
      badgeActive: 'bg-white/20 text-white border border-white/30',
      badgeInactive: 'bg-cyan-100 text-cyan-800 border border-cyan-200',
      descActive: 'text-cyan-100',
      descInactive: 'text-[#5C5C70]',
      bottomActiveText: 'القسم النشط حالياً',
      bottomInactiveText: 'تهيئة القطع',
    },
    {
      id: 'database' as const,
      title: 'قاعدة البيانات والنسخ',
      tag: 'البيانات والأرشيف',
      stat: `${assetCount + ticketCount + empCount} سجلات نشطة`,
      description: 'النسخ الاحتياطي الفوري (JSON)، التخزين المحلي المشفر، وحالة التزامن',
      icon: HardDrive,
      colorName: 'أزرق سايبر',
      accentGlow: 'from-cyan-500/20 to-blue-500/20',
      activeGradient: 'bg-gradient-to-br from-cyan-600 via-blue-700 to-slate-950 text-white border-cyan-400 shadow-2xl shadow-cyan-600/35 ring-4 ring-cyan-400/40',
      inactiveCard: 'bg-gradient-to-br from-white/95 via-cyan-50/50 to-blue-50/30 border-cyan-200/90 text-[#1A1A2E] hover:border-cyan-400 hover:shadow-xl hover:shadow-cyan-500/15',
      iconBoxActive: 'bg-white/20 text-white shadow-inner backdrop-blur-md border border-white/30',
      iconBoxInactive: 'bg-gradient-to-tr from-cyan-600 to-blue-600 text-white shadow-md shadow-cyan-500/30',
      badgeActive: 'bg-white/20 text-white border border-white/30',
      badgeInactive: 'bg-cyan-100 text-cyan-800 border border-cyan-200',
      descActive: 'text-cyan-100',
      descInactive: 'text-[#5C5C70]',
      bottomActiveText: 'القسم النشط حالياً',
      bottomInactiveText: 'إدارة النسخ',
    },
  ];

  return (
    <div className="space-y-7">
      {/* Settings Top Executive Header */}
      <div className="glass-card-t2 rounded-3xl p-6 sm:p-7 flex flex-col md:flex-row items-start md:items-center justify-between gap-5 border border-white/80 shadow-sm relative overflow-hidden">
        <div className="relative z-10">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-100/90 text-purple-800 border border-purple-200 text-xs font-bold mb-2.5 shadow-sm">
            <ShieldCheck className="w-3.5 h-3.5 text-purple-700" />
            <span>لوحة تحكم مدير النظام (Administrator Control Panel)</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A1A2E] tracking-tight">
            إعدادات النظام والحوكمة المركزية
          </h1>
          <p className="text-xs sm:text-sm text-[#4A4A5A] mt-1.5 max-w-2xl leading-relaxed">
            التحكم الشامل في قوالب نماذج الأصول، الهيكل الإداري، المسميات الوظيفية، وسياسات الأمان وتخزين البيانات.
          </p>
        </div>

        {/* Quick System Badge */}
        <div className="relative z-10 flex items-center gap-3 bg-white/70 backdrop-blur-md border border-white p-3 rounded-2xl shadow-sm">
          <div className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center font-bold text-sm shadow-md shadow-purple-500/30">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold text-[#8E8E93] block">حالة الحوكمة</span>
            <span className="text-xs font-black text-[#1A1A2E] flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              نظام نشط ومحمي بالكامل
            </span>
          </div>
        </div>

        {/* Decorative corner glow */}
        <div className="absolute -top-24 -left-24 w-64 h-64 bg-purple-500/10 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* Modern Compact Square Cards Carousel Navigation */}
      <div className="space-y-2.5">
        {/* Carousel Header Bar with Navigation Controls */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <div className="w-2 h-5 rounded-full bg-[#4A90D9]" />
            <h2 className="text-sm sm:text-base font-black text-[#1A1A2E] tracking-tight">
              أقسام الإعدادات والتحكم
            </h2>
          </div>

          {/* Carousel Navigation Buttons */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => scroll('prev')}
              title="السابق"
              className="w-8 h-8 rounded-xl bg-white/90 hover:bg-white border border-gray-200/80 shadow-xs hover:shadow text-[#1A1A2E] flex items-center justify-center transition-all active:scale-95 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => scroll('next')}
              title="التالي"
              className="w-8 h-8 rounded-xl bg-white/90 hover:bg-white border border-gray-200/80 shadow-xs hover:shadow text-[#1A1A2E] flex items-center justify-center transition-all active:scale-95 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Carousel Track: 3 cards visible on smaller screens, 4 cards visible on desktop without scrolling */}
        <div
          ref={scrollContainerRef}
          className="flex gap-2.5 sm:gap-3 md:gap-3.5 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-2 pt-1 px-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {settingsCards.map((card, idx) => {
            const isActive = activeSubTab === card.id;
            const Icon = card.icon;
            const snapClass = idx === 0 ? 'snap-start' : idx === settingsCards.length - 1 ? 'snap-end' : 'snap-center';

            return (
              <button
                key={card.id}
                onClick={() => {
                  setActiveSubTab(card.id);
                  scrollToCard(idx);
                }}
                className={`settings-square-card group relative text-right flex flex-col justify-between p-3 sm:p-3.5 md:p-4 rounded-2xl border transition-all duration-300 ${snapClass} cursor-pointer shrink-0 
                  w-[calc((100%-2*0.625rem)/3)] md:w-[calc((100%-3*0.75rem)/4)] lg:w-[calc((100%-3*0.875rem)/4)] aspect-square overflow-hidden
                  ${isActive ? card.activeGradient : card.inactiveCard}`}
              >
                {/* Background Decorative Ambient Radial Glow */}
                <div
                  className={`absolute -top-8 -left-8 w-20 h-20 rounded-full blur-xl pointer-events-none transition-opacity duration-300 ${
                    isActive ? 'bg-white/20 opacity-80' : `bg-gradient-to-br ${card.accentGlow} opacity-0 group-hover:opacity-100`
                  }`}
                />

                {/* Subtle watermark icon in corner */}
                <Icon
                  className={`absolute -bottom-2 -left-2 w-16 h-16 sm:w-20 sm:h-20 transform -rotate-12 pointer-events-none transition-transform duration-500 group-hover:scale-110 ${
                    isActive ? 'text-white/10' : 'text-black/[0.03]'
                  }`}
                />

                {/* Top Row: Icon Squircle + Stat Badge */}
                <div className="relative z-10 flex items-start justify-between gap-1.5">
                  <div
                    className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-105 shrink-0 ${
                      isActive ? card.iconBoxActive : card.iconBoxInactive
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>

                  <span
                    className={`text-[9px] sm:text-[10px] font-extrabold px-1.5 sm:px-2 py-0.5 rounded-md sm:rounded-lg truncate max-w-[85px] sm:max-w-[110px] transition-colors ${
                      isActive ? card.badgeActive : card.badgeInactive
                    }`}
                  >
                    {card.stat}
                  </span>
                </div>

                {/* Middle Section: Card Title & Subtitle */}
                <div className="relative z-10 space-y-0.5 my-auto">
                  <h3
                    className={`text-xs sm:text-sm font-black tracking-tight leading-snug line-clamp-1 ${
                      isActive ? 'text-white' : 'text-[#1A1A2E]'
                    }`}
                  >
                    {card.title}
                  </h3>
                  <p
                    className={`text-[9.5px] sm:text-[11px] leading-tight line-clamp-1 ${
                      isActive ? card.descActive : card.descInactive
                    }`}
                  >
                    {card.description}
                  </p>
                </div>

                {/* Bottom Row: Active Status Indicator / Action Hint */}
                <div className="relative z-10 pt-1.5 border-t border-current/10 flex items-center justify-between">
                  <span
                    className={`text-[9px] sm:text-[10px] font-bold flex items-center gap-1 ${
                      isActive ? 'text-white' : 'text-[#1A1A2E] group-hover:text-blue-600'
                    }`}
                  >
                    {isActive ? (
                      <>
                        <CheckCircle2 className="w-3 h-3 text-white" />
                        <span>النشط</span>
                      </>
                    ) : (
                      <>
                        <span>اختيار</span>
                        <ArrowUpRight className="w-3 h-3 transform transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </>
                    )}
                  </span>

                  {/* Active Indicator Dot */}
                  {isActive && (
                    <span className="w-1.5 h-1.5 rounded-full bg-white shadow-sm shadow-white animate-pulse" />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Carousel Pagination Dots */}
        <div className="flex items-center justify-center gap-1.5 pt-0.5">
          {settingsCards.map((card, idx) => (
            <button
              key={card.id}
              onClick={() => {
                setActiveSubTab(card.id);
                scrollToCard(idx);
              }}
              title={card.title}
              className={`transition-all duration-300 rounded-full cursor-pointer ${
                activeSubTab === card.id
                  ? 'w-6 h-1.5 bg-[#4A90D9]'
                  : 'w-1.5 h-1.5 bg-gray-300 hover:bg-gray-400'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Selected Tab Content Rendering */}
      <div className="transition-all duration-300">
        {/* Sub-tab 1: Dynamic Form Builder */}
        {activeSubTab === 'forms' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-indigo-50/80 border border-indigo-200 text-xs text-indigo-950 flex items-center justify-between shadow-xs">
              <span className="leading-relaxed">
                💡 <strong>محرك النماذج المخصصة:</strong> يمكنك تخصيص الحقول، وترتيب أرقام الصفوف لكل حقل لتحديد كيفية عرضها في شاشة إدخال الأصول، وتعديل أو حذف القوالب بصلاحية المدير.
              </span>
            </div>
            <FormBuilderView />
          </div>
        )}

        {/* Sub-tab 2: Organizational Structure */}
        {activeSubTab === 'org_structure' && (
          <OrgStructureSettings />
        )}

        {/* Sub-tab 3: Job Positions */}
        {activeSubTab === 'job_positions' && (
          <JobPositionsSettings />
        )}

        {/* Sub-tab: Item Catalog Settings */}
        {activeSubTab === 'item_catalog' && (
          <ItemCatalogSettings />
        )}

        {/* Sub-tab 4: System Governance & Policies */}
        {activeSubTab === 'system' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-4 shadow-sm">
              <h3 className="text-base font-bold text-[#1A1A2E] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-purple-600" />
                <span>مصفوفة الصلاحيات والحوكمة</span>
              </h3>
              <p className="text-xs text-[#4A4A5A]">
                توزيع الأدوار وسلطات الاعتماد المعتمدة في النظام وفق نموذج RBAC المحكم:
              </p>
              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-2xl bg-purple-50/70 border border-purple-200">
                  <span className="font-bold text-purple-900 block">مدير النظام (System Admin)</span>
                  <span className="text-purple-700">تحكم كامل، بناء وتعديل النماذج، إدارة الهيكل والمسميات، حذف الكيانات من شاشات التعديل، إدارة المستخدمين والتهيئة.</span>
                </div>
                <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200">
                  <span className="font-bold text-blue-900 block">سلطة الاعتماد (Approval Authority)</span>
                  <span className="text-blue-700">اعتماد طلبات صرف قطع الغيار من المخزون، المصادقة النهائية وإغلاق التذاكر.</span>
                </div>
                <div className="p-3 rounded-2xl bg-cyan-50/70 border border-cyan-200">
                  <span className="font-bold text-cyan-900 block">مهندسو الدعم والشبكات (Support & Network Engineers)</span>
                  <span className="text-cyan-700">استلام بلاغات الصيانة، فحص الأصول، طلب قطع الغيار، ورفع تقارير الإنجاز الفنية.</span>
                </div>
                <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200">
                  <span className="font-bold text-amber-900 block">أخصائي موظف (Specialist Employee)</span>
                  <span className="text-amber-700">فتح بلاغات الأعطال ومتابعة تذاكره والأصول المسندة لعهدته الشخصية.</span>
                </div>
              </div>
            </div>

            <div className="glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-4 shadow-sm">
              <h3 className="text-base font-bold text-[#1A1A2E] flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-emerald-600" />
                <span>سياسات اتفاقية مستوى الخدمة (SLA) وتنبيهات المخزون</span>
              </h3>
              <div className="space-y-3 text-xs">
                <div className="p-3 rounded-2xl bg-white/70 border border-white flex items-center justify-between">
                  <div>
                    <span className="font-bold text-[#1A1A2E] block">زمن الاستجابة للأولوية الحرجة</span>
                    <span className="text-[#8E8E93]">التذاكر ذات الأثر الشامل على الخوادم والشبكة</span>
                  </div>
                  <span className="font-mono font-bold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-xl">أقل من ساعة</span>
                </div>
                <div className="p-3 rounded-2xl bg-white/70 border border-white flex items-center justify-between">
                  <div>
                    <span className="font-bold text-[#1A1A2E] block">زمن الاستجابة للأولوية العالية</span>
                    <span className="text-[#8E8E93]">أجهزة العمل الفردية المعطلة كلياً</span>
                  </div>
                  <span className="font-mono font-bold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-xl">أقل من 4 ساعات</span>
                </div>
                <div className="p-3 rounded-2xl bg-white/70 border border-white flex items-center justify-between">
                  <div>
                    <span className="font-bold text-[#1A1A2E] block">تنبيه الحد الأدنى للمخزون</span>
                    <span className="text-[#8E8E93]">إشعار آلي عند انخفاض رصيد قطع الغيار</span>
                  </div>
                  <span className="font-mono font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-xl">مفعل تلقائياً</span>
                </div>
              </div>
            </div>

            {/* Biometric Login Setting Card */}
            <div className="glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-4 shadow-sm md:col-span-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-white flex items-center justify-center shadow-md">
                    <Fingerprint className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#1A1A2E]">تفعيل الدخول للتطبيق بالبصمة (Biometric Login)</h3>
                    <p className="text-xs text-[#4A4A5A] mt-0.5">
                      السماح للمستخدمين بتسجيل الدخول السريع إلى التطبيق باستخدام بصمة الإصبع أو المصادقة الحيوية على الأجهزة الداعمة.
                    </p>
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={biometricEnabled}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setBiometricEnabled(val);
                      localStorage.setItem('it_support_biometric_enabled', String(val));
                    }}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-600"></div>
                </label>
              </div>
            </div>
          </div>
        )}

        {/* Sub-tab 5: Database & Backup */}
        {activeSubTab === 'database' && (
          <div className="glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-6 shadow-sm">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-[#1A1A2E] flex items-center gap-2">
                  <Database className="w-5 h-5 text-[#4A90D9]" />
                  <span>إحصائيات وحالة التخزين المحلي (Offline DB)</span>
                </h3>
                <p className="text-xs text-[#8E8E93] mt-1">
                  البيانات مشفرة ومخزنة محلياً في المتصفح بنمط عدم الاتصال أولاً مع طابور مزامنة ثنائي الاتجاه
                </p>
              </div>
              <button
                onClick={handleExportBackup}
                className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#4A90D9] hover:bg-[#3b7dc1] text-white text-xs font-bold transition-all shadow-md shadow-[#4A90D9]/20 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>تصدير نسخة احتياطية (JSON)</span>
              </button>
            </div>

            {backupSuccess && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>تم تصدير ملف النسخة الاحتياطية بنجاح إلى جهازك!</span>
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="p-4 rounded-2xl bg-white/70 border border-white text-center shadow-xs">
                <span className="text-xs text-[#8E8E93] block">الأصول التقنية</span>
                <span className="text-2xl font-extrabold text-[#1A1A2E] font-mono mt-1 block">{assetCount}</span>
              </div>
              <div className="p-4 rounded-2xl bg-white/70 border border-white text-center shadow-xs">
                <span className="text-xs text-[#8E8E93] block">تذاكر الصيانة</span>
                <span className="text-2xl font-extrabold text-[#1A1A2E] font-mono mt-1 block">{ticketCount}</span>
              </div>
              <div className="p-4 rounded-2xl bg-white/70 border border-white text-center shadow-xs">
                <span className="text-xs text-[#8E8E93] block">قطع المخزون</span>
                <span className="text-2xl font-extrabold text-[#1A1A2E] font-mono mt-1 block">{inventoryCount}</span>
              </div>
              <div className="p-4 rounded-2xl bg-white/70 border border-white text-center shadow-xs">
                <span className="text-xs text-[#8E8E93] block">الموظفون</span>
                <span className="text-2xl font-extrabold text-[#1A1A2E] font-mono mt-1 block">{empCount}</span>
              </div>
              <div className="p-4 rounded-2xl bg-white/70 border border-white text-center shadow-xs">
                <span className="text-xs text-[#8E8E93] block">الوحدات التنظيمية</span>
                <span className="text-2xl font-extrabold text-[#1A1A2E] font-mono mt-1 block">{orgCount}</span>
              </div>
              <div className="p-4 rounded-2xl bg-white/70 border border-white text-center shadow-xs">
                <span className="text-xs text-[#8E8E93] block">المسميات الوظيفية</span>
                <span className="text-2xl font-extrabold text-[#1A1A2E] font-mono mt-1 block">{jobCount}</span>
              </div>
            </div>

            {/* Cloud Firestore User Data Synchronization Section */}
            <div className="pt-6 border-t border-gray-100 space-y-3">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-2xl bg-gradient-to-r from-blue-50/90 via-indigo-50/70 to-purple-50/90 border border-blue-200">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md">
                    <Cloud className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-[#1A1A2E]">مزامنة وترحيل بيانات المستخدم سحابياً</h4>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 border border-emerald-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        متصل ومفعل
                      </span>
                    </div>
                    <p className="text-xs text-[#4A4A5A] mt-0.5">
                      ترحيل ومزامنة سجلات وبيانات المستخدم الحالي فقط إلى Firestore بدون ترحيل أو تعديل لهيكل الجداول (Schema).
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handlePullFromFirestore}
                    disabled={isPulling}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold transition-all shadow-md shadow-emerald-500/20 cursor-pointer disabled:opacity-50"
                    title="سحب وتحديث جميع البيانات من Firestore إلى التخزين المحلي"
                  >
                    <DownloadCloud className={`w-4 h-4 ${isPulling ? 'animate-bounce' : ''}`} />
                    <span>{isPulling ? 'جاري السحب...' : 'سحب البيانات من السيرفر'}</span>
                  </button>

                  <button
                    onClick={handleMigrateToFirestore}
                    disabled={isMigrating}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white text-xs font-bold transition-all shadow-md shadow-indigo-500/20 cursor-pointer disabled:opacity-50"
                    title="ترحيل ومزامنة البيانات الخاصة بك فقط إلى Firestore"
                  >
                    <UploadCloud className={`w-4 h-4 ${isMigrating ? 'animate-bounce' : ''}`} />
                    <span>{isMigrating ? 'جاري ترحيل...' : 'ترحيل بياناتي إلى Firestore'}</span>
                  </button>
                </div>
              </div>

              {migrationStatus && (
                <div
                  className={`p-3.5 rounded-2xl text-xs flex items-center justify-between border ${
                    migrationStatus.success
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border-rose-200'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {migrationStatus.success ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                    )}
                    <span>{migrationStatus.message}</span>
                  </div>
                  <button
                    onClick={() => setMigrationStatus(null)}
                    className="p-1 hover:bg-black/5 rounded-lg cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
