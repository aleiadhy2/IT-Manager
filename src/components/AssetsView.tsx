import React, { useState, useRef, useEffect } from 'react';
import {
  Server,
  Plus,
  Search,
  Filter,
  Laptop,
  Printer,
  Network,
  Cpu,
  Tag,
  User,
  Building,
  CheckCircle2,
  AlertTriangle,
  X,
  ExternalLink,
  Sliders,
  Calendar,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Layers,
  ArrowUpRight,
} from 'lucide-react';
import { db } from '../data/localDb';
import { Asset, AssetFieldDefinition, AssetStatus } from '../types';
import { useConfirm } from '../context/ConfirmContext';

interface AssetsViewProps {}

export const AssetsView: React.FC<AssetsViewProps> = () => {
  const { confirmDialog } = useConfirm();
  const [selectedTypeId, setSelectedTypeId] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingAsset, setEditingAsset] = useState<Asset | null>(null);
  const [empDropdownOpen, setEmpDropdownOpen] = useState(false);
  const [empSearchQuery, setEmpSearchQuery] = useState('');
  const empDropdownRef = useRef<HTMLDivElement>(null);
  const [viewDetailsAsset, setViewDetailsAsset] = useState<
    (Asset & { assetType?: any; employee?: any; unit?: any }) | null
  >(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (empDropdownRef.current && !empDropdownRef.current.contains(event.target as Node)) {
        setEmpDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const scrollToCard = (index: number) => {
    if (!scrollContainerRef.current) return;
    const container = scrollContainerRef.current;
    const cards = container.querySelectorAll<HTMLElement>('.asset-filter-card');
    const targetCard = cards[index];
    if (!targetCard) return;

    const totalCards = cards.length;
    if (index === 0) {
      targetCard.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
    } else if (index === totalCards - 1) {
      targetCard.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'end' });
    } else {
      targetCard.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  };

  const scroll = (direction: 'next' | 'prev') => {
    if (!scrollContainerRef.current) return;
    const container = scrollContainerRef.current;
    const card = container.querySelector('.asset-filter-card') as HTMLElement;
    const scrollAmount = card ? card.offsetWidth + 14 : 160;
    const delta = direction === 'next' ? -scrollAmount : scrollAmount;
    container.scrollBy({ left: delta, behavior: 'smooth' });
  };

  // Form State
  const [formData, setFormData] = useState<{
    asset_type_id: string;
    asset_tag: string;
    display_name: string;
    serial_number: string;
    assigned_employee_id: string;
    organizational_unit_id: string;
    asset_status: AssetStatus;
    notes: string;
    dynamic_values: Record<string, any>;
  }>({
    asset_type_id: 'at-computer',
    asset_tag: '',
    display_name: '',
    serial_number: '',
    assigned_employee_id: '',
    organizational_unit_id: '',
    asset_status: 'excellent',
    notes: '',
    dynamic_values: {},
  });

  const currentUser = db.getCurrentUser();
  const assets = db.getAssets();
  const assetTypes = db.getAssetTypes(true);
  const employees = db.getEmployees();
  const orgUnits = db.getOrgUnits();
  const allFieldDefinitions = db.getFieldDefinitions();

  const userRole = currentUser?.role || 'system_admin';
  const myEmpId = currentUser?.employee_id || '';
  const isAdmin = userRole === 'system_admin';
  const canCreateAssets = isAdmin || !!currentUser?.can_create_assets;
  const canEditExistingAssets = isAdmin || !!currentUser?.can_edit_existing_assets;

  // Determine if current user can edit a specific asset
  const canEditAsset = (asset: Asset): boolean => {
    if (isAdmin) return true;
    if (canEditExistingAssets) return true;
    if (canCreateAssets) {
      return db.isAssetUnsyncedByCurrentUser(asset);
    }
    return false;
  };

  const filteredAssets = assets.filter((asset) => {
    // Specialist employee without extra asset permissions only sees their personal custody
    if (userRole === 'specialist_employee' && !canCreateAssets && !canEditExistingAssets) {
      if (asset.assigned_employee_id !== myEmpId) return false;
    }
    if (selectedTypeId !== 'all' && asset.asset_type_id !== selectedTypeId) return false;
    if (statusFilter !== 'all' && asset.asset_status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = asset.display_name.toLowerCase().includes(q);
      const matchTag = asset.asset_tag.toLowerCase().includes(q);
      const matchSerial = (asset.serial_number || '').toLowerCase().includes(q);
      if (!matchName && !matchTag && !matchSerial) return false;
    }
    return true;
  });

  const currentTypeFields = allFieldDefinitions.filter((f) => f.asset_type_id === formData.asset_type_id);

  const openAddModal = (typeId?: string) => {
    if (!canCreateAssets) {
      alert('ليس لديك صلاحية لإضافة أصل جديد');
      return;
    }
    const targetType = typeId || assetTypes[0]?.id || 'at-computer';
    setFormData({
      asset_type_id: targetType,
      asset_tag: `AST-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
      display_name: '',
      serial_number: '',
      assigned_employee_id: '',
      organizational_unit_id: '',
      asset_status: 'excellent',
      notes: '',
      dynamic_values: {},
    });
    setEmpSearchQuery('');
    setEmpDropdownOpen(false);
    setEditingAsset(null);
    setShowAddModal(true);
  };

  const openEditModal = (asset: Asset) => {
    if (!canEditAsset(asset)) {
      alert('ليس لديك صلاحية لتعديل هذا الأصل التقني');
      return;
    }
    const assignedEmp = asset.assigned_employee_id
      ? employees.find((emp) => emp.id === asset.assigned_employee_id)
      : undefined;
    setFormData({
      asset_type_id: asset.asset_type_id,
      asset_tag: asset.asset_tag,
      display_name: asset.display_name,
      serial_number: asset.serial_number || '',
      assigned_employee_id: asset.assigned_employee_id || '',
      organizational_unit_id: assignedEmp
        ? assignedEmp.organizational_unit_id || ''
        : asset.organizational_unit_id || '',
      asset_status: asset.asset_status,
      notes: asset.notes || '',
      dynamic_values: { ...(asset.dynamic_values || {}) },
    });
    setEmpSearchQuery('');
    setEmpDropdownOpen(false);
    setEditingAsset(asset);
    setShowAddModal(true);
  };

  const handleSaveAsset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.display_name.trim()) return;

    if (editingAsset) {
      if (!canEditAsset(editingAsset)) {
        alert('ليس لديك صلاحية لتعديل هذا الأصل التقني');
        return;
      }
    } else {
      if (!canCreateAssets) {
        alert('ليس لديك صلاحية لإضافة أصول جديدة');
        return;
      }
    }

    const saveAssetRecord = () => {
      try {
        db.saveAsset({
          id: editingAsset ? editingAsset.id : undefined,
          asset_type_id: formData.asset_type_id,
          asset_tag: formData.asset_tag,
          display_name: formData.display_name,
          serial_number: formData.serial_number || null,
          assigned_employee_id: formData.assigned_employee_id || null,
          organizational_unit_id: formData.organizational_unit_id || null,
          asset_status: formData.asset_status,
          notes: formData.notes || null,
          dynamic_values: formData.dynamic_values,
        });
        setShowAddModal(false);
        setEditingAsset(null);
      } catch (err: any) {
        alert(err.message || 'حدث خطأ أثناء حفظ الأصل التقني');
      }
    };

    if (editingAsset) {
      confirmDialog({
        title: 'تأكيد تعديل بيانات الأصل',
        message: `هل أنت متأكد من حفظ التعديلات على الأصل "${formData.display_name}" (${formData.asset_tag})؟`,
        confirmText: 'نعم، حفظ التعديلات',
        variant: 'warning',
        onConfirm: saveAssetRecord,
      });
      return;
    }

    saveAssetRecord();
  };

  const handleDeleteAsset = () => {
    if (!editingAsset) return;
    if (currentUser?.role !== 'system_admin') {
      return;
    }
    confirmDialog({
      title: 'تأكيد حذف الأصل',
      message: `هل أنت متأكد من رغبتك في حذف الأصل "${editingAsset.display_name}" (${editingAsset.asset_tag}) نهائياً؟`,
      onConfirm: () => {
        try {
          db.deleteAsset(editingAsset.id);
          setShowAddModal(false);
          setEditingAsset(null);
        } catch (err: any) {
          console.error('Error deleting asset:', err);
        }
      },
    });
  };

  const getAssetIcon = (iconKey: string) => {
    switch (iconKey.toLowerCase()) {
      case 'laptop':
      case 'computer':
        return Laptop;
      case 'printer':
        return Printer;
      case 'network':
      case 'switch':
        return Network;
      default:
        return Server;
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A2E] tracking-tight">
            الأصول التقنية والمعدات
          </h2>
          <p className="text-xs sm:text-sm text-[#4A4A5A]">
            إدارة ديناميكية تدعم الحقول المخصصة للحواسيب، الطابعات، السويتشات، وكافة الأجهزة
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!canCreateAssets && userRole === 'specialist_employee' && (
            <div className="px-3.5 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-xs font-bold text-amber-900 shadow-2xs">
              العهدة المسلمة لك شخصياً ({filteredAssets.length} أصل)
            </div>
          )}

          {isAdmin ? (
            <span className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl bg-purple-100 text-purple-800 text-[11px] font-bold border border-purple-200">
              صلاحية مدير النظام (تحكم كامل)
            </span>
          ) : canCreateAssets && canEditExistingAssets ? (
            <span className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl bg-blue-100 text-blue-800 text-[11px] font-bold border border-blue-200">
              صلاحية: إضافة أصول جديدة وتعديل الأصول
            </span>
          ) : canCreateAssets ? (
            <span className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl bg-teal-100 text-teal-800 text-[11px] font-bold border border-teal-200">
              صلاحية: إضافة أصل وتعديل المدخلات حديثاً قبل المزامنة
            </span>
          ) : canEditExistingAssets ? (
            <span className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl bg-indigo-100 text-indigo-800 text-[11px] font-bold border border-indigo-200">
              صلاحية: تعديل الأصول المخزنة
            </span>
          ) : null}
        </div>
      </div>

      {/* Asset Category Carousel */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <div className="w-2 h-5 rounded-full bg-[#4A90D9]" />
            <h3 className="text-sm sm:text-base font-black text-[#1A1A2E] tracking-tight">
              تصنيف وفئات الأصول التقنية
            </h3>
          </div>

          <div className="flex items-center gap-2">
            {/* Status Filter dropdown */}
            <div className="flex items-center gap-1.5 text-xs bg-white/80 border border-white rounded-xl px-2.5 py-1 shadow-xs">
              <span className="font-bold text-[#8E8E93]">الحالة:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-transparent text-xs font-bold text-[#1A1A2E] focus:outline-none cursor-pointer"
              >
                <option value="all">الكل</option>
                <option value="excellent">ممتاز</option>
                <option value="good">جيد</option>
                <option value="acceptable">مقبول</option>
                <option value="needs_maintenance">بحاجة صيانة</option>
                <option value="out_of_service">خارج الخدمة</option>
              </select>
            </div>

            {/* Carousel Navigation Buttons */}
            <div className="flex items-center gap-1">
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
        </div>

        {/* Carousel Track */}
        <div
          ref={scrollContainerRef}
          className="flex gap-2.5 sm:gap-3 md:gap-3.5 overflow-x-auto scroll-smooth snap-x snap-mandatory pb-2 pt-1 px-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {(() => {
            const TYPE_PALETTES = [
              {
                activeGradient: 'bg-gradient-to-br from-indigo-600 via-indigo-700 to-purple-900 text-white border-indigo-400 shadow-xl shadow-indigo-600/35 ring-4 ring-indigo-400/40',
                inactiveCard: 'bg-gradient-to-br from-white/95 via-indigo-50/50 to-purple-50/30 border-indigo-200/90 text-[#1A1A2E] hover:border-indigo-400 hover:shadow-md',
                iconBoxActive: 'bg-white/20 text-white shadow-inner backdrop-blur-md border border-white/30',
                iconBoxInactive: 'bg-gradient-to-tr from-indigo-600 to-purple-600 text-white shadow-md shadow-indigo-500/30',
                badgeActive: 'bg-white/20 text-white border border-white/30',
                badgeInactive: 'bg-indigo-100 text-indigo-800 border border-indigo-200',
                descActive: 'text-indigo-100',
                descInactive: 'text-[#5C5C70]',
                accentGlow: 'from-indigo-500/20 to-purple-500/20',
              },
              {
                activeGradient: 'bg-gradient-to-br from-emerald-600 via-teal-700 to-cyan-900 text-white border-emerald-400 shadow-xl shadow-emerald-600/35 ring-4 ring-emerald-400/40',
                inactiveCard: 'bg-gradient-to-br from-white/95 via-emerald-50/50 to-teal-50/30 border-emerald-200/90 text-[#1A1A2E] hover:border-emerald-400 hover:shadow-md',
                iconBoxActive: 'bg-white/20 text-white shadow-inner backdrop-blur-md border border-white/30',
                iconBoxInactive: 'bg-gradient-to-tr from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-500/30',
                badgeActive: 'bg-white/20 text-white border border-white/30',
                badgeInactive: 'bg-emerald-100 text-emerald-800 border border-emerald-200',
                descActive: 'text-emerald-100',
                descInactive: 'text-[#5C5C70]',
                accentGlow: 'from-emerald-500/20 to-teal-500/20',
              },
              {
                activeGradient: 'bg-gradient-to-br from-amber-500 via-orange-600 to-rose-700 text-white border-amber-300 shadow-xl shadow-amber-600/35 ring-4 ring-amber-400/40',
                inactiveCard: 'bg-gradient-to-br from-white/95 via-amber-50/50 to-orange-50/30 border-amber-200/90 text-[#1A1A2E] hover:border-amber-400 hover:shadow-md',
                iconBoxActive: 'bg-white/20 text-white shadow-inner backdrop-blur-md border border-white/30',
                iconBoxInactive: 'bg-gradient-to-tr from-amber-500 to-orange-600 text-white shadow-md shadow-amber-500/30',
                badgeActive: 'bg-white/20 text-white border border-white/30',
                badgeInactive: 'bg-amber-100 text-amber-800 border border-amber-200',
                descActive: 'text-amber-100',
                descInactive: 'text-[#5C5C70]',
                accentGlow: 'from-amber-500/20 to-orange-500/20',
              },
              {
                activeGradient: 'bg-gradient-to-br from-rose-600 via-pink-700 to-purple-950 text-white border-rose-400 shadow-xl shadow-rose-600/35 ring-4 ring-rose-400/40',
                inactiveCard: 'bg-gradient-to-br from-white/95 via-rose-50/50 to-pink-50/30 border-rose-200/90 text-[#1A1A2E] hover:border-rose-400 hover:shadow-md',
                iconBoxActive: 'bg-white/20 text-white shadow-inner backdrop-blur-md border border-white/30',
                iconBoxInactive: 'bg-gradient-to-tr from-rose-600 to-pink-600 text-white shadow-md shadow-rose-500/30',
                badgeActive: 'bg-white/20 text-white border border-white/30',
                badgeInactive: 'bg-rose-100 text-rose-800 border border-rose-200',
                descActive: 'text-rose-100',
                descInactive: 'text-[#5C5C70]',
                accentGlow: 'from-rose-500/20 to-pink-500/20',
              },
              {
                activeGradient: 'bg-gradient-to-br from-cyan-600 via-blue-700 to-slate-950 text-white border-cyan-400 shadow-xl shadow-cyan-600/35 ring-4 ring-cyan-400/40',
                inactiveCard: 'bg-gradient-to-br from-white/95 via-cyan-50/50 to-blue-50/30 border-cyan-200/90 text-[#1A1A2E] hover:border-cyan-400 hover:shadow-md',
                iconBoxActive: 'bg-white/20 text-white shadow-inner backdrop-blur-md border border-white/30',
                iconBoxInactive: 'bg-gradient-to-tr from-cyan-600 to-blue-600 text-white shadow-md shadow-cyan-500/30',
                badgeActive: 'bg-white/20 text-white border border-white/30',
                badgeInactive: 'bg-cyan-100 text-cyan-800 border border-cyan-200',
                descActive: 'text-cyan-100',
                descInactive: 'text-[#5C5C70]',
                accentGlow: 'from-cyan-500/20 to-blue-500/20',
              },
            ];

            const allCards = [
              {
                id: 'all',
                name_ar: 'كافة الأنظمة والأصول',
                code: 'ALL',
                count: assets.length,
                icon: Layers,
                color: {
                  activeGradient: 'bg-gradient-to-br from-blue-600 via-indigo-600 to-slate-900 text-white border-blue-400 shadow-xl shadow-blue-600/35 ring-4 ring-blue-400/40',
                  inactiveCard: 'bg-gradient-to-br from-white/95 via-blue-50/50 to-indigo-50/30 border-blue-200/90 text-[#1A1A2E] hover:border-blue-400 hover:shadow-md',
                  iconBoxActive: 'bg-white/20 text-white shadow-inner backdrop-blur-md border border-white/30',
                  iconBoxInactive: 'bg-gradient-to-tr from-blue-600 to-indigo-600 text-white shadow-md shadow-blue-500/30',
                  badgeActive: 'bg-white/20 text-white border border-white/30',
                  badgeInactive: 'bg-blue-100 text-blue-800 border border-blue-200',
                  descActive: 'text-blue-100',
                  descInactive: 'text-[#5C5C70]',
                  accentGlow: 'from-blue-500/20 to-indigo-500/20',
                },
                tag: 'عرض شامل',
              },
              ...assetTypes.map((type, i) => {
                const Icon = getAssetIcon(type.icon_key);
                const count = assets.filter((a) => a.asset_type_id === type.id).length;
                const palette = TYPE_PALETTES[i % TYPE_PALETTES.length];
                return {
                  id: type.id,
                  name_ar: type.name_ar,
                  code: type.code || type.icon_key,
                  count,
                  icon: Icon,
                  color: palette,
                  tag: `كود ${type.code || type.icon_key}`,
                };
              }),
            ];

            return allCards.map((card, idx) => {
              const isActive = selectedTypeId === card.id;
              const Icon = card.icon;
              const snapClass = idx === 0 ? 'snap-start' : idx === allCards.length - 1 ? 'snap-end' : 'snap-center';

              return (
                <button
                  key={card.id}
                  onClick={() => {
                    setSelectedTypeId(card.id);
                    scrollToCard(idx);
                  }}
                  className={`asset-filter-card group relative text-right flex flex-col justify-between p-3 sm:p-3.5 md:p-4 rounded-2xl border transition-all duration-300 ${snapClass} cursor-pointer shrink-0 
                    w-[calc((100%-2*0.625rem)/3)] md:w-[calc((100%-3*0.75rem)/4)] lg:w-[calc((100%-3*0.875rem)/4)] aspect-square overflow-hidden
                    ${isActive ? card.color.activeGradient : card.color.inactiveCard}`}
                >
                  {/* Radial glow */}
                  <div
                    className={`absolute -top-8 -left-8 w-20 h-20 rounded-full blur-xl pointer-events-none transition-opacity duration-300 ${
                      isActive ? 'bg-white/20 opacity-80' : `bg-gradient-to-br ${card.color.accentGlow} opacity-0 group-hover:opacity-100`
                    }`}
                  />

                  {/* Corner icon watermark */}
                  <Icon
                    className={`absolute -bottom-2 -left-2 w-16 h-16 sm:w-20 sm:h-20 transform -rotate-12 pointer-events-none transition-transform duration-500 group-hover:scale-110 ${
                      isActive ? 'text-white/10' : 'text-black/[0.03]'
                    }`}
                  />

                  {/* Top row */}
                  <div className="relative z-10 flex items-start justify-between gap-1.5">
                    <div
                      className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl flex items-center justify-center transition-transform duration-300 group-hover:scale-105 shrink-0 ${
                        isActive ? card.color.iconBoxActive : card.color.iconBoxInactive
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                    </div>

                    <span
                      className={`text-[9px] sm:text-[10px] font-extrabold px-1.5 sm:px-2 py-0.5 rounded-md sm:rounded-lg truncate max-w-[85px] sm:max-w-[110px] transition-colors ${
                        isActive ? card.color.badgeActive : card.color.badgeInactive
                      }`}
                    >
                      {card.count} أصل
                    </span>
                  </div>

                  {/* Middle row */}
                  <div className="relative z-10 space-y-0.5 my-auto">
                    <h3
                      className={`text-xs sm:text-sm font-black tracking-tight leading-snug line-clamp-1 ${
                        isActive ? 'text-white' : 'text-[#1A1A2E]'
                      }`}
                    >
                      {card.name_ar}
                    </h3>
                    <p
                      className={`text-[9.5px] sm:text-[11px] leading-tight line-clamp-1 ${
                        isActive ? card.color.descActive : card.color.descInactive
                      }`}
                    >
                      {card.tag}
                    </p>
                  </div>

                  {/* Bottom row */}
                  <div className="relative z-10 pt-1.5 border-t border-current/10 flex items-center justify-between">
                    <span
                      className={`text-[9px] sm:text-[10px] font-bold flex items-center gap-1 ${
                        isActive ? 'text-white' : 'text-[#1A1A2E] group-hover:text-blue-600'
                      }`}
                    >
                      {isActive ? (
                        <>
                          <CheckCircle2 className="w-3 h-3 text-white" />
                          <span>محدد</span>
                        </>
                      ) : (
                        <>
                          <span>تصفية</span>
                          <ArrowUpRight className="w-3 h-3 transform transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                        </>
                      )}
                    </span>

                    {isActive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white shadow-sm shadow-white animate-pulse" />
                    )}
                  </div>
                </button>
              );
            });
          })()}
        </div>

        {/* Carousel Dots */}
        <div className="flex items-center justify-center gap-1.5 pt-0.5">
          {['all', ...assetTypes.map((t) => t.id)].map((typeId, idx) => (
            <button
              key={typeId}
              onClick={() => {
                setSelectedTypeId(typeId);
                scrollToCard(idx);
              }}
              className={`transition-all duration-300 rounded-full cursor-pointer ${
                selectedTypeId === typeId
                  ? 'w-6 h-1.5 bg-[#4A90D9]'
                  : 'w-1.5 h-1.5 bg-gray-300 hover:bg-gray-400'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Search Input Controls */}
      <div className="glass-card-t1 rounded-2xl p-3 sm:p-4 border border-white/80">
        <div className="relative">
          <Search className="w-4 h-4 text-[#8E8E93] absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="البحث باسم الجهاز، الباركود (Asset Tag)، أو الرقم التسلسلي..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pr-9 pl-4 py-2 rounded-xl bg-white/70 border border-white/60 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#4A90D9]"
          />
        </div>
      </div>


      {/* Asset Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredAssets.map((asset) => {
          const type = asset.assetType;
          const Icon = getAssetIcon(type?.icon_key || 'server');
          const isLocalOnly = asset.server_version === 0;

          const statusColor =
            asset.asset_status === 'excellent'
              ? 'bg-emerald-100 text-emerald-800'
              : asset.asset_status === 'good'
              ? 'bg-blue-100 text-blue-800'
              : asset.asset_status === 'needs_maintenance'
              ? 'bg-amber-100 text-amber-800'
              : 'bg-rose-100 text-rose-800';

          const statusLabel =
            asset.asset_status === 'excellent'
              ? 'ممتاز'
              : asset.asset_status === 'good'
              ? 'جيد'
              : asset.asset_status === 'acceptable'
              ? 'مقبول'
              : asset.asset_status === 'needs_maintenance'
              ? 'بحاجة صيانة'
              : 'خارج الخدمة';

          return (
            <div
              key={asset.id}
              className="glass-card-t2 hover:bg-white/95 rounded-3xl p-5 border border-white/70 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4 group"
            >
              <div className="space-y-3">
                {/* Header Tag & Icon */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-white/80 flex items-center justify-center text-[#4A90D9] shadow-sm">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="font-mono text-xs font-extrabold text-[#4A90D9] block">
                        {asset.asset_tag}
                      </span>
                      <span className="text-[11px] text-[#8E8E93]">{type?.name_ar}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    {db.isAssetUnsyncedByCurrentUser(asset) && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border bg-amber-100/90 text-amber-900 border-amber-300">
                        مدخل حديثاً (غير متزامن)
                      </span>
                    )}
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        isLocalOnly
                          ? 'bg-amber-100/80 text-amber-900 border-amber-300'
                          : 'bg-emerald-100/80 text-emerald-800 border-emerald-300'
                      }`}
                    >
                      {isLocalOnly ? 'محفوظ محلياً' : 'متزامن'}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${statusColor}`}>
                      {statusLabel}
                    </span>
                  </div>
                </div>

                {/* Display Name */}
                <h3 className="text-sm sm:text-base font-bold text-[#1A1A2E] leading-snug">
                  {asset.display_name}
                </h3>

                {/* Dynamic Spec Snippets */}
                {asset.dynamic_values && Object.keys(asset.dynamic_values).length > 0 && (
                  <div className="p-2.5 rounded-xl bg-white/60 border border-white/80 space-y-1 text-[11px]">
                    {Object.entries(asset.dynamic_values).slice(0, 3).map(([key, val]) => {
                      const def = allFieldDefinitions.find((f) => f.field_key === key);
                      if (!val || val === '') return null;
                      return (
                        <div key={key} className="flex justify-between text-[#4A4A5A]">
                          <span className="text-[#8E8E93]">{def?.label_ar || key}:</span>
                          <span className="font-semibold text-[#1A1A2E] truncate max-w-[150px]">
                            {typeof val === 'boolean' ? (val ? 'نعم' : 'لا') : String(val)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Serial & Assignment metadata */}
                <div className="space-y-1 text-[11px] text-[#4A4A5A]">
                  {asset.serial_number && (
                    <div className="flex items-center gap-1.5 font-mono">
                      <span className="text-[#8E8E93]">S/N:</span>
                      <span>{asset.serial_number}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5 text-[#8E8E93]" />
                    <span>المعين له:</span>
                    <span className="font-bold text-[#1A1A2E]">{asset.employee?.full_name || 'غير مخصص (بالمخزن)'}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5 text-[#8E8E93]" />
                    <span>الوحدة:</span>
                    <span className="font-medium text-[#1A1A2E]">{asset.unit?.name || 'العهدة العامة'}</span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-between pt-2 border-t border-white/60">
                <button
                  onClick={() => setViewDetailsAsset(asset)}
                  className="text-xs font-bold text-[#4A90D9] hover:underline cursor-pointer"
                >
                  كافة المواصفات ←
                </button>
                {canEditAsset(asset) ? (
                  <button
                    onClick={() => openEditModal(asset)}
                    className="px-3 py-1 rounded-xl glass-button-t4 text-xs font-semibold text-[#1A1A2E] hover:bg-white cursor-pointer"
                    title={
                      !isAdmin && !canEditExistingAssets && canCreateAssets
                        ? 'تعديل هذا الأصل المدخل حديثاً من قبلك قبل المزامنة'
                        : 'تعديل بيانات الأصل'
                    }
                  >
                    تعديل
                  </button>
                ) : (
                  <span className="text-[11px] text-[#8E8E93] font-medium">عرض فقط</span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {filteredAssets.length === 0 && (
        <div className="glass-card-t1 rounded-3xl p-12 text-center space-y-3">
          <Server className="w-12 h-12 text-[#8E8E93] mx-auto opacity-50" />
          <h3 className="text-base font-bold text-[#1A1A2E]">لا توجد أصول مطابقة في هذا التصنيف</h3>
          <p className="text-xs text-[#4A4A5A]">يمكنك إضافة أصل جديد أو إعادة تعيين الفلاتر.</p>
        </div>
      )}

      {/* DYNAMIC ASSET FORM MODAL (Add / Edit) */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveAsset}
            className="glass-card-t1 rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-5 border border-white shadow-2xl animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between border-b pb-3 border-gray-100">
              <h3 className="text-base sm:text-lg font-bold text-[#1A1A2E]">
                {editingAsset ? 'تعديل بيانات الأصل التقني' : 'تسجيل أصل تقني جديد'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[65vh] overflow-y-auto pr-1">
              {/* Asset Type Selector */}
              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">نوع الأصل التقني *</label>
                <select
                  disabled={!!editingAsset}
                  value={formData.asset_type_id}
                  onChange={(e) => setFormData({ ...formData, asset_type_id: e.target.value, dynamic_values: {} })}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-semibold"
                >
                  {assetTypes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name_ar}
                    </option>
                  ))}
                </select>
              </div>

              {/* Asset Tag */}
              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">رمز الباركود / Asset Tag *</label>
                <input
                  type="text"
                  required
                  value={formData.asset_tag}
                  onChange={(e) => setFormData({ ...formData, asset_tag: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-mono font-bold"
                />
              </div>

              {/* Display Name */}
              <div className="sm:col-span-2">
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">اسم / وصف الجهاز *</label>
                <input
                  type="text"
                  required
                  value={formData.display_name}
                  onChange={(e) => setFormData({ ...formData, display_name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                />
              </div>

              {/* Serial Number */}
              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">الرقم التسلسلي (Serial Number)</label>
                <input
                  type="text"
                  placeholder="مثال: SN-994821"
                  value={formData.serial_number}
                  onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-mono"
                />
              </div>

              {/* Status */}
              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">الحالة الفنية</label>
                <select
                  value={formData.asset_status}
                  onChange={(e) => setFormData({ ...formData, asset_status: e.target.value as AssetStatus })}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                >
                  <option value="excellent">ممتاز</option>
                  <option value="good">جيد</option>
                  <option value="acceptable">مقبول</option>
                  <option value="needs_maintenance">بحاجة صيانة</option>
                  <option value="out_of_service">خارج الخدمة</option>
                </select>
              </div>

              {/* Assigned Employee (Searchable Dropdown) */}
              <div className="relative" ref={empDropdownRef}>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">الموظف المعين له</label>
                {(() => {
                  const selectedEmp = employees.find((emp) => emp.id === formData.assigned_employee_id);
                  const filteredEmployees = employees.filter((emp) => {
                    const q = empSearchQuery.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      emp.full_name.toLowerCase().includes(q) ||
                      (emp.employee_code || '').toLowerCase().includes(q) ||
                      (emp.phone_number || '').toLowerCase().includes(q)
                    );
                  });

                  const handleSelectEmployee = (empId: string) => {
                    const emp = employees.find((item) => item.id === empId);
                    setFormData({
                      ...formData,
                      assigned_employee_id: empId,
                      organizational_unit_id: emp ? emp.organizational_unit_id || '' : '',
                    });
                    setEmpDropdownOpen(false);
                    setEmpSearchQuery('');
                  };

                  return (
                    <>
                      <button
                        type="button"
                        onClick={() => setEmpDropdownOpen((prev) => !prev)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs flex items-center justify-between gap-2 text-right hover:border-blue-300 focus:outline-none focus:ring-2 focus:ring-[#4A90D9]/30 transition-all cursor-pointer"
                      >
                        <span className="truncate font-medium text-[#1A1A2E]">
                          {selectedEmp
                            ? `${selectedEmp.full_name} (${selectedEmp.employee_code})`
                            : '-- غير مخصص (عهدة المستودع) --'}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-gray-400 shrink-0 transition-transform ${
                            empDropdownOpen ? 'rotate-180' : ''
                          }`}
                        />
                      </button>

                      {empDropdownOpen && (
                        <div className="absolute right-0 left-0 top-full mt-1 z-40 bg-white border border-gray-200 rounded-xl shadow-xl overflow-hidden">
                          <div className="p-2 border-b border-gray-100 bg-gray-50/70">
                            <div className="relative">
                              <Search className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                              <input
                                type="text"
                                autoFocus
                                value={empSearchQuery}
                                onChange={(e) => setEmpSearchQuery(e.target.value)}
                                placeholder="ابحث باسم الموظف أو الكود..."
                                className="w-full pr-8 pl-2.5 py-1.5 rounded-lg bg-white border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#4A90D9]/30"
                              />
                            </div>
                          </div>

                          <div className="max-h-48 overflow-y-auto divide-y divide-gray-50">
                            <button
                              type="button"
                              onClick={() => handleSelectEmployee('')}
                              className={`w-full text-right px-3 py-2 text-xs hover:bg-blue-50/70 transition-colors cursor-pointer ${
                                !formData.assigned_employee_id
                                  ? 'bg-blue-50 text-[#4A90D9] font-bold'
                                  : 'text-gray-600'
                              }`}
                            >
                              -- غير مخصص (عهدة المستودع) --
                            </button>

                            {filteredEmployees.length === 0 ? (
                              <div className="px-3 py-3 text-center text-[11px] text-gray-400">
                                لا توجد نتائج مطابقة للبحث
                              </div>
                            ) : (
                              filteredEmployees.map((emp) => {
                                const unitName = orgUnits.find((u) => u.id === emp.organizational_unit_id)?.name;
                                const isSelected = formData.assigned_employee_id === emp.id;
                                return (
                                  <button
                                    key={emp.id}
                                    type="button"
                                    onClick={() => handleSelectEmployee(emp.id)}
                                    className={`w-full text-right px-3 py-2 text-xs hover:bg-blue-50/70 transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                                      isSelected ? 'bg-blue-50 text-[#4A90D9] font-bold' : 'text-[#1A1A2E]'
                                    }`}
                                  >
                                    <span className="truncate">
                                      {emp.full_name} ({emp.employee_code})
                                    </span>
                                    {unitName && (
                                      <span className="text-[10px] text-gray-400 shrink-0 truncate max-w-[110px]">
                                        {unitName}
                                      </span>
                                    )}
                                  </button>
                                );
                              })
                            )}
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>

              {/* Organizational Unit (Read-Only, auto-filled from selected employee) */}
              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">
                  الوحدة التنظيمية التابع لها
                </label>
                <div className="w-full px-3 py-2 rounded-xl bg-gray-100/80 border border-gray-200 text-xs text-gray-700 font-semibold flex items-center gap-2 select-none">
                  <Building className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span className="truncate">
                    {formData.assigned_employee_id
                      ? orgUnits.find((u) => u.id === formData.organizational_unit_id)?.name ||
                        'غير محددة في ملف الموظف'
                      : '-- عهدة عامة (تُحدد تلقائياً عند اختيار الموظف) --'}
                  </span>
                </div>
              </div>

              {/* --- DYNAMIC FORM ENGINE SECTION --- */}
              <div className="sm:col-span-2 pt-3 border-t border-gray-200/80">
                <h4 className="text-xs font-bold text-[#4A90D9] mb-3 flex items-center gap-1.5">
                  <Sliders className="w-4 h-4" />
                  <span>المواصفات الفنية المخصصة (نوع: {assetTypes.find((t) => t.id === formData.asset_type_id)?.name_ar})</span>
                </h4>

                <div className="space-y-3 p-3.5 rounded-2xl bg-white/70 border border-white">
                  {(() => {
                    const rowMap = new Map<number, typeof currentTypeFields>();
                    currentTypeFields.forEach((field) => {
                      const r = field.row_number || 1;
                      if (!rowMap.has(r)) rowMap.set(r, []);
                      rowMap.get(r)!.push(field);
                    });
                    const sortedRows = Array.from(rowMap.entries()).sort((a, b) => a[0] - b[0]);

                    return sortedRows.map(([rowNum, rowFields]) => (
                      <div
                        key={`row-${rowNum}`}
                        className={`grid gap-3 ${
                          rowFields.length === 1
                            ? 'grid-cols-1'
                            : rowFields.length === 2
                            ? 'grid-cols-1 sm:grid-cols-2'
                            : rowFields.length === 3
                            ? 'grid-cols-1 sm:grid-cols-3'
                            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
                        }`}
                      >
                        {rowFields.map((field) => {
                          // Check conditional visibility
                          if (field.condition_json) {
                            try {
                              const cond = JSON.parse(field.condition_json);
                              const dependentVal = formData.dynamic_values[cond.field_key];
                              if (dependentVal !== cond.equals) {
                                return null; // hide field condition not met!
                              }
                            } catch {
                              // ignore malformed condition
                            }
                          }

                          const val = formData.dynamic_values[field.field_key] ?? field.default_value ?? '';

                          const handleFieldChange = (newVal: any) => {
                            setFormData({
                              ...formData,
                              dynamic_values: {
                                ...formData.dynamic_values,
                                [field.field_key]: newVal,
                              },
                            });
                          };

                          if (field.data_type === 'single_select') {
                            return (
                              <div key={field.id}>
                                <label className="text-xs font-semibold text-[#1A1A2E] block mb-1">
                                  {field.label_ar} {field.is_required && '*'}
                                </label>
                                <select
                                  required={field.is_required}
                                  value={val}
                                  onChange={(e) => handleFieldChange(e.target.value)}
                                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                                >
                                  <option value="">اختر {field.label_ar}...</option>
                                  {field.options?.map((opt) => (
                                    <option key={opt.id} value={opt.option_value}>
                                      {opt.option_label_ar}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            );
                          }

                          if (field.data_type === 'boolean') {
                            return (
                              <div key={field.id} className="flex items-center justify-between p-2 rounded-xl bg-white border">
                                <label className="text-xs font-semibold text-[#1A1A2E]">{field.label_ar}</label>
                                <input
                                  type="checkbox"
                                  checked={!!val}
                                  onChange={(e) => handleFieldChange(e.target.checked)}
                                  className="w-4 h-4 text-[#4A90D9] rounded"
                                />
                              </div>
                            );
                          }

                          if (field.data_type === 'integer' || field.data_type === 'decimal') {
                            return (
                              <div key={field.id}>
                                <label className="text-xs font-semibold text-[#1A1A2E] block mb-1">
                                  {field.label_ar} {field.is_required && '*'}
                                </label>
                                <input
                                  type="number"
                                  required={field.is_required}
                                  value={val}
                                  onFocus={(e) => e.target.select()}
                                  onChange={(e) => handleFieldChange(Number(e.target.value))}
                                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-mono"
                                />
                              </div>
                            );
                          }

                          return (
                            <div key={field.id}>
                              <label className="text-xs font-semibold text-[#1A1A2E] block mb-1">
                                {field.label_ar} {field.is_required && '*'}
                              </label>
                              <input
                                type="text"
                                required={field.is_required}
                                value={val}
                                onChange={(e) => handleFieldChange(e.target.value)}
                                placeholder={`أدخل ${field.label_ar}...`}
                                className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                              />
                            </div>
                          );
                        })}
                      </div>
                    ));
                  })()}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 border-t border-gray-100">
              <button
                type="submit"
                className="flex-1 py-2.5 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3b7dc1]"
              >
                {editingAsset ? 'حفظ التعديلات محلياً' : 'تسجيل الأصل وحفظه'}
              </button>
              {editingAsset && currentUser?.role === 'system_admin' && (
                <button
                  type="button"
                  onClick={handleDeleteAsset}
                  className="px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>حذف الأصل</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2.5 rounded-xl glass-button-t4 text-xs font-semibold"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* VIEW ASSET DETAILS MODAL */}
      {viewDetailsAsset && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card-t1 rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-4 border border-white shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b pb-3 border-gray-100">
              <div>
                <span className="font-mono text-xs font-extrabold text-[#4A90D9] block">{viewDetailsAsset.asset_tag}</span>
                <h3 className="text-base font-bold text-[#1A1A2E]">{viewDetailsAsset.display_name}</h3>
              </div>
              <div className="flex gap-2">
                {canEditAsset(viewDetailsAsset) && (
                  <button
                    onClick={() => {
                      openEditModal(viewDetailsAsset);
                      setViewDetailsAsset(null);
                    }}
                    className="px-3 py-1.5 rounded-xl glass-button-t4 text-xs font-bold text-[#4A90D9] hover:bg-blue-50 cursor-pointer"
                  >
                    تعديل
                  </button>
                )}
                {isAdmin && (
                  <button
                    onClick={() => {
                      confirmDialog({
                        title: 'تأكيد حذف الأصل',
                        message: `هل أنت متأكد من حذف الأصل "${viewDetailsAsset.display_name}" نهائياً؟`,
                        onConfirm: () => {
                          db.deleteAsset(viewDetailsAsset.id);
                          setViewDetailsAsset(null);
                        },
                      });
                    }}
                    className="px-3 py-1.5 rounded-xl glass-button-t4 text-xs font-bold text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    حذف
                  </button>
                )}
                <button
                  onClick={() => setViewDetailsAsset(null)}
                  className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 rounded-2xl bg-white/70 border border-white">
                <div>
                  <span className="text-[#8E8E93] block">الحالة:</span>
                  <span className="font-bold text-[#1A1A2E]">{viewDetailsAsset.asset_status}</span>
                </div>
                <div>
                  <span className="text-[#8E8E93] block">الموظف المعين له:</span>
                  <span className="font-bold text-[#1A1A2E]">{viewDetailsAsset.employee?.full_name || 'غير مخصص'}</span>
                </div>
                <div>
                  <span className="text-[#8E8E93] block">الوحدة التنظيمية:</span>
                  <span className="font-bold text-[#1A1A2E]">{viewDetailsAsset.unit?.name || 'العهدة العامة'}</span>
                </div>
                <div>
                  <span className="text-[#8E8E93] block">الرقم التسلسلي:</span>
                  <span className="font-mono font-bold text-[#1A1A2E]">{viewDetailsAsset.serial_number || 'غير متوفر'}</span>
                </div>
              </div>

              {/* Dynamic Values */}
              <div className="space-y-2">
                <h4 className="font-bold text-[#4A90D9]">المواصفات الفنية المسجلة:</h4>
                <div className="p-3 rounded-2xl bg-white/70 border border-white space-y-1.5">
                  {viewDetailsAsset.dynamic_values && Object.keys(viewDetailsAsset.dynamic_values).length > 0 ? (
                    Object.entries(viewDetailsAsset.dynamic_values).map(([k, v]) => {
                      const def = allFieldDefinitions.find((f) => f.field_key === k);
                      return (
                        <div key={k} className="flex justify-between py-1 border-b border-gray-100 last:border-0">
                          <span className="text-[#8E8E93]">{def?.label_ar || k}:</span>
                          <span className="font-bold text-[#1A1A2E]">{typeof v === 'boolean' ? (v ? 'نعم' : 'لا') : String(v)}</span>
                        </div>
                      );
                    })
                  ) : (
                    <span className="text-gray-400">لا توجد مواصفات إضافية</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FLOATING ACTION BUTTON (FAB) - للأصول (مرفوع لمنع التداخل) */}
      {canCreateAssets && (
        <div className="fixed bottom-24 sm:bottom-28 left-6 sm:left-10 z-40">
          <button
            type="button"
            onClick={() => openAddModal(selectedTypeId !== 'all' ? selectedTypeId : undefined)}
            className="flex items-center gap-2 px-4 py-3.5 rounded-full bg-gradient-to-r from-[#4A90D9] to-blue-600 text-white font-bold text-xs sm:text-sm shadow-xl shadow-[#4A90D9]/35 hover:shadow-[#4A90D9]/50 hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer border border-white/40 backdrop-blur-md group"
            title="إضافة أصل جديد"
          >
            <div className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center group-hover:rotate-90 transition-transform duration-200">
              <Plus className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold">إضافة أصل جديد</span>
          </button>
        </div>
      )}
    </div>
  );
};
