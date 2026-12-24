import React, { useEffect } from 'react';
import {
  BarChart3,
  BookOpenCheck,
  BriefcaseBusiness,
  CalendarPlus,
  CloudOff,
  Database,
  Download,
  FileSpreadsheet,
  Globe,
  LandPlot,
  LogOut,
  Moon,
  Package,
  Printer,
  Receipt,
  RefreshCw,
  Store,
  Sun,
  Target,
  Truck,
  Wifi,
  X,
} from 'lucide-react';
import { Branch, Language, UserRole } from '../types/erp';
import { t } from '../utils/formatters';
import { PWAInstallButton } from './PWAInstallButton';
import { AccentThemeId, ThemeColorPicker } from './ThemeColorPicker';

export type NavTab = 'dashboard' | 'cfo_review' | 'strategy' | 'roi_simulator' | 'pos' | 'inventory' | 'purchases' | 'accounting' | 'quality';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  lang: Language;
  role: UserRole;
  onChangeRole: (role: UserRole) => void;
  branches: Branch[];
  activeBranchId: string;
  onSelectBranch: (branchId: string) => void;
  lowStockCount: number;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  accent?: AccentThemeId;
  onChangeAccent?: (accent: AccentThemeId) => void;
  onOpenMonthlyEntry?: () => void;
  onToggleLang?: () => void;
  isOffline?: boolean;
  onToggleOffline?: () => void;
  offlineQueueCount?: number;
  onSyncOffline?: () => void;
  isSyncing?: boolean;
  onExportExcel?: () => void;
  onOpenPrintCenter?: () => void;
  onStartMigration?: () => void;
  userEmail?: string | null;
  onSignOut?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  lang,
  role,
  onChangeRole,
  branches,
  activeBranchId,
  onSelectBranch,
  lowStockCount,
  mobileOpen = false,
  onCloseMobile,
  theme = 'light',
  onToggleTheme,
  accent = 'teal',
  onChangeAccent,
  onOpenMonthlyEntry,
  onToggleLang,
  isOffline = false,
  onToggleOffline,
  offlineQueueCount = 0,
  onSyncOffline,
  isSyncing = false,
  onExportExcel,
  onOpenPrintCenter,
  onStartMigration,
  userEmail,
  onSignOut,
}) => {
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const navItems: {
    id: NavTab;
    labelAr: string;
    labelEn: string;
    icon: React.ReactNode;
    counter?: number;
  }[] = [
    {
      id: 'dashboard',
      labelAr: 'لوحة CFO (9M 2026)',
      labelEn: 'CFO & 9M P&L',
      icon: <BarChart3 className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'cfo_review',
      labelAr: 'المراجعة التنفيذية (10M + 2027)',
      labelEn: 'CFO Exec Review (10M)',
      icon: <BriefcaseBusiness className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'strategy',
      labelAr: 'استراتيجية وموازنة 2027',
      labelEn: '2027 Strategy & Budget',
      icon: <Target className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'roi_simulator',
      labelAr: 'محاكي عائد الـ 80% فراغ (ROI)',
      labelEn: 'Investment ROI Simulator',
      icon: <LandPlot className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'pos',
      labelAr: 'فواتير المبيعات والإيرادات',
      labelEn: 'Sales & Revenue Billing',
      icon: <Receipt className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'inventory',
      labelAr: 'المخزون وتكلفة الأصناف (BOM)',
      labelEn: 'Inventory & Costing (BOM)',
      icon: <Package className="w-4 h-4 shrink-0" />,
      counter: lowStockCount > 0 ? lowStockCount : undefined,
    },
    {
      id: 'purchases',
      labelAr: 'المشتريات والموردون والعملاء',
      labelEn: 'Purchases, Suppliers & Customers',
      icon: <Truck className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'accounting',
      labelAr: 'المحاسبة وتسوية CIB',
      labelEn: 'Ledger & Bank Recon',
      icon: <BookOpenCheck className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'quality',
      labelAr: 'التدقيق وتصدير Excel',
      labelEn: 'Audit, Excel & API',
      icon: <FileSpreadsheet className="w-4 h-4 shrink-0" />,
    },
  ];

  const roles: { id: UserRole; ar: string; en: string }[] = [
    { id: 'cfo', ar: 'المدير المالي (CFO)', en: 'CFO / Finance' },
    { id: 'accountant', ar: 'محاسب عام / مراجع حسابات', en: 'General Accountant' },
    { id: 'manager', ar: 'المراقب المالي / مدير الفرع', en: 'Financial Controller' },
    { id: 'cashier', ar: 'مسؤول الفواتير والخزينة', en: 'Billing & Treasury Clerk' },
  ];

  const handleSelectNav = (id: NavTab) => {
    onSelectTab(id);
    onCloseMobile?.();
  };

  const renderInnerContent = (isMobileDrawer: boolean) => (
    <>
      <div className="flex-1 overflow-y-auto">
        {/* Brand Identity */}
        <div className="px-5 py-4 lg:py-5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-black border border-slate-800 overflow-hidden flex items-center justify-center shrink-0">
                <img
                  src="/favicon.png"
                  alt="Estadat Sports Investment"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">
                  {t(lang, 'استادات للأنظمة المالية', 'Estadat Financial ERP')}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {t(lang, 'فرع البرج المنوفية', 'Al-Borg El-Menoufia')}
                </div>
              </div>
            </div>

            {isMobileDrawer && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label={t(lang, 'إغلاق القائمة', 'Close menu')}
                className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>

          {/* Branch Switcher */}
          <div className="mt-4">
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              {t(lang, 'الفرع النشط', 'Active Branch')}
            </label>
            <div className="relative">
              <Store className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
              <select
                value={activeBranchId}
                onChange={(e) => onSelectBranch(e.target.value)}
                className={`w-full ps-8 pe-3 text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600 ${
                  isMobileDrawer ? 'min-h-[44px] py-2' : 'py-1.5'
                }`}
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {lang === 'ar' ? b.nameAr : b.nameEn}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Primary Navigation */}
        <nav className="p-3 space-y-1" aria-label="Main ERP Navigation">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectNav(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isMobileDrawer ? 'min-h-[44px] py-2.5' : 'py-2.5'
                } ${
                  isActive
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {item.icon}
                  <span className="truncate">{lang === 'ar' ? item.labelAr : item.labelEn}</span>
                </span>
                {item.counter !== undefined && (
                  <span
                    className={`font-mono-num text-[11px] font-bold ${
                      isActive ? 'text-white' : 'text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {item.counter}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Mobile Quick Actions (Controls moved out of TopBar on phones) */}
        {isMobileDrawer && (
          <div className="px-3 pb-3 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            {onChangeAccent && (
              <ThemeColorPicker
                accent={accent}
                onChangeAccent={onChangeAccent}
                lang={lang}
                variant="inline"
              />
            )}

            {onOpenMonthlyEntry && (
              <button
                type="button"
                onClick={() => {
                  onCloseMobile?.();
                  onOpenMonthlyEntry();
                }}
                className="w-full flex items-center justify-center gap-2 min-h-[44px] px-3 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
              >
                <CalendarPlus className="w-4 h-4 shrink-0" />
                <span>{t(lang, 'إدخال بيانات أكتوبر / نوفمبر', 'Enter Oct / Nov Data')}</span>
              </button>
            )}

            <div className="px-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t(lang, 'أدوات سريعة', 'Quick Actions')}
            </div>

            <div className="grid grid-cols-2 gap-2">
              {onToggleTheme && (
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  {theme === 'dark' ? (
                    <Sun className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : (
                    <Moon className="w-4 h-4 text-slate-600 shrink-0" />
                  )}
                  <span>{theme === 'dark' ? t(lang, 'نهاري', 'Light') : t(lang, 'ليلي', 'Dark')}</span>
                </button>
              )}

              {onToggleLang && (
                <button
                  type="button"
                  onClick={onToggleLang}
                  className="flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 cursor-pointer"
                >
                  <Globe className="w-4 h-4 text-slate-500 dark:text-slate-300 shrink-0" />
                  <span>{lang === 'ar' ? 'EN' : 'العربية'}</span>
                </button>
              )}

              {onToggleOffline && (
                <button
                  type="button"
                  onClick={onToggleOffline}
                  className={`flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-lg border text-xs font-medium cursor-pointer ${
                    isOffline
                      ? 'bg-amber-50 dark:bg-amber-950 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {isOffline ? <CloudOff className="w-4 h-4 shrink-0" /> : <Wifi className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />}
                  <span>{isOffline ? t(lang, 'Offline', 'Offline') : t(lang, 'متصل', 'Online')}</span>
                </button>
              )}

              {onStartMigration && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMobile?.();
                    onStartMigration();
                  }}
                  disabled={isOffline}
                  className="flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100 disabled:opacity-50 cursor-pointer"
                >
                  <Database className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                  <span>{t(lang, 'مزامنة', 'Sync')}</span>
                </button>
              )}
            </div>

            {offlineQueueCount > 0 && onSyncOffline && (
              <button
                type="button"
                onClick={onSyncOffline}
                disabled={isOffline || isSyncing}
                className="w-full flex items-center justify-center gap-2 min-h-[44px] px-3 rounded-lg bg-amber-600 text-white text-xs font-semibold disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{t(lang, `مزامنة الفواتير المعلقة (${offlineQueueCount})`, `Sync Pending (${offlineQueueCount})`)}</span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              {onOpenPrintCenter && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMobile?.();
                    onOpenPrintCenter();
                  }}
                  className="flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-4 h-4 shrink-0" />
                  <span>{t(lang, 'الطباعة', 'Print')}</span>
                </button>
              )}

              {onExportExcel && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseMobile?.();
                    onExportExcel();
                  }}
                  className="flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-lg bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>{t(lang, 'Excel ERP', 'Excel ERP')}</span>
                </button>
              )}
            </div>

            <PWAInstallButton lang={lang} variant="full" />
          </div>
        )}
      </div>

      {/* Role & Tax Info Footer */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50 dark:bg-slate-900 pb-safe">
        {!isMobileDrawer && <PWAInstallButton lang={lang} variant="full" />}

        <div>
          <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
            {t(lang, 'صلاحية المستخدم (RBAC)', 'Active Role (RBAC)')}
          </label>
          <select
            value={role}
            onChange={(e) => onChangeRole(e.target.value as UserRole)}
            className={`w-full px-2.5 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/20 focus:border-teal-600 ${
              isMobileDrawer ? 'min-h-[44px] py-2' : 'py-1.5'
            }`}
          >
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {lang === 'ar' ? r.ar : r.en}
              </option>
            ))}
          </select>
        </div>

        {isMobileDrawer && onSignOut && (
          <button
            type="button"
            onClick={() => {
              onCloseMobile?.();
              onSignOut();
            }}
            className="w-full flex items-center justify-center gap-2 min-h-[44px] px-3 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-200 text-xs font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{t(lang, 'تسجيل الخروج', 'Sign Out')}</span>
          </button>
        )}

        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between font-mono-num" dir="ltr">
          <span className="truncate max-w-[140px]">{isMobileDrawer && userEmail ? userEmail : 'TAX ID: 726264628'}</span>
          <span>VAT 14%</span>
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop Permanent Sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 bg-white dark:bg-slate-900 border-e border-slate-200 dark:border-slate-800 flex-col justify-between min-h-screen sticky top-0 h-screen no-print">
        {renderInnerContent(false)}
      </aside>

      {/* Mobile Slide-Over Navigation Drawer */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex no-print"
          role="dialog"
          aria-modal="true"
          aria-label={t(lang, 'قائمة التنقل الرئيسية', 'Main Navigation Drawer')}
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[86vw] max-w-xs h-full bg-white dark:bg-slate-900 border-e border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col justify-between pt-safe">
            {renderInnerContent(true)}
          </aside>
        </div>
      )}
    </>
  );
};
