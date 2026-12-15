import React, { useState, useRef } from 'react';
import {
  Sliders,
  Plus,
  Trash2,
  Eye,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Server,
  Laptop,
  Printer,
  Network,
  ChevronRight,
  ChevronLeft,
  ArrowUpRight,
  Sparkles,
  Edit2,
  Lock,
} from 'lucide-react';
import { db } from '../data/localDb';
import { AssetFieldDataType, AssetType, AssetFieldDefinition, AssetFieldOption } from '../types';
import { useConfirm } from '../context/ConfirmContext';

export const FormBuilderView: React.FC = () => {
  const { confirmDialog } = useConfirm();
  const assetTypes = db.getAssetTypes(false);
  const [selectedTypeId, setSelectedTypeId] = useState<string>(assetTypes[0]?.id || '');
  const [showNewTypeModal, setShowNewTypeModal] = useState(false);
  const [showNewFieldModal, setShowNewFieldModal] = useState(false);

  // New Type state
  const [newTypeCode, setNewTypeCode] = useState('');
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypeIcon, setNewTypeIcon] = useState('Server');
  const [newTypeIsActive, setNewTypeIsActive] = useState(true);

  // New Field state
  const [fieldKey, setFieldKey] = useState('');
  const [fieldLabel, setFieldLabel] = useState('');
  const [fieldType, setFieldType] = useState<AssetFieldDataType>('text');
  const [fieldRequired, setFieldRequired] = useState(false);
  const [fieldFilterable, setFieldFilterable] = useState(true);
  const [fieldOptionsText, setFieldOptionsText] = useState('');
  const [fieldConditionField, setFieldConditionField] = useState('');
  const [fieldConditionValue, setFieldConditionValue] = useState('');
  const [fieldRowNumber, setFieldRowNumber] = useState<number>(1);

  const currentUser = db.getCurrentUser();
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const getAssetIcon = (iconKey?: string) => {
    switch (iconKey?.toLowerCase()) {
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

  const scrollToCard = (index: number) => {
    if (!scrollContainerRef.current) return;
    const container = scrollContainerRef.current;
    const cards = container.querySelectorAll<HTMLElement>('.form-type-card');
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
    const card = container.querySelector('.form-type-card') as HTMLElement;
    const scrollAmount = card ? card.offsetWidth + 14 : 160;
    const delta = direction === 'next' ? -scrollAmount : scrollAmount;
    container.scrollBy({ left: delta, behavior: 'smooth' });
  };

  if (currentUser?.role !== 'system_admin') {
    return (
      <div className="glass-card-t1 rounded-3xl p-8 text-center max-w-md mx-auto space-y-3 my-8 border border-rose-200">
        <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7" />
        </div>
        <h3 className="text-lg font-bold text-[#1A1A2E]">صلاحية الوصول مقيدة</h3>
        <p className="text-xs text-[#4A4A5A] leading-relaxed">
          باني النماذج الديناميكية وقوالب الأصول متاح حصراً لمدير النظام (System Admin) من خلال قسم الإعدادات.
        </p>
      </div>
    );
  }

  const fields = db.getFieldDefinitions(selectedTypeId);
  const selectedType = assetTypes.find((t) => t.id === selectedTypeId);

  const [editingType, setEditingType] = useState<AssetType | null>(null);
  const [editingField, setEditingField] = useState<AssetFieldDefinition | null>(null);

  const openAddType = () => {
    setEditingType(null);
    setNewTypeCode('');
    setNewTypeName('');
    setNewTypeIcon('Server');
    setNewTypeIsActive(true);
    setShowNewTypeModal(true);
  };

  const openEditType = (t: AssetType) => {
    setEditingType(t);
    setNewTypeCode(t.code);
    setNewTypeName(t.name_ar);
    setNewTypeIcon(t.icon_key);
    setNewTypeIsActive(t.is_active ?? true);
    setShowNewTypeModal(true);
  };

  const handleToggleActiveType = (type: AssetType, e: React.MouseEvent) => {
    e.stopPropagation();
    const nextActive = !(type.is_active ?? true);
    confirmDialog({
      title: nextActive ? 'تأكيد تفعيل القالب' : 'تأكيد تعطيل القالب',
      message: `هل أنت متأكد من ${nextActive ? 'تفعيل' : 'تعطيل'} نوع الأصل "${type.name_ar}"؟`,
      confirmText: nextActive ? 'نعم، تفعيل' : 'نعم، تعطيل',
      variant: nextActive ? 'info' : 'warning',
      onConfirm: () => {
        try {
          db.saveAssetType({
            id: type.id,
            is_active: nextActive,
          });
        } catch (err: any) {
          alert(err.message || 'خطأ أثناء تغيير حالة القالب');
        }
      },
    });
  };

  const handleDeleteType = () => {
    if (!editingType) return;
    if (currentUser?.role !== 'system_admin') {
      return;
    }
    confirmDialog({
      title: 'تأكيد حذف نوع الأصل',
      message: `هل أنت متأكد من حذف نوع الأصل "${editingType.name_ar}"؟`,
      onConfirm: () => {
        try {
          db.deleteAssetType(editingType.id);
          setShowNewTypeModal(false);
          setEditingType(null);
          const remaining = db.getAssetTypes(false);
          if (remaining.length > 0) {
            setSelectedTypeId(remaining[0].id);
          }
        } catch (err: any) {
          console.error('Error deleting asset type:', err);
        }
      },
    });
  };

  const openAddField = () => {
    setEditingField(null);
    setFieldKey('');
    setFieldLabel('');
    setFieldType('text');
    setFieldRequired(false);
    setFieldFilterable(true);
    setFieldOptionsText('');
    setFieldConditionField('');
    setFieldConditionValue('');
    const maxRow = fields.length > 0 ? Math.max(...fields.map((f) => f.row_number || 1)) : 1;
    setFieldRowNumber(maxRow || 1);
    setShowNewFieldModal(true);
  };

  const openEditField = (f: AssetFieldDefinition & { options?: AssetFieldOption[] }) => {
    setEditingField(f);
    setFieldKey(f.field_key);
    setFieldLabel(f.label_ar);
    setFieldType(f.data_type);
    setFieldRequired(f.is_required);
    setFieldFilterable(f.is_filterable);
    setFieldOptionsText(f.options ? f.options.map(o => o.option_label_ar).join('\n') : '');
    setFieldRowNumber(f.row_number || 1);
    try {
      const cond = f.condition_json ? JSON.parse(f.condition_json) : null;
      if (cond) {
        setFieldConditionField(cond.field_key || '');
        setFieldConditionValue(cond.equals || '');
      } else {
        setFieldConditionField('');
        setFieldConditionValue('');
      }
    } catch {
      setFieldConditionField('');
      setFieldConditionValue('');
    }
    setShowNewFieldModal(true);
  };

  const handleDeleteField = () => {
    if (!editingField) return;
    if (currentUser?.role !== 'system_admin') {
      return;
    }
    confirmDialog({
      title: 'تأكيد حذف الحقل',
      message: `هل أنت متأكد من حذف الحقل "${editingField.label_ar}" نهائياً من هذا النموذج؟`,
      onConfirm: () => {
        try {
          db.deleteFieldDefinition(editingField.id);
          setShowNewFieldModal(false);
          setEditingField(null);
        } catch (err: any) {
          console.error('Error deleting field definition:', err);
        }
      },
    });
  };

  const handleCreateType = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTypeName.trim() || !newTypeCode.trim()) return;

    const saveType = () => {
      try {
        const created = db.saveAssetType({
          id: editingType?.id,
          code: newTypeCode.trim(),
          name_ar: newTypeName.trim(),
          icon_key: newTypeIcon,
          is_active: newTypeIsActive,
        });
        setSelectedTypeId(created.id);
        setShowNewTypeModal(false);
        setEditingType(null);
        setNewTypeCode('');
        setNewTypeName('');
      } catch (err: any) {
        alert(err.message || 'خطأ أثناء حفظ نوع الأصل');
      }
    };

    if (editingType) {
      confirmDialog({
        title: 'تأكيد تعديل نوع الأصل',
        message: `هل أنت متأكد من حفظ التعديلات على نوع الأصل "${newTypeName.trim()}"؟`,
        confirmText: 'نعم، حفظ التعديلات',
        variant: 'warning',
        onConfirm: saveType,
      });
      return;
    }

    saveType();
  };

  const handleCreateField = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fieldLabel.trim() || !selectedTypeId) return;

    const generatedKey = fieldKey.trim() || fieldLabel.toLowerCase().replace(/[\s\W]+/g, '_');
    const optionsList =
      fieldType === 'single_select' || fieldType === 'multi_select'
        ? fieldOptionsText.split('\n').map((s) => s.trim()).filter(Boolean)
        : undefined;

    let conditionJson: string | null = null;
    if (fieldConditionField.trim() && fieldConditionValue.trim()) {
      conditionJson = JSON.stringify({ field_key: fieldConditionField.trim(), equals: fieldConditionValue.trim() });
    }

    const saveField = () => {
      try {
        db.saveFieldDefinition(
          {
            id: editingField?.id,
            asset_type_id: selectedTypeId,
            field_key: generatedKey,
            label_ar: fieldLabel.trim(),
            data_type: fieldType,
            is_required: fieldRequired,
            is_filterable: fieldFilterable,
            condition_json: conditionJson,
            row_number: fieldRowNumber,
          },
          optionsList
        );
        setShowNewFieldModal(false);
        setEditingField(null);
        setFieldKey('');
        setFieldLabel('');
        setFieldOptionsText('');
        setFieldConditionField('');
        setFieldConditionValue('');
        setFieldRowNumber(1);
      } catch (err: any) {
        alert(err.message || 'خطأ أثناء حفظ تعريف الحقل');
      }
    };

    if (editingField) {
      confirmDialog({
        title: 'تأكيد تعديل الحقل الديناميكي',
        message: `هل أنت متأكد من حفظ التعديلات على الحقل "${fieldLabel.trim()}"؟`,
        confirmText: 'نعم، حفظ التعديلات',
        variant: 'warning',
        onConfirm: saveField,
      });
      return;
    }

    saveField();
  };

  if (currentUser?.role !== 'system_admin') {
    return (
      <div className="glass-card-t1 rounded-3xl p-12 text-center space-y-3">
        <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
        <h3 className="text-lg font-bold text-[#1A1A2E]">صلاحية مقتصرة على مدير النظام</h3>
        <p className="text-xs text-[#4A4A5A]">
          أنت مسجل حالياً بصلاحية {currentUser?.role}. يمكنك التبديل إلى دور (مدير النظام) من القائمة العلوية لإدارة وتصميم النماذج.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-[#1A1A2E] tracking-tight">
            باني النماذج وقوالب الأصول الديناميكية (Form Builder)
          </h2>
          <p className="text-xs sm:text-sm text-[#4A4A5A]">
            إضافة أنواع عتاد جديدة وتوسيع الحقول الديناميكية والخيارات والشروط دون الحاجة لتعديل الكود أو إعادة بناء التطبيق
          </p>
        </div>

        <button
          onClick={openAddType}
          className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-[#4A90D9] hover:bg-[#3b7dc1] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#4A90D9]/20 transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة نوع أصل جديد</span>
        </button>
      </div>

      {/* Main Grid: Types on Left, Fields & Preview on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Column: Asset Types Carousel Cards */}
        <div className="glass-card-t1 rounded-3xl p-5 border border-white/80 space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold text-[#8E8E93] block">الأنواع الحالية المعتمدة</span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => scroll('prev')}
                title="السابق"
                className="w-7 h-7 rounded-lg bg-white/90 hover:bg-white border border-gray-200/80 shadow-xs text-[#1A1A2E] flex items-center justify-center transition-all cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => scroll('next')}
                title="التالي"
                className="w-7 h-7 rounded-lg bg-white/90 hover:bg-white border border-gray-200/80 shadow-xs text-[#1A1A2E] flex items-center justify-center transition-all cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div
            ref={scrollContainerRef}
            className="flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-x-visible scroll-smooth snap-x snap-mandatory pb-2 pt-1 px-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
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

              return assetTypes.map((type, idx) => {
                const isSelected = type.id === selectedTypeId;
                const Icon = getAssetIcon(type.icon_key);
                const palette = TYPE_PALETTES[idx % TYPE_PALETTES.length];
                const snapClass = idx === 0 ? 'snap-start' : idx === assetTypes.length - 1 ? 'snap-end' : 'snap-center';

                return (
                  <div
                    key={type.id}
                    onClick={() => {
                      setSelectedTypeId(type.id);
                      scrollToCard(idx);
                    }}
                    className={`form-type-card group relative text-right flex flex-col justify-between p-2.5 rounded-xl border transition-all duration-300 ${snapClass} cursor-pointer shrink-0 
                      w-[80px] sm:w-[90px] lg:w-full aspect-square overflow-hidden
                      ${isSelected ? palette.activeGradient : palette.inactiveCard}`}
                  >
                    {/* Radial glow */}
                    <div
                      className={`absolute -top-6 -left-6 w-14 h-14 rounded-full blur-lg pointer-events-none transition-opacity duration-300 ${
                        isSelected ? 'bg-white/20 opacity-80' : `bg-gradient-to-br ${palette.accentGlow} opacity-0 group-hover:opacity-100`
                      }`}
                    />

                    {/* Corner watermark icon */}
                    <Icon
                      className={`absolute -bottom-2 -left-2 w-12 h-12 transform -rotate-12 pointer-events-none transition-transform duration-500 group-hover:scale-110 ${
                        isSelected ? 'text-white/10' : 'text-black/[0.03]'
                      }`}
                    />

                    {/* Top Row */}
                    <div className="relative z-10 flex items-start justify-between gap-1">
                      <div
                        className={`w-6 h-6 rounded-lg flex items-center justify-center transition-transform duration-300 group-hover:scale-105 shrink-0 ${
                          isSelected ? palette.iconBoxActive : palette.iconBoxInactive
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                      </div>

                      <div className="flex items-center gap-1">
                        <span
                          className={`text-[8.5px] font-mono font-bold px-1.5 py-0.2 rounded-md ${
                            isSelected ? palette.badgeActive : palette.badgeInactive
                          }`}
                        >
                          {type.code}
                        </span>
                        <button
                          onClick={(e) => handleToggleActiveType(type, e)}
                          title={type.is_active !== false ? 'تعطيل القالب (إخفاء من الخيارات)' : 'تفعيل القالب'}
                          className={`px-1.5 py-0.5 rounded text-[8px] font-bold transition-all ${
                            type.is_active !== false
                              ? (isSelected ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200')
                              : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                          }`}
                        >
                          {type.is_active !== false ? 'نشط' : 'معطل'}
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditType(type);
                          }}
                          title="تعديل التصنيف"
                          className={`p-1 rounded transition-colors ${
                            isSelected ? 'hover:bg-white/20 text-white' : 'hover:bg-black/10 text-gray-700'
                          }`}
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>

                    {/* Middle Row */}
                    <div className="relative z-10 space-y-0 my-auto">
                      <h3
                        className={`text-xs font-black tracking-tight leading-tight line-clamp-1 ${
                          isSelected ? 'text-white' : 'text-[#1A1A2E]'
                        }`}
                      >
                        {type.name_ar}
                      </h3>
                      <p
                        className={`text-[9px] leading-tight line-clamp-1 ${
                          isSelected ? palette.descActive : palette.descInactive
                        }`}
                      >
                        نموذج مخصص
                      </p>
                    </div>

                    {/* Bottom Row */}
                    <div className="relative z-10 pt-1 border-t border-current/10 flex items-center justify-between">
                      <span
                        className={`text-[9px] font-bold flex items-center gap-0.5 ${
                          isSelected ? 'text-white' : 'text-[#1A1A2E] group-hover:text-blue-600'
                        }`}
                      >
                        {isSelected ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-white" />
                            <span>نشط</span>
                          </>
                        ) : (
                          <>
                            <span>اختر</span>
                            <ArrowUpRight className="w-2.5 h-2.5 transform transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          </>
                        )}
                      </span>

                      {isSelected && (
                        <span className="w-1.5 h-1.5 rounded-full bg-white shadow-sm shadow-white animate-pulse" />
                      )}
                    </div>
                  </div>
                );
              });
            })()}
          </div>
        </div>

        {/* Right 3 Cols: Fields Management & Live Form Preview */}
        <div className="lg:col-span-3 space-y-6">
          {/* Header of selected type */}
          <div className="glass-card-t1 rounded-3xl p-6 border border-white/80 flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-bold text-[#1A1A2E]">{selectedType?.name_ar}</h3>
                <span className="font-mono text-xs px-2.5 py-0.5 rounded-lg bg-blue-50 text-[#4A90D9] border border-blue-200">
                  {selectedType?.code}
                </span>
              </div>
              <p className="text-xs text-[#8E8E93] mt-1">
                يتضمن هذا الأصل {fields.length} حقول مواصفات فنية ديناميكية
              </p>
            </div>

            <button
              onClick={openAddField}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-md shadow-purple-600/20"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة حقل مواصفة</span>
            </button>
          </div>

          {/* Fields list */}
          <div className="glass-card-t1 rounded-3xl p-6 border border-white/80 space-y-4">
            <h4 className="text-sm font-bold text-[#1A1A2E]">الحقول المعرفة في هذا النموذج:</h4>
            <div className="space-y-2.5">
              {fields.map((f, i) => (
                <div
                  key={f.id}
                  className="p-4 rounded-2xl bg-white/70 border border-white/90 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#8E8E93]">#{i + 1}</span>
                      <span className="font-bold text-xs sm:text-sm text-[#1A1A2E]">{f.label_ar}</span>
                      <span className="font-mono text-[11px] text-[#4A90D9] bg-blue-50 px-2 py-0.5 rounded-md">
                        {f.field_key}
                      </span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-gray-100 text-gray-700">
                        {f.data_type}
                      </span>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-200">
                        الصف #{f.row_number || 1}
                      </span>
                      {f.is_required && (
                        <span className="text-[10px] font-bold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded">
                          إلزامي
                        </span>
                      )}
                    </div>
                    {f.options && f.options.length > 0 && (
                      <div className="flex flex-wrap gap-1 text-[11px] pt-1 text-[#4A4A5A]">
                        <span className="text-[#8E8E93]">الخيارات:</span>
                        {f.options.map((opt) => (
                          <span key={opt.id} className="bg-white px-2 py-0.5 rounded-md border text-[10px]">
                            {opt.option_label_ar}
                          </span>
                        ))}
                      </div>
                    )}
                    {f.condition_json && (
                      <p className="text-[10px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded inline-block">
                        حقل شرطي: مرتبط بالقيمة {f.condition_json}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEditField(f)}
                      className="p-1.5 rounded-lg hover:bg-gray-100 text-[#4A4A5A] hover:text-[#4A90D9]"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <span className="text-[11px] text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-xl border border-emerald-200 font-bold shrink-0">
                      الإصدار v{f.schema_version}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* CREATE / EDIT ASSET TYPE MODAL */}
      {showNewTypeModal && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateType}
            className="glass-card-t1 rounded-3xl max-w-md w-full p-6 space-y-4 border border-white shadow-2xl"
          >
            <h3 className="text-base font-bold text-[#1A1A2E] border-b pb-2">
              {editingType ? 'تعديل تصنيف الأصل التقني' : 'إضافة تصنيف أصل تقني جديد'}
            </h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">اسم النوع بالعربية *</label>
                <input
                  type="text"
                  required
                  value={newTypeName}
                  onChange={(e) => setNewTypeName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">الرمز الإنجليزي (Code) *</label>
                <input
                  type="text"
                  required
                  value={newTypeCode}
                  onChange={(e) => setNewTypeCode(e.target.value.toUpperCase())}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-mono font-bold"
                />
              </div>
              <div>
                <label className="flex items-center gap-2 text-xs font-bold text-[#1A1A2E] cursor-pointer p-2.5 bg-gray-50 rounded-xl border border-gray-200">
                  <input
                    type="checkbox"
                    checked={newTypeIsActive}
                    onChange={(e) => setNewTypeIsActive(e.target.checked)}
                    className="w-4 h-4 text-[#4A90D9]"
                  />
                  <span>تفعيل القالب (إظهاره في خيارات الأصول مستقبلاً)</span>
                </label>
              </div>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
              <button type="submit" className="flex-1 py-2 rounded-xl bg-[#4A90D9] text-white text-xs font-bold hover:bg-[#3b7dc1]">
                {editingType ? 'حفظ التعديلات' : 'حفظ وإضافة النوع'}
              </button>
              {editingType && currentUser?.role === 'system_admin' && (
                <button
                  type="button"
                  onClick={handleDeleteType}
                  className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف النوع</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowNewTypeModal(false)}
                className="px-4 py-2 rounded-xl glass-button-t4 text-xs font-semibold"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CREATE / EDIT FIELD MODAL */}
      {showNewFieldModal && (
        <div className="fixed inset-0 z-50 bg-black/30 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateField}
            className="glass-card-t1 rounded-3xl max-w-lg w-full p-6 space-y-4 border border-white shadow-2xl max-h-[85vh] overflow-y-auto"
          >
            <h3 className="text-base font-bold text-[#1A1A2E] border-b pb-2">
              {editingField ? `تعديل الحقل: ${editingField.label_ar}` : `إضافة حقل جديد لـ: ${selectedType?.name_ar}`}
            </h3>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-bold text-[#1A1A2E] block mb-1">تسمية الحقل بالعربية *</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: سرعة المنفذ (Gbps)"
                  value={fieldLabel}
                  onChange={(e) => setFieldLabel(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">مفتاح الحقل (Key)</label>
                  <input
                    type="text"
                    placeholder="port_speed"
                    value={fieldKey}
                    onChange={(e) => setFieldKey(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">نوع البيانات (Data Type)</label>
                  <select
                    value={fieldType}
                    onChange={(e) => setFieldType(e.target.value as AssetFieldDataType)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                  >
                    <option value="text">نص (Text)</option>
                    <option value="long_text">نص طويل (Long Text)</option>
                    <option value="integer">رقم صحيح (Integer)</option>
                    <option value="decimal">رقم عشري (Decimal)</option>
                    <option value="boolean">منطقي نعم/لا (Boolean)</option>
                    <option value="date">تاريخ (Date)</option>
                    <option value="single_select">قائمة منسدلة (Single Select)</option>
                    <option value="multi_select">متعدد الخيارات (Multi Select)</option>
                    <option value="ip">عنوان IP (Masked)</option>
                    <option value="mac">عنوان MAC</option>
                  </select>
                </div>
              </div>

              {/* Row Number in Form */}
              <div className="p-3 rounded-2xl bg-purple-50/60 border border-purple-200/70 space-y-1">
                <label className="text-xs font-bold text-purple-950 block">
                  رقم الصف في نموذج الإدخال (الصف 1، 2، 3...) *
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    required
                    value={fieldRowNumber}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setFieldRowNumber(Math.max(1, parseInt(e.target.value) || 1))}
                    className="w-24 px-3 py-1.5 rounded-xl bg-white border border-purple-200 text-xs font-mono font-bold text-center"
                  />
                  <span className="text-[11px] text-purple-800">
                    الحقول التي تحمل نفس رقم الصف تظهر جنباً إلى جنب في نفس السطر أثناء إدخال الأصل.
                  </span>
                </div>
              </div>

              {(fieldType === 'single_select' || fieldType === 'multi_select') && (
                <div>
                  <label className="text-xs font-bold text-[#1A1A2E] block mb-1">
                    الخيارات المتاحة (اكتب كل خيار في سطر مستقل) *
                  </label>
                  <textarea
                    rows={3}
                    value={fieldOptionsText}
                    onChange={(e) => setFieldOptionsText(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-white border border-gray-200 text-xs font-mono"
                  />
                </div>
              )}

              <div className="flex items-center gap-6 p-2.5 rounded-xl bg-white border border-gray-200">
                <label className="flex items-center gap-2 text-xs font-bold text-[#1A1A2E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fieldRequired}
                    onChange={(e) => setFieldRequired(e.target.checked)}
                    className="w-4 h-4 text-[#4A90D9]"
                  />
                  <span>حقل إلزامي</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-bold text-[#1A1A2E] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fieldFilterable}
                    onChange={(e) => setFieldFilterable(e.target.checked)}
                    className="w-4 h-4 text-[#4A90D9]"
                  />
                  <span>قابل للتصفية والفلترة</span>
                </label>
              </div>

              {/* Conditional Logic Setting */}
              <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200/80 space-y-2">
                <span className="text-xs font-bold text-amber-900 block">إظهار شرطي (اختياري):</span>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={fieldConditionField}
                    onChange={(e) => setFieldConditionField(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-200 text-xs"
                  />
                  <input
                    type="text"
                    value={fieldConditionValue}
                    onChange={(e) => setFieldConditionValue(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-200 text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-gray-100">
              <button type="submit" className="flex-1 py-2.5 rounded-xl bg-purple-600 text-white text-xs font-bold hover:bg-purple-700">
                {editingField ? 'حفظ تعديلات الحقل' : 'إضافة الحقل للنموذج'}
              </button>
              {editingField && currentUser?.role === 'system_admin' && (
                <button
                  type="button"
                  onClick={handleDeleteField}
                  className="px-3 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold flex items-center gap-1.5 transition-all"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>حذف الحقل</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowNewFieldModal(false)}
                className="px-4 py-2.5 rounded-xl glass-button-t4 text-xs font-semibold"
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
