import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarPlus,
  CheckCircle2,
  FileSpreadsheet,
  Info,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ErpState, Language, MonthlySummary } from '../types/erp';
import { round2 } from '../utils/erpEngine';
import { fmtMoney, fmtPct, t } from '../utils/formatters';

type EditableMonthKey = '2026-10' | '2026-11' | '2026-12';

const MONTH_META: Record<
  EditableMonthKey,
  { labelAr: string; labelEn: string; shortAr: string; shortEn: string; quarter: 'Q4' }
> = {
  '2026-10': {
    labelAr: 'أكتوبر 2026',
    labelEn: 'October 2026',
    shortAr: 'أكتوبر',
    shortEn: 'Oct',
    quarter: 'Q4',
  },
  '2026-11': {
    labelAr: 'نوفمبر 2026',
    labelEn: 'November 2026',
    shortAr: 'نوفمبر',
    shortEn: 'Nov',
    quarter: 'Q4',
  },
  '2026-12': {
    labelAr: 'ديسمبر 2026',
    labelEn: 'December 2026',
    shortAr: 'ديسمبر',
    shortEn: 'Dec',
    quarter: 'Q4',
  },
};

// Verified actual sales ONLY from user-attached CSV: ملخص_تحديث_الخامات_ومدفوعات_أكتوبر
const VERIFIED_OCT_2026_SALES = {
  cashSalesGross: 1008810,
  visaSalesGross: 685295,
  creditSalesGross: 7717,
  transactionsCount: 2619,
  totalGross: 1701822,
  noteAr:
    'مبيعات أكتوبر 2026 الفعلية فقط (إجمالي 1,701,822 ج.م · 2,619 فاتورة) من الملف المرفق "ملخص تحديث الخامات ومدفوعات أكتوبر" — بنود التكلفة والرواتب والمصروفات بانتظار الإدخال الفعلي.',
};

interface MonthlyDataEntryModalProps {
  open: boolean;
  onClose: () => void;
  state: ErpState;
  lang: Language;
  initialMonthKey?: EditableMonthKey;
  onSaveMonth: (entry: MonthlySummary) => Promise<boolean>;
  onDeleteMonth?: (monthKey: string) => Promise<boolean>;
}

interface FormState {
  cashSales: string;
  visaSales: string;
  creditSales: string;
  transactionsCount: string;
  salesInclVat: boolean;
  cogs: string;
  payrollBase: string;
  payrollBonuses: string;
  usufructRent: string;
  electricity: string;
  otherOpex: string;
  bankFeesNet: string;
  bankClosingBalance: string;
  vaultClosingBalance: string;
  inventoryClosingValue: string;
  sourceNotes: string;
}

const EMPTY_FORM: FormState = {
  cashSales: '',
  visaSales: '',
  creditSales: '',
  transactionsCount: '',
  salesInclVat: true,
  cogs: '',
  payrollBase: '',
  payrollBonuses: '',
  usufructRent: '',
  electricity: '',
  otherOpex: '',
  bankFeesNet: '',
  bankClosingBalance: '',
  vaultClosingBalance: '',
  inventoryClosingValue: '',
  sourceNotes: '',
};

function toInput(val?: number): string {
  if (val === undefined || val === null || Number.isNaN(val) || val === 0) return '';
  return String(val);
}

