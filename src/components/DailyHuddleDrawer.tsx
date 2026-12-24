import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  Edit3,
  History,
  Loader2,
  Package,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { DailyHuddleEntry, DailyHuddleShift, ErpState, Language } from '../types/erp';
import { DailyHuddlePayload } from '../utils/erpEngine';
import { fmtMoney, t } from '../utils/formatters';

interface DailyHuddleDrawerProps {
  open: boolean;
  onClose: () => void;
  state: ErpState;
  lang: Language;
  onSaveHuddle: (payload: DailyHuddlePayload) => Promise<void>;
  onDeleteHuddle: (huddleId: string) => Promise<void>;
}

type HuddleDrawerTab = 'compose' | 'history';
type HistoryFilterMode = 'all' | 'alerts_only';
type HistorySortOrder = 'desc' | 'asc';

const GUEST_PRESETS = [80, 150, 250, 400];

const SHIFT_SORT_WEIGHT: Record<DailyHuddleShift, number> = {
  morning: 1,
  evening: 2,
  full_day: 3,
};

export const DailyHuddleDrawer: React.FC<DailyHuddleDrawerProps> = ({
  open,
  onClose,
  state,
  lang,
  onSaveHuddle,
  onDeleteHuddle,
}) => {
  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const activeBranch = useMemo(
    () => state.branches.find((b) => b.id === state.activeBranchId) ?? state.branches[0],
    [state.branches, state.activeBranchId]
  );

  const sortedIngredients = useMemo(
    () =>
      [...state.ingredients].sort((a, b) => {
        const aLow = a.currentQty <= a.reorderLevel ? 0 : 1;
        const bLow = b.currentQty <= b.reorderLevel ? 0 : 1;
        if (aLow !== bLow) return aLow - bLow;
        return (lang === 'ar' ? a.nameAr : a.nameEn).localeCompare(lang === 'ar' ? b.nameAr : b.nameEn);
      }),
    [state.ingredients, lang]
  );

  const [activeTab, setActiveTab] = useState<HuddleDrawerTab>('compose');
  const [historyQuery, setHistoryQuery] = useState('');
  const [historyFilter, setHistoryFilter] = useState<HistoryFilterMode>('all');
  const [historySortOrder, setHistorySortOrder] = useState<HistorySortOrder>('desc');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [date, setDate] = useState(todayIso);
  const [shift, setShift] = useState<DailyHuddleShift>('morning');
  const [expectedGuests, setExpectedGuests] = useState<string>('150');
  const [focusIngredientId, setFocusIngredientId] = useState<string>(() => state.ingredients[0]?.id ?? '__custom__');
  const [focusIngredientCustom, setFocusIngredientCustom] = useState('');
  const [personnelAlert, setPersonnelAlert] = useState('');
  const [shiftNotes, setShiftNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [exportSuccessMsg, setExportSuccessMsg] = useState<string | null>(null);

  const huddles = state.dailyHuddles ?? [];

  const historyStats = useMemo(() => {
    const total = huddles.length;
    const withPersonnelAlerts = huddles.filter((h) => h.personnelAlert.trim().length > 0).length;
    const avgGuests =
      total > 0
        ? Math.round(huddles.reduce((sum, h) => sum + (Number(h.expectedGuests) || 0), 0) / total)
        : 0;
    return { total, withPersonnelAlerts, avgGuests };
  }, [huddles]);

  const orderedHistoryHuddles = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    const filtered = huddles.filter((item) => {
      if (historyFilter === 'alerts_only' && item.personnelAlert.trim().length === 0) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        item.date,
        item.focusIngredientNameAr,
        item.focusIngredientNameEn,
        item.personnelAlert,
        item.shiftNotes ?? '',
        item.createdBy,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    return [...filtered].sort((a, b) => {
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) {
        return historySortOrder === 'desc' ? -dateCmp : dateCmp;
      }
      const shiftCmp = SHIFT_SORT_WEIGHT[a.shift] - SHIFT_SORT_WEIGHT[b.shift];
      if (shiftCmp !== 0) {
        return historySortOrder === 'desc' ? -shiftCmp : shiftCmp;
      }
      const updatedCmp = (a.updatedAt ?? '').localeCompare(b.updatedAt ?? '');
      return historySortOrder === 'desc' ? -updatedCmp : updatedCmp;
    });
  }, [huddles, historyQuery, historyFilter, historySortOrder]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!exportSuccessMsg) return;
    const timer = window.setTimeout(() => setExportSuccessMsg(null), 3500);
    return () => window.clearTimeout(timer);
  }, [exportSuccessMsg]);

  const selectedIngredient = useMemo(
    () =>
      focusIngredientId && focusIngredientId !== '__custom__'
        ? state.ingredients.find((i) => i.id === focusIngredientId)
        : undefined,
    [state.ingredients, focusIngredientId]
  );

  const resetForm = () => {
    setEditingId(null);
    setDate(todayIso);
    setShift('morning');
    setExpectedGuests('150');
    setFocusIngredientId(sortedIngredients[0]?.id ?? '__custom__');
    setFocusIngredientCustom('');
    setPersonnelAlert('');
    setShiftNotes('');
  };

  const handleLoadEntryForEdit = (entry: DailyHuddleEntry) => {
    setEditingId(entry.id);
    setDate(entry.date);
    setShift(entry.shift);
    setExpectedGuests(String(entry.expectedGuests));
    if (entry.focusIngredientId && state.ingredients.some((i) => i.id === entry.focusIngredientId)) {
      setFocusIngredientId(entry.focusIngredientId);
      setFocusIngredientCustom('');
    } else {
      setFocusIngredientId('__custom__');
      setFocusIngredientCustom(lang === 'ar' ? entry.focusIngredientNameAr : entry.focusIngredientNameEn);
    }
    setPersonnelAlert(entry.personnelAlert);
    setShiftNotes(entry.shiftNotes ?? '');
    setFeedback(null);
    setActiveTab('compose');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const parsedGuests = Number(expectedGuests);
    if (!Number.isFinite(parsedGuests) || parsedGuests < 0 || parsedGuests > 50000) {
      setFeedback({
        type: 'err',
        text: t(lang, 'يرجى إدخال عدد صحيح للضيوف المتوقعين (0 - 50,000).', 'Please enter a valid Expected Guests count (0 - 50,000).'),
      });
      return;
    }

    if (focusIngredientId === '__custom__' && !focusIngredientCustom.trim()) {
      setFeedback({
        type: 'err',
        text: t(lang, 'يرجى تحديد الصنف محل التركيز للوردية.', 'Please choose or enter a Focus Ingredient.'),
      });
      return;
    }

    if (!personnelAlert.trim() && !shiftNotes.trim()) {
      setFeedback({
        type: 'err',
        text: t(
          lang,
          'يرجى إدخال تنبيه الطاقم أو ملاحظات بداية الوردية.',
          'Please enter a Personnel Alert or shift briefing note.'
        ),
      });
      return;
    }

    setSaving(true);
    try {
      await onSaveHuddle({
        id: editingId ?? undefined,
        date,
        shift,
        expectedGuests: Math.round(parsedGuests),
        focusIngredientId: focusIngredientId === '__custom__' ? undefined : focusIngredientId,
        focusIngredientCustom: focusIngredientId === '__custom__' ? focusIngredientCustom.trim() : undefined,
        personnelAlert: personnelAlert.trim(),
        shiftNotes: shiftNotes.trim() || undefined,
      });
      setFeedback({
        type: 'ok',
        text: editingId
          ? t(lang, 'تم تحديث ملاحظات الوردية وحفظها بنجاح.', 'Shift huddle updated and saved.')
          : t(lang, 'تم تسجيل اجتماع بداية الوردية وحفظه بنجاح.', 'Daily huddle saved to shift log.'),
      });
      resetForm();
    } catch (err: any) {
      setFeedback({
        type: 'err',
        text: err?.message || t(lang, 'تعذر حفظ ملاحظات الوردية.', 'Failed to save daily huddle.'),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (huddleId: string) => {
    setDeletingId(huddleId);
    try {
      await onDeleteHuddle(huddleId);
      if (editingId === huddleId) {
        resetForm();
      }
    } finally {
      setDeletingId(null);
    }
  };

  const formatShiftLabel = (s: DailyHuddleShift) => {
    if (s === 'morning') return t(lang, 'الوردية الصباحية', 'Morning Shift');
    if (s === 'evening') return t(lang, 'الوردية المسائية', 'Evening Shift');
    return t(lang, 'اليوم الكامل', 'Full Day');
  };

  const formatUpdatedTime = (iso?: string) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleTimeString(lang === 'ar' ? 'ar-EG' : 'en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const escapeCsvCell = (value: string | number | undefined | null): string => {
    if (value === null || value === undefined) return '""';
    const raw = String(value);
    const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const handleExportHistoryCsv = () => {
    if (orderedHistoryHuddles.length === 0) return;

    const headers = [
      'Date',
      'Shift',
      'Branch',
      'Expected Guests',
      'Focus Ingredient (AR)',
      'Focus Ingredient (EN)',
      'Personnel Alert',
      'Shift Notes',
      'Logged By',
      'Updated At',
    ];

    const shiftText = (s: DailyHuddleShift) =>
      s === 'morning' ? 'Morning Shift' : s === 'evening' ? 'Evening Shift' : 'Full Day';

    const rows = orderedHistoryHuddles.map((item) => {
      const branchObj = state.branches.find((b) => b.id === item.branchId);
      const branchLabel = branchObj ? `${branchObj.nameEn} (${branchObj.nameAr})` : item.branchId;
      return [
        escapeCsvCell(item.date),
        escapeCsvCell(shiftText(item.shift)),
        escapeCsvCell(branchLabel),
        escapeCsvCell(item.expectedGuests),
        escapeCsvCell(item.focusIngredientNameAr),
        escapeCsvCell(item.focusIngredientNameEn),
        escapeCsvCell(item.personnelAlert),
        escapeCsvCell(item.shiftNotes ?? ''),
        escapeCsvCell(item.createdBy),
        escapeCsvCell(item.updatedAt ?? ''),
      ].join(',');
    });

    const csvContent = `\uFEFF${[headers.map(escapeCsvCell).join(','), ...rows].join('\n')}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `estadat_daily_huddle_history_${todayIso}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setExportSuccessMsg(
      t(
        lang,
        `تم تصدير ${orderedHistoryHuddles.length} سجل إلى ملف CSV للأرشفة.`,
        `Exported ${orderedHistoryHuddles.length} huddle record${orderedHistoryHuddles.length === 1 ? '' : 's'} to CSV.`
      )
    );
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-huddle-title"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/60 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Bottom Sheet on Mobile / Slide-Over Panel on Desktop */}
      <aside className="relative z-10 w-full sm:max-w-xl h-[92dvh] sm:h-full rounded-t-3xl sm:rounded-none bg-white dark:bg-slate-900 border-t sm:border-t-0 sm:border-s border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col pb-safe overflow-hidden">
        <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 mb-1 sm:hidden shrink-0" />
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 bg-slate-50 dark:bg-slate-900">
          <div className="min-w-0">
            <h2
              id="daily-huddle-title"
              className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2"
            >
              <ClipboardList className="w-4.5 h-4.5 text-teal-700 dark:text-teal-400 shrink-0" />
              <span className="truncate">
                {t(lang, 'اجتماع بداية الوردية (Daily Huddle)', 'Daily Huddle — Shift Start Brief')}
              </span>
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span>{lang === 'ar' ? activeBranch?.nameAr : activeBranch?.nameEn}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num" dir="ltr">{todayIso}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">
                {huddles.length} {t(lang, 'سجل محفوظ', 'saved briefs')}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
            aria-label={t(lang, 'إغلاق', 'Close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Tab Switcher */}
        <div className="px-6 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div
            role="tablist"
            aria-label={t(lang, 'تبويبات اجتماع بداية الوردية', 'Daily Huddle Sections')}
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'compose'}
              onClick={() => setActiveTab('compose')}
              className={`inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                activeTab === 'compose'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5 shrink-0" />
              <span>
                {editingId
                  ? t(lang, 'تعديل الوردية', 'Edit Huddle')
                  : t(lang, 'تدوين بداية الوردية', 'New Huddle')}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'history'}
              onClick={() => setActiveTab('history')}
              className={`inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                activeTab === 'history'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5 shrink-0" />
              <span>{t(lang, 'السجل التاريخي', 'History')}</span>
              <span className="font-mono-num text-[11px] text-teal-700 dark:text-teal-300" dir="ltr">
                ({huddles.length})
              </span>
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'compose' ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  {editingId
                    ? t(lang, 'تعديل ملاحظات الوردية', 'Edit Shift Briefing')
                    : t(lang, 'إدخال سريع لبداية الوردية', 'Quick Shift-Start Briefing')}
                </h3>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    {t(lang, 'إلغاء التعديل', 'Cancel Edit')}
                  </button>
                )}
              </div>

              {feedback && (
                <div
                  className={`px-3.5 py-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                    feedback.type === 'ok'
                      ? 'bg-emerald-50 dark:bg-emerald-950 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100'
                      : 'bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {feedback.type === 'ok' ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-red-600 dark:text-red-300 shrink-0" />
                    )}
                    <span>{feedback.text}</span>
                  </div>
                  {feedback.type === 'ok' && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('history')}
                      className="text-xs font-bold text-teal-800 dark:text-teal-200 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t(lang, 'عرض السجل ←', 'View History →')}
                    </button>
                  )}
                </div>
              )}

              {/* Date & Shift Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    {t(lang, 'تاريخ الوردية', 'Shift Date')}
                  </label>
                  <div className="relative">
                    <Calendar className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 absolute top-2.5 start-3 pointer-events-none" />
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="w-full ps-9 pe-3 py-2 text-xs font-mono-num bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                      dir="ltr"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    {t(lang, 'الوردية', 'Shift')}
                  </label>
                  <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                    {(
                      [
                        { id: 'morning', ar: 'صباحي', en: 'AM' },
                        { id: 'evening', ar: 'مسائي', en: 'PM' },
                        { id: 'full_day', ar: 'كامل', en: 'All Day' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setShift(opt.id)}
                        className={`flex-1 py-1.5 px-2 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          shift === opt.id
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {lang === 'ar' ? opt.ar : opt.en}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Expected Guests */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="huddle-expected-guests"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                  >
                    <Users className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                    <span>{t(lang, 'عدد الضيوف المتوقعين (Expected Guests)', 'Expected Guests')}</span>
                  </label>
                  <div className="flex items-center gap-1">
                    {GUEST_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setExpectedGuests(String(preset))}
                        className={`px-2 py-0.5 rounded border text-[11px] font-mono-num font-medium transition-colors cursor-pointer ${
                          Number(expectedGuests) === preset
                            ? 'bg-teal-700 border-teal-700 text-white'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                        }`}
                        dir="ltr"
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  id="huddle-expected-guests"
                  type="number"
                  min={0}
                  max={50000}
                  step={1}
                  value={expectedGuests}
                  onChange={(e) => setExpectedGuests(e.target.value)}
                  placeholder="150"
                  className="w-full px-3 py-2 text-sm font-mono-num font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  dir="ltr"
                  required
                />
              </div>

              {/* Focus Ingredient */}
              <div className="space-y-2">
                <label
                  htmlFor="huddle-focus-ingredient"
                  className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                >
                  <Package className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                  <span>{t(lang, 'الصنف محل التركيز (Focus Ingredient)', 'Focus Ingredient')}</span>
                </label>
                <select
                  id="huddle-focus-ingredient"
                  value={focusIngredientId}
                  onChange={(e) => setFocusIngredientId(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                >
                  {sortedIngredients.map((ing) => {
                    const isLow = ing.currentQty <= ing.reorderLevel;
                    const labelName = lang === 'ar' ? ing.nameAr : ing.nameEn;
                    return (
                      <option key={ing.id} value={ing.id}>
                        {labelName} — {ing.currentQty} {ing.unit}
                        {isLow ? (lang === 'ar' ? ' (مخزون منخفض)' : ' (Low Stock)') : ''}
                      </option>
                    );
                  })}
                  <option value="__custom__">
                    {t(lang, '+ إدخال صنف أو خامة أخرى يدوياً...', '+ Enter custom focus ingredient...')}
                  </option>
                </select>

                {focusIngredientId === '__custom__' && (
                  <input
                    type="text"
                    maxLength={160}
                    value={focusIngredientCustom}
                    onChange={(e) => setFocusIngredientCustom(e.target.value)}
                    placeholder={t(
                      lang,
                      'اكتب اسم الخامة أو الصنف محل التركيز اليوم...',
                      'Enter custom focus ingredient or prep item...'
                    )}
                    className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                  />
                )}

                {selectedIngredient && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-200">
                    <span className="font-mono-num" dir="ltr">
                      {selectedIngredient.sku} · {t(lang, 'الرصيد:', 'On Hand:')} {selectedIngredient.currentQty} {selectedIngredient.unit}
                    </span>
                    <span className="font-mono-num" dir="ltr">
                      {t(lang, 'حد الطلب:', 'Reorder:')} {selectedIngredient.reorderLevel} · WAC {fmtMoney(selectedIngredient.weightedAvgCost)} EGP
                    </span>
                  </div>
                )}
              </div>

              {/* Personnel Alert */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="huddle-personnel-alert"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5"
                  >
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>{t(lang, 'تنبيه الطاقم والموظفين (Personnel Alert)', 'Personnel Alert')}</span>
                  </label>
                  <span className="text-[11px] font-mono-num text-slate-600 dark:text-slate-300" dir="ltr">
                    {personnelAlert.length}/600
                  </span>
                </div>
                <textarea
                  id="huddle-personnel-alert"
                  rows={3}
                  maxLength={600}
                  value={personnelAlert}
                  onChange={(e) => setPersonnelAlert(e.target.value)}
                  placeholder={t(
                    lang,
                    'مثال: إجازة شيف المشويات — تغطية إضافية في خط الفرن وتوزيع مضيفين على صالة العائلات...',
                    'e.g. Grill line short 1 cook; cross-train pastry prep and assign 2 servers to Family Hall...'
                  )}
                  className="w-full px-3 py-2 text-xs leading-relaxed bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600 resize-y"
                />
              </div>

              {/* Optional General Shift Notes */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="huddle-shift-notes"
                    className="text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {t(lang, 'ملاحظات تشغيلية إضافية (اختياري)', 'Additional Shift Notes (Optional)')}
                  </label>
                  <span className="text-[11px] font-mono-num text-slate-600 dark:text-slate-300" dir="ltr">
                    {shiftNotes.length}/600
                  </span>
                </div>
                <textarea
                  id="huddle-shift-notes"
                  rows={2}
                  maxLength={600}
                  value={shiftNotes}
                  onChange={(e) => setShiftNotes(e.target.value)}
                  placeholder={t(
                    lang,
                    'حجوزات مجموعات، صيانة معدات، أو عروض يومية...',
                    'VIP group bookings, equipment checks, or shift upsell focus...'
                  )}
                  className="w-full px-3 py-2 text-xs leading-relaxed bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600 resize-y"
                />
              </div>

              {/* Action Footer inside Form */}
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t(lang, 'إغلاق', 'Close')}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>
                    {editingId
                      ? t(lang, 'حفظ التعديلات', 'Update Huddle')
                      : t(lang, 'حفظ بداية الوردية', 'Save Daily Huddle')}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              {/* Summary Strip */}
              <div className="grid grid-cols-3 divide-x rtl:divide-x-reverse divide-slate-200 dark:divide-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 overflow-hidden">
                <div className="px-3.5 py-2.5">
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    {t(lang, 'إجمالي السجلات', 'Total Briefs')}
                  </div>
                  <div className="mt-0.5 text-sm font-bold font-mono-num text-slate-900 dark:text-slate-100" dir="ltr">
                    {historyStats.total}
                  </div>
                </div>
                <div className="px-3.5 py-2.5">
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    {t(lang, 'تنبيهات الطاقم', 'Personnel Alerts')}
                  </div>
                  <div className="mt-0.5 text-sm font-bold font-mono-num text-amber-800 dark:text-amber-300" dir="ltr">
                    {historyStats.withPersonnelAlerts}
                  </div>
                </div>
                <div className="px-3.5 py-2.5">
                  <div className="text-[11px] text-slate-600 dark:text-slate-300">
                    {t(lang, 'متوسط الضيوف', 'Avg Guests')}
                  </div>
                  <div className="mt-0.5 text-sm font-bold font-mono-num text-teal-700 dark:text-teal-300" dir="ltr">
                    {historyStats.avgGuests}
                  </div>
                </div>
              </div>

              {/* Search, Filter, Date Order & Export Controls */}
              <div className="space-y-2.5">
                {huddles.length > 0 && (
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 absolute top-2.5 start-3 pointer-events-none" />
                    <input
                      type="search"
                      value={historyQuery}
                      onChange={(e) => setHistoryQuery(e.target.value)}
                      placeholder={t(
                        lang,
                        'بحث في صنف التركيز، تنبيه الطاقم، الملاحظات، أو التاريخ...',
                        'Search focus ingredient, personnel alert, notes, or date...'
                      )}
                      className="w-full ps-9 pe-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  {huddles.length > 0 ? (
                    <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                      <button
                        type="button"
                        onClick={() => setHistoryFilter('all')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          historyFilter === 'all'
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {t(lang, `الكل (${huddles.length})`, `All (${huddles.length})`)}
                      </button>
                      <button
                        type="button"
                        onClick={() => setHistoryFilter('alerts_only')}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          historyFilter === 'alerts_only'
                            ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {t(
                          lang,
                          `تنبيهات الطاقم (${historyStats.withPersonnelAlerts})`,
                          `Personnel Alerts (${historyStats.withPersonnelAlerts})`
                        )}
                      </button>
                    </div>
                  ) : (
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                      {t(lang, 'أرشيف اجتماعات الورديات (CSV)', 'Shift Brief Archive (CSV)')}
                    </span>
                  )}

                  <div className="flex items-center gap-2 ms-auto">
                    {huddles.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setHistorySortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                        title={t(lang, 'تبديل ترتيب السجل حسب التاريخ', 'Toggle date sort order')}
                      >
                        <ArrowUpDown className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                        <span>
                          {historySortOrder === 'desc'
                            ? t(lang, 'الأحدث أولاً', 'Newest First')
                            : t(lang, 'الأقدم أولاً', 'Oldest First')}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleExportHistoryCsv}
                      disabled={orderedHistoryHuddles.length === 0}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                        orderedHistoryHuddles.length > 0
                          ? 'bg-teal-700 hover:bg-teal-800 border-teal-700 text-white cursor-pointer'
                          : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                      }`}
                      title={t(
                        lang,
                        'تنزيل سجل اجتماعات بداية الوردية كملف CSV للأرشفة المحلية',
                        'Download past huddle notes as a CSV file for local archive'
                      )}
                    >
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>{t(lang, 'تصدير السجل (CSV)', 'Export History')}</span>
                    </button>
                  </div>
                </div>

                {exportSuccessMsg && (
                  <div className="px-3.5 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-100 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
                    <span>{exportSuccessMsg}</span>
                  </div>
                )}
              </div>

              {/* Chronological History List */}
              {huddles.length === 0 ? (
                <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-center space-y-3">
                  <div className="space-y-1">
                    <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {t(lang, 'لا توجد ملاحظات ورديات مسجلة بعد', 'No Daily Huddles Logged Yet')}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {t(
                        lang,
                        'ستظهر هنا جميع ملاحظات بداية الوردية مرتبة حسب التاريخ لمراجعة التركيز التشغيلي وتنبيهات الطاقم السابقة.',
                        'Submitted shift-start briefs will appear here ordered by date for reviewing past operational focus and personnel alerts.'
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('compose')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <ClipboardList className="w-3.5 h-3.5" />
                    <span>{t(lang, 'تسجيل أول اجتماع وردية', 'Log First Daily Huddle')}</span>
                  </button>
                </div>
              ) : orderedHistoryHuddles.length === 0 ? (
                <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-center space-y-2.5">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {t(lang, 'لا توجد سجلات مطابقة لعوامل التصفية الحالية.', 'No huddle entries match your current filter.')}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setHistoryQuery('');
                      setHistoryFilter('all');
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    {t(lang, 'إعادة ضبط البحث والفلتر', 'Clear Filters')}
                  </button>
                </div>
              ) : (
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-200 dark:divide-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
                  {orderedHistoryHuddles.map((item) => {
                    const branchObj = state.branches.find((b) => b.id === item.branchId);
                    const updatedTime = formatUpdatedTime(item.updatedAt);
                    return (
                      <div
                        key={item.id}
                        className="p-4 space-y-2.5 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                              <span className="font-mono-num" dir="ltr">{item.date}</span>
                              <span aria-hidden="true" className="text-slate-500 dark:text-slate-400">·</span>
                              <span>{formatShiftLabel(item.shift)}</span>
                              <span aria-hidden="true" className="text-slate-500 dark:text-slate-400">·</span>
                              <span className="font-mono-num text-teal-700 dark:text-teal-300" dir="ltr">
                                {item.expectedGuests} {t(lang, 'ضيف', 'guests')}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300">
                              <span>{lang === 'ar' ? branchObj?.nameAr : branchObj?.nameEn}</span>
                              <span aria-hidden="true" className="mx-1.5">·</span>
                              <span>{item.createdBy}</span>
                              {updatedTime && (
                                <>
                                  <span aria-hidden="true" className="mx-1.5">·</span>
                                  <span className="font-mono-num" dir="ltr">{updatedTime}</span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleLoadEntryForEdit(item)}
                              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-300 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                              title={t(lang, 'تعديل', 'Edit')}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item.id)}
                              disabled={deletingId === item.id}
                              className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-300 hover:bg-red-50 dark:hover:bg-red-950 disabled:opacity-50 cursor-pointer"
                              title={t(lang, 'حذف', 'Delete')}
                            >
                              {deletingId === item.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Trash2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1.5 text-xs">
                          <div className="text-slate-700 dark:text-slate-200">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {t(lang, 'التركيز التشغيلي:', 'Operational Focus:')}{' '}
                            </span>
                            <span>{lang === 'ar' ? item.focusIngredientNameAr : item.focusIngredientNameEn}</span>
                          </div>

                          {item.personnelAlert ? (
                            <div className="flex items-start gap-2 text-amber-950 dark:text-amber-100 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-700 rounded-lg px-3 py-2">
                              <AlertCircle className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <span className="font-semibold">
                                  {t(lang, 'تنبيه الطاقم:', 'Personnel Alert:')}{' '}
                                </span>
                                <span>{item.personnelAlert}</span>
                              </div>
                            </div>
                          ) : (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {t(lang, 'لا يوجد تنبيه مسجل للطاقم', 'No personnel alert recorded')}
                            </div>
                          )}

                          {item.shiftNotes && (
                            <div className="text-slate-600 dark:text-slate-300">
                              <span className="font-semibold text-slate-800 dark:text-slate-200">
                                {t(lang, 'ملاحظات الوردية:', 'Shift Notes:')}{' '}
                              </span>
                              <span>{item.shiftNotes}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};