function parseNum(raw: string): number {
  const cleaned = raw.replace(/,/g, '').trim();
  if (!cleaned) return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function formFromExisting(existing?: MonthlySummary): FormState {
  if (!existing) return { ...EMPTY_FORM };
  const hasBreakdown =
    (existing.cashSalesGross ?? 0) > 0 ||
    (existing.visaSalesGross ?? 0) > 0 ||
    (existing.creditSalesGross ?? 0) > 0;
  return {
    cashSales: hasBreakdown ? toInput(existing.cashSalesGross) : toInput(existing.grossRevenue),
    visaSales: hasBreakdown ? toInput(existing.visaSalesGross) : '',
    creditSales: hasBreakdown ? toInput(existing.creditSalesGross) : '',
    transactionsCount: toInput(existing.transactionsCount),
    salesInclVat: true,
    cogs: toInput(existing.cogs),
    payrollBase: toInput(existing.payrollBase),
    payrollBonuses: toInput(existing.payrollBonuses),
    usufructRent: toInput(existing.usufructRent),
    electricity: toInput(existing.electricity),
    otherOpex: toInput(existing.otherOpex),
    bankFeesNet: toInput(existing.bankFeesNet),
    bankClosingBalance: toInput(existing.bankClosingBalance),
    vaultClosingBalance: toInput(existing.vaultClosingBalance),
    inventoryClosingValue: toInput(existing.inventoryClosingValue),
    sourceNotes: existing.sourceNotes ?? '',
  };
}

export const MonthlyDataEntryModal: React.FC<MonthlyDataEntryModalProps> = ({
  open,
  onClose,
  state,
  lang,
  initialMonthKey = '2026-11',
  onSaveMonth,
  onDeleteMonth,
}) => {
  const [monthKey, setMonthKey] = useState<EditableMonthKey>(initialMonthKey);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error' | 'info'; text: string } | null>(null);
  const [csvPreview, setCsvPreview] = useState<{ fileName: string; rows: number; headers: string[] } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const existingRecord = useMemo(
    () => state.monthlyActuals2026.find((m) => m.monthKey === monthKey),
    [state.monthlyActuals2026, monthKey]
  );

  useEffect(() => {
    if (!open) return;
    setMonthKey(initialMonthKey);
  }, [open, initialMonthKey]);

  useEffect(() => {
    if (!open) return;
    setForm(formFromExisting(existingRecord));
    setFeedback(null);
    setCsvPreview(null);
  }, [open, monthKey, existingRecord]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const vatRate = state.vatRate > 0 ? state.vatRate : 0.14;

  const computed = useMemo(() => {
    const cash = Math.max(0, parseNum(form.cashSales));
    const visa = Math.max(0, parseNum(form.visaSales));
    const credit = Math.max(0, parseNum(form.creditSales));
    const salesSum = round2(cash + visa + credit);
    const txCount = Math.max(0, Math.round(parseNum(form.transactionsCount)));

    const grossRevenue = form.salesInclVat ? salesSum : round2(salesSum * (1 + vatRate));
    const netRevenue = form.salesInclVat ? round2(salesSum / (1 + vatRate)) : salesSum;
    const vatOutput = round2(grossRevenue - netRevenue);

    const cogs = Math.max(0, parseNum(form.cogs));
    const payrollBase = Math.max(0, parseNum(form.payrollBase));
    const payrollBonuses = Math.max(0, parseNum(form.payrollBonuses));
    const payroll = round2(payrollBase + payrollBonuses);
    const usufructRent = Math.max(0, parseNum(form.usufructRent));
    const electricity = Math.max(0, parseNum(form.electricity));
    const otherOpex = Math.max(0, parseNum(form.otherOpex));
    const totalOpexInclRent = round2(usufructRent + electricity + otherOpex);
    const bankFeesNet = parseNum(form.bankFeesNet); // allow negative when net bank interest exceeds fees
    const totalExpenses = round2(payroll + totalOpexInclRent + bankFeesNet);
    const grossProfit = round2(netRevenue - cogs);
    const netProfit = round2(grossProfit - totalExpenses);

    const gpMarginPct = netRevenue > 0 ? round2((grossProfit / netRevenue) * 100) : 0;
    const netMarginPct = netRevenue > 0 ? round2((netProfit / netRevenue) * 100) : 0;
    const avgTicket = txCount > 0 ? round2(grossRevenue / txCount) : 0;

    const hasAnySales = grossRevenue > 0;
    const hasAnyCosts = cogs > 0 || payroll > 0 || totalOpexInclRent > 0;
    const isSalesOnly = hasAnySales && !hasAnyCosts;

    return {
      cash,
      visa,
      credit,
      txCount,
      grossRevenue,
      netRevenue,
      vatOutput,
      cogs,
      payrollBase,
      payrollBonuses,
      payroll,
      usufructRent,
      electricity,
      otherOpex,
      totalOpexInclRent,
      bankFeesNet,
      totalExpenses,
      grossProfit,
      netProfit,
      gpMarginPct,
      netMarginPct,
      avgTicket,
      hasAnySales,
      hasAnyCosts,
      isSalesOnly,
    };
  }, [form, vatRate]);

  if (!open) return null;

  const setField = (key: keyof FormState, value: string | boolean) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFeedback(null);
  };

  const handleLoadVerifiedOctober = () => {
    setMonthKey('2026-10');
    setForm({
      ...EMPTY_FORM,
      cashSales: String(VERIFIED_OCT_2026_SALES.cashSalesGross),
      visaSales: String(VERIFIED_OCT_2026_SALES.visaSalesGross),
      creditSales: String(VERIFIED_OCT_2026_SALES.creditSalesGross),
      transactionsCount: String(VERIFIED_OCT_2026_SALES.transactionsCount),
      salesInclVat: true,
      sourceNotes: VERIFIED_OCT_2026_SALES.noteAr,
    });
    setFeedback({
      type: 'info',
      text: t(
        lang,
        'تم تحميل مبيعات أكتوبر 2026 المؤكدة فقط (1,701,822 ج.م). أكمل التكاليف والرواتب ثم اضغط حفظ.',
        'Loaded verified Oct 2026 sales only (1,701,822 EGP). Enter actual costs/payroll before finalizing.'
      ),
    });
  };

  const handleCsvInspect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '').replace(/^\uFEFF/, '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      const firstLine = lines[0] || '';
      const headers = firstLine
        .split(/[,;\t]/)
        .map((h) => h.replace(/^"|"$/g, '').trim())
        .filter(Boolean)
        .slice(0, 8);
      setCsvPreview({
        fileName: file.name,
        rows: Math.max(0, lines.length - 1),
        headers,
      });
      setFeedback({
        type: 'info',
        text: t(
          lang,
          `تم فحص الملف "${file.name}" (${Math.max(0, lines.length - 1)} صف). راجع المجاميع وأدخل الأرقام الفعلية أدناه.`,
          `Inspected "${file.name}" (${Math.max(0, lines.length - 1)} rows). Verify totals and enter actuals below.`
        ),
      });
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleSave = async () => {
    if (!computed.hasAnySales && !computed.hasAnyCosts) {
      setFeedback({
        type: 'error',
        text: t(
          lang,
          'أدخل رقم مبيعات أو تكلفة فعلية واحدة على الأقل قبل الحفظ.',
          'Enter at least one actual sales or expense figure before saving.'
        ),
      });
      return;
    }

    const meta = MONTH_META[monthKey];
    const bankClosing = form.bankClosingBalance.trim() ? parseNum(form.bankClosingBalance) : undefined;
    const vaultClosing = form.vaultClosingBalance.trim() ? parseNum(form.vaultClosingBalance) : undefined;
    const invClosing = form.inventoryClosingValue.trim() ? parseNum(form.inventoryClosingValue) : undefined;

    const entry: MonthlySummary = {
      monthKey,
      quarter: meta.quarter,
      labelAr: meta.labelAr,
      labelEn: meta.labelEn,
      grossRevenue: computed.grossRevenue,
      netRevenue: computed.netRevenue,
      vatOutput: computed.vatOutput,
      cogs: computed.cogs,
      grossProfit: computed.grossProfit,
      payrollBase: computed.payrollBase,
      payrollBonuses: computed.payrollBonuses,
      payroll: computed.payroll,
      usufructRent: computed.usufructRent,
      electricity: computed.electricity,
      otherOpex: computed.otherOpex,
      totalOpexInclRent: computed.totalOpexInclRent,
      bankFeesNet: computed.bankFeesNet,
      totalExpenses: computed.totalExpenses,
      netProfit: computed.netProfit,
      gpMarginPct: computed.gpMarginPct,
      netMarginPct: computed.netMarginPct,
      entryStatus: computed.isSalesOnly ? 'partial_sales_only' : 'user_entered',
      cashSalesGross: form.salesInclVat ? computed.cash : round2(computed.cash * (1 + vatRate)),
      visaSalesGross: form.salesInclVat ? computed.visa : round2(computed.visa * (1 + vatRate)),
      creditSalesGross: form.salesInclVat ? computed.credit : round2(computed.credit * (1 + vatRate)),
      transactionsCount: computed.txCount || undefined,
      bankClosingBalance: bankClosing,
      vaultClosingBalance: vaultClosing,
      inventoryClosingValue: invClosing,
      sourceNotes: form.sourceNotes.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };

    setSaving(true);
    try {
      const ok = await onSaveMonth(entry);
      if (ok) {
        setFeedback({
          type: 'ok',
          text: t(
            lang,
            `تم حفظ بيانات ${meta.labelAr} بنجاح في قاعدة البيانات السحابية.`,
            `Saved ${meta.labelEn} actuals to cloud database.`
          ),
        });
      } else {
        setFeedback({
          type: 'error',
          text: t(lang, 'تعذر الحفظ — تحقق من الاتصال وأعد المحاولة.', 'Save failed — check connection and retry.'),
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!onDeleteMonth || !existingRecord) return;
    setSaving(true);
    try {
      const ok = await onDeleteMonth(monthKey);
      if (ok) {
        setForm({ ...EMPTY_FORM });
        setFeedback({
          type: 'info',
          text: t(lang, `تم حذف إدخال ${MONTH_META[monthKey].labelAr}.`, `Removed ${MONTH_META[monthKey].labelEn} entry.`),
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    'w-full px-3 py-2 text-xs font-mono-num bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center sm:p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'إدخال بيانات أكتوبر ونوفمبر 2026', 'October & November 2026 Data Entry')}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-t-2xl sm:rounded-2xl shadow-2xl w-full max-w-3xl max-h-[94vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-800/80 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-teal-700 text-white shrink-0">
              <CalendarPlus className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                {t(lang, 'إدخال بيانات الإقفال الشهري (Q4 2026)', 'Monthly Close Data Entry (Q4 2026)')}
              </h2>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                {t(
                  lang,
                  'إدخال الأرقام الفعلية فقط — لا يتم إدراج أي أرقام تقديرية أو غير مطابقة',
                  'Actual verified figures only — no estimates or conflicting entities auto-loaded'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'إغلاق', 'Close')}
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer shrink-0"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Month Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(['2026-10', '2026-11', '2026-12'] as EditableMonthKey[]).map((key) => {
                const saved = state.monthlyActuals2026.find((m) => m.monthKey === key);
                const active = key === monthKey;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setMonthKey(key)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors inline-flex items-center gap-1.5 cursor-pointer ${
                      active
                        ? 'bg-teal-700 text-white shadow-xs'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span>{lang === 'ar' ? MONTH_META[key].shortAr : MONTH_META[key].shortEn}</span>
                    {saved && (
                      <span
                        className={`w-2 h-2 rounded-full ${
                          saved.entryStatus === 'partial_sales_only'
                            ? 'bg-amber-400'
                            : 'bg-emerald-400'
                        }`}
                        title={
                          saved.entryStatus === 'partial_sales_only'
                            ? t(lang, 'مبيعات فقط', 'Sales only')
                            : t(lang, 'محفوظ', 'Saved')
                        }
                      />
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLoadVerifiedOctober}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-200 dark:border-teal-700 bg-teal-50 dark:bg-teal-950 text-teal-800 dark:text-teal-200 text-[11px] font-semibold hover:bg-teal-100 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{t(lang, 'تحميل مبيعات أكتوبر المؤكدة', 'Load Verified Oct Sales')}</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{t(lang, 'فحص ملف CSV', 'Inspect CSV')}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt"
                onChange={handleCsvInspect}
                className="hidden"
              />
            </div>
          </div>

          {/* Transparent Audit Summary of Attached Files */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 p-3.5 space-y-2 text-[11px] text-slate-700 dark:text-slate-200">
            <div className="font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
              {t(lang, 'ملخص مراجعة الملفات المرفقة (الشفافية المحاسبية)', 'Audit Summary of Attached Files')}
            </div>
            <ul className="space-y-1.5 leading-relaxed list-disc ps-4">
              <li>
                <strong>{t(lang, 'أكتوبر 2026 (مؤكد جزئياً):', 'Oct 2026 (Sales Verified):')}</strong>{' '}
                {t(
                  lang,
                  'إجمالي المبيعات 1,701,822 ج.م (كاش 1,008,810 + فيزا 685,295 + آجل 7,717 · 2,619 فاتورة). التكلفة والرواتب غير مرفقة بعد.',
                  'Gross sales 1,701,822 EGP (Cash 1,008,810 + VISA 685,295 + Deferred 7,717 · 2,619 txns). Costs/payroll pending.'
                )}
              </li>
              <li>
                <strong>{t(lang, 'نوفمبر 2026 (نقص مرفقات المطعم):', 'Nov 2026 (Missing Restaurant Sheets):')}</strong>{' '}
                {t(
                  lang,
                  'تم إرفاق ورقة "دليل الاستخدام" فقط بدون أوراق البيانات (جرد_نوفمبر، كشف_البنك، قيود_البنك_المعتمدة، فواتير_الموردين).',
                  'Only the guide sheet was attached without data sheets (جرد_نوفمبر, كشف_البنك, قيود_البنك_المعتمدة, فواتير_الموردين).'
                )}
              </li>
              <li>
                <strong>{t(lang, 'تعارض جوهري في الملف النصي:', 'Entity/Data Conflict Flagged:')}</strong>{' '}
                {t(
                  lang,
                  'ملف "تحديث بيانات البرج - نوفمبر 2026" يخص "مؤسسة البرج للاستيراد والتصدير والمقاولات" (18.45 م إيرادات / +4.25 م فائض) ولا يطابق مطعم برج المنوفية (-4.096 م خسارة 9 شهور) — لم يُدرج تلقائياً.',
                  'The Nov text note references "Al-Borg Import/Export & Contracting" (18.45M rev / +4.25M surplus), conflicting with the restaurant audited 9M loss (-4.096M) — excluded pending verification.'
                )}
              </li>
            </ul>
          </div>

          {csvPreview && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-[11px] flex flex-wrap items-center gap-2 text-slate-700 dark:text-slate-200">
              <FileSpreadsheet className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
              <span className="font-semibold">{csvPreview.fileName}</span>
              <span className="font-mono-num" dir="ltr">({csvPreview.rows} rows)</span>
              <span className="text-slate-500 dark:text-slate-400 truncate max-w-full">
                {csvPreview.headers.join(' · ')}
              </span>
            </div>
          )}

          {feedback && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs flex items-start gap-2 ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 dark:bg-emerald-950 border-emerald-200 dark:border-emerald-700 text-emerald-900 dark:text-emerald-100'
                  : feedback.type === 'error'
                  ? 'bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-700 text-red-900 dark:text-red-100'
                  : 'bg-teal-50 dark:bg-teal-950 border-teal-200 dark:border-teal-700 text-teal-900 dark:text-teal-100'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Section 1: Sales */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 sm:p-4 space-y-3 bg-white dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {t(lang, '1. الإيرادات والمبيعات', '1. Revenue & Sales')} — {lang === 'ar' ? MONTH_META[monthKey].labelAr : MONTH_META[monthKey].labelEn}
              </h3>
              <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.salesInclVat}
                  onChange={(e) => setField('salesInclVat', e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>{t(lang, 'الأرقام شاملة ضريبة 14%', 'Figures include 14% VAT')}</span>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                  {t(lang, 'مبيعات نقدي (كاش)', 'Cash Sales')}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="0"
                  value={form.cashSales}
                  onChange={(e) => setField('cashSales', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                  {t(lang, 'مبيعات فيزا / CIB', 'VISA / Card Sales')}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="0"
                  value={form.visaSales}
                  onChange={(e) => setField('visaSales', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                  {t(lang, 'مبيعات آجل / أخرى', 'Deferred / Credit')}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="0"
                  value={form.creditSales}
                  onChange={(e) => setField('creditSales', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                  {t(lang, 'عدد الفواتير', 'Transactions')}
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  dir="ltr"
                  placeholder="0"
                  value={form.transactionsCount}
                  onChange={(e) => setField('transactionsCount', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Costs & Operating Expenses */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 sm:p-4 space-y-3 bg-white dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {t(lang, '2. التكاليف والمصروفات الفعلية', '2. Actual Costs & Operating Expenses')}
              </h3>
              <button
                type="button"
                onClick={() => setField('usufructRent', '425000')}
                className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
              >
                {t(lang, 'إدراج حق الانتفاع الشهري (425,000)', 'Fill Monthly Usufruct (425,000)')}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                  {t(lang, 'تكلفة المبيعات (COGS)', 'COGS')}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="0"
                  value={form.cogs}
                  onChange={(e) => setField('cogs', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                  {t(lang, 'الرواتب الأساسية', 'Base Payroll')}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="0"
                  value={form.payrollBase}
                  onChange={(e) => setField('payrollBase', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                  {t(lang, 'المنح والحوافز', 'Bonuses & Incentives')}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="0"
                  value={form.payrollBonuses}
                  onChange={(e) => setField('payrollBonuses', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                  {t(lang, 'إيجار حق الانتفاع', 'Usufruct Rent')}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="0"
                  value={form.usufructRent}
                  onChange={(e) => setField('usufructRent', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                  {t(lang, 'الكهرباء والمرافق', 'Electricity & Utilities')}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="0"
                  value={form.electricity}
                  onChange={(e) => setField('electricity', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                  {t(lang, 'مصروفات تشغيلية أخرى', 'Other OpEx')}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="0"
                  value={form.otherOpex}
                  onChange={(e) => setField('otherOpex', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div className="col-span-2 sm:col-span-3">
                <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                  {t(lang, 'عمولات ومصروفات بنكية صافية (سالب إذا كانت الفوائد أعلى)', 'Net Bank Fees (negative if net interest income)')}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="0"
                  value={form.bankFeesNet}
                  onChange={(e) => setField('bankFeesNet', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
          </div>

          {/* Section 3: Closing Balances & Notes */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 sm:p-4 space-y-3 bg-white dark:bg-slate-900">
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {t(lang, '3. أرصدة الإقفال والمصدر (اختياري للمطابقة)', '3. Closing Balances & Audit Source (Optional)')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                  {t(lang, 'رصيد بنك CIB الختامي', 'CIB Closing Balance')}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="0"
                  value={form.bankClosingBalance}
                  onChange={(e) => setField('bankClosingBalance', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                  {t(lang, 'رصيد الخزينة الختامي', 'Vault Closing Balance')}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="0"
                  value={form.vaultClosingBalance}
                  onChange={(e) => setField('vaultClosingBalance', e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                  {t(lang, 'قيمة جرد المخزون الختامي', 'Ending Stocktake Value')}
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  dir="ltr"
                  placeholder="0"
                  value={form.inventoryClosingValue}
                  onChange={(e) => setField('inventoryClosingValue', e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-600 dark:text-slate-300 mb-1">
                {t(lang, 'مصدر البيانات وملاحظات المراجعة', 'Data Source & Audit Notes')}
              </label>
              <textarea
                rows={2}
                value={form.sourceNotes}
                onChange={(e) => setField('sourceNotes', e.target.value)}
                placeholder={t(
                  lang,
                  'مثال: كشف حساب CIB حتى 30/11 + تقرير مبيعات POS + محضر الجرد الفعلي',
                  'e.g. CIB statement through 30/11 + POS summary + signed stocktake sheet'
                )}
                className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600"
              />
            </div>
          </div>

          {/* Live Calculated Summary */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {t(lang, 'إجمالي المبيعات', 'Gross Sales')}
              </div>
              <div className="font-mono-num font-bold text-slate-900 dark:text-slate-100 mt-0.5" dir="ltr">
                {fmtMoney(computed.grossRevenue)}
              </div>
              {computed.avgTicket > 0 && (
                <div className="text-[10px] text-slate-500 font-mono-num" dir="ltr">
                  Avg: {fmtMoney(computed.avgTicket, 2)}
                </div>
              )}
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {t(lang, 'صافي الإيراد (بعد VAT)', 'Net Revenue')}
              </div>
              <div className="font-mono-num font-bold text-slate-900 dark:text-slate-100 mt-0.5" dir="ltr">
                {fmtMoney(computed.netRevenue)}
              </div>
              <div className="text-[10px] text-slate-500 font-mono-num" dir="ltr">
                VAT: {fmtMoney(computed.vatOutput)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {t(lang, 'مجمل الربح', 'Gross Profit')}
              </div>
              <div className="font-mono-num font-bold text-slate-900 dark:text-slate-100 mt-0.5" dir="ltr">
                {fmtMoney(computed.grossProfit)}
              </div>
              <div className="text-[10px] text-slate-500 font-mono-num" dir="ltr">
                GP: {fmtPct(computed.gpMarginPct)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {computed.isSalesOnly
                  ? t(lang, 'الحالة', 'Status')
                  : t(lang, 'صافي النتيجة', 'Net Result')}
              </div>
              {computed.isSalesOnly ? (
                <div className="text-[11px] font-bold text-amber-700 dark:text-amber-300 mt-1">
                  {t(lang, 'مبيعات فقط (بانتظار التكاليف)', 'Sales only — costs pending')}
                </div>
              ) : (
                <>
                  <div
                    className={`font-mono-num font-bold mt-0.5 ${
                      computed.netProfit < 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                    dir="ltr"
                  >
                    {fmtMoney(computed.netProfit)}
                  </div>
                  <div className="text-[10px] text-slate-500 font-mono-num" dir="ltr">
                    {fmtPct(computed.netMarginPct)}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 flex items-center justify-between gap-2 pb-safe shrink-0">
          <div>
            {existingRecord && onDeleteMonth && (
              <button
                type="button"
                onClick={handleDelete}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 dark:border-red-800 bg-white dark:bg-slate-900 text-red-700 dark:text-red-300 text-xs font-semibold hover:bg-red-50 disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t(lang, 'حذف الشهر', 'Remove')}</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t(lang, 'إغلاق', 'Close')}
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {saving
                  ? t(lang, 'جاري الحفظ...', 'Saving...')
                  : t(lang, `حفظ ${MONTH_META[monthKey].shortAr}`, `Save ${MONTH_META[monthKey].shortEn}`)}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
