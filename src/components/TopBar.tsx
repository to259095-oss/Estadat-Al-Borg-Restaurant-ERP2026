import React from 'react';
import {
  CloudOff,
  Database,
  Download,
  Globe,
  LogOut,
  Menu,
  Moon,
  Printer,
  RefreshCw,
  Sun,
  Wifi,
} from 'lucide-react';
import { Language } from '../types/erp';
import { t } from '../utils/formatters';
import { PWAInstallButton } from './PWAInstallButton';
import { AccentThemeId, ThemeColorPicker } from './ThemeColorPicker';

interface TopBarProps {
  lang: Language;
  onToggleLang: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  accent: AccentThemeId;
  onChangeAccent: (accent: AccentThemeId) => void;
  breadcrumbAr: string;
  breadcrumbEn: string;
  isOffline: boolean;
  onToggleOffline: () => void;
  offlineQueueCount: number;
  onSyncOffline: () => void;
  isSyncing: boolean;
  onExportExcel: () => void;
  onPrintPage?: () => void;
  onOpenPrintCenter?: () => void;
  onStartMigration?: () => void;
  onOpenMobileMenu?: () => void;
  userEmail?: string | null;
  onSignOut?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  lang,
  onToggleLang,
  theme,
  onToggleTheme,
  accent,
  onChangeAccent,
  breadcrumbAr,
  breadcrumbEn,
  isOffline,
  onToggleOffline,
  offlineQueueCount,
  onSyncOffline,
  isSyncing,
  onExportExcel,
  onPrintPage,
  onOpenPrintCenter,
  onStartMigration,
  onOpenMobileMenu,
  userEmail,
  onSignOut,
}) => {
  const shortTitleAr = breadcrumbAr.includes('/')
    ? breadcrumbAr.split('/').slice(1).join('/').trim()
    : breadcrumbAr;
  const shortTitleEn = breadcrumbEn.includes('/')
    ? breadcrumbEn.split('/').slice(1).join('/').trim()
    : breadcrumbEn;

  return (
    <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 shrink-0 pt-safe no-print">
      {/* Compact Native Mobile App Bar (< lg) */}
      <div className="lg:hidden h-12 px-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {onOpenMobileMenu && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label={t(lang, 'فتح القائمة', 'Open menu')}
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0 cursor-pointer active:scale-[0.96]"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}
          <div className="w-7 h-7 rounded-md bg-black border border-slate-800 overflow-hidden flex items-center justify-center shrink-0">
            <img
              src="/favicon.png"
              alt="Estadat"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-slate-900 dark:text-slate-100 truncate leading-tight">
              {lang === 'ar' ? shortTitleAr : shortTitleEn}
            </div>
            {isOffline && (
              <div className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 leading-tight">
                {t(lang, 'وضع بدون إنترنت', 'Offline Mode')}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center shrink-0">
          {offlineQueueCount > 0 && (
            <button
              type="button"
              onClick={onSyncOffline}
              disabled={isOffline || isSyncing}
              aria-label={t(lang, 'مزامنة الفواتير', 'Sync pending')}
              className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center bg-amber-600 text-white disabled:opacity-50 cursor-pointer me-1"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            </button>
          )}

          <PWAInstallButton lang={lang} variant="icon" />

          <ThemeColorPicker
            accent={accent}
            onChangeAccent={onChangeAccent}
            theme={theme}
            onToggleTheme={onToggleTheme}
            lang={lang}
            variant="icon"
          />

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? t(lang, 'الوضع النهاري', 'Light mode') : t(lang, 'الوضع الليلي', 'Dark mode')}
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer active:scale-[0.96]"
          >
            {theme === 'dark' ? <Sun className="w-4.5 h-4.5 text-amber-400" /> : <Moon className="w-4.5 h-4.5 text-slate-600" />}
          </button>
        </div>
      </div>

      {/* Full Desktop 3-Zone Top Bar (lg+) */}
      <div className="hidden lg:flex h-14 px-6 items-center justify-between gap-4">
        {/* Zone 1: Contextual Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 min-w-0">
          <span className="font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            {t(lang, 'شركة استادات', 'Estadat')}
          </span>
          <span aria-hidden="true">/</span>
          <span className="truncate text-slate-700 dark:text-slate-200 font-medium">
            {lang === 'ar' ? breadcrumbAr : breadcrumbEn}
          </span>
          <span aria-hidden="true" className="hidden xl:inline">·</span>
          <span className="hidden xl:inline font-mono-num text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0" dir="ltr">
            2026-10-20
          </span>
        </div>

        {/* Zone 2: Workspace Controls (Offline/Sync + Language) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onToggleOffline}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isOffline
                ? 'bg-amber-50 dark:bg-amber-950 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200'
                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
            title={t(lang, 'اختبار العمل بدون إنترنت ثم المزامنة', 'Simulate Offline POS Mode & Sync')}
          >
            {isOffline ? <CloudOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />}
            <span>{isOffline ? t(lang, 'وضع Offline', 'Offline Mode') : t(lang, 'متصل بالسيرفر', 'Connected')}</span>
          </button>

          {offlineQueueCount > 0 && (
            <button
              onClick={onSyncOffline}
              disabled={isOffline || isSyncing}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>
                {t(lang, `مزامنة (${offlineQueueCount})`, `Sync (${offlineQueueCount})`)}
              </span>
            </button>
          )}

          <ThemeColorPicker
            accent={accent}
            onChangeAccent={onChangeAccent}
            theme={theme}
            onToggleTheme={onToggleTheme}
            lang={lang}
            variant="popover"
          />

          <button
            onClick={onToggleTheme}
            title={theme === 'dark' ? t(lang, 'التبديل للوضع النهاري', 'Switch to Light Mode') : t(lang, 'التبديل للوضع الليلي', 'Switch to Dark Mode')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <Moon className="w-3.5 h-3.5 text-slate-600" />
            )}
            <span>{theme === 'dark' ? t(lang, 'نهاري', 'Light') : t(lang, 'ليلي', 'Dark')}</span>
          </button>

          <button
            onClick={onToggleLang}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300" />
            <span>{lang === 'ar' ? 'EN' : 'العربية'}</span>
          </button>
        </div>

        {/* Zone 3: Primary Action & Session */}
        <div className="flex items-center gap-2 shrink-0">
          {onStartMigration && (
            <button
              onClick={onStartMigration}
              disabled={isOffline}
              title={t(lang, 'مزامنة الحالة السحابية والتحقق من الاتزان المحاسبي', 'Sync ERP state to cloud & verify integrity')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
              <span className="hidden xl:inline">{t(lang, 'مزامنة السحابة', 'Cloud Sync')}</span>
            </button>
          )}

          {onPrintPage && (
            <button
              onClick={onPrintPage}
              title={t(lang, 'طباعة الشاشة الحالية', 'Print Current Page')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
              <span className="hidden 2xl:inline">{t(lang, 'طباعة الصفحة', 'Print View')}</span>
            </button>
          )}

          {onOpenPrintCenter && (
            <button
              onClick={onOpenPrintCenter}
              title={t(lang, 'فتح مركز الطباعة الشامل لكل ملفات النظام', 'Open Universal Print Center for all ERP files')}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-900 dark:bg-slate-700 text-white hover:bg-slate-800 dark:hover:bg-slate-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{t(lang, 'طباعة كل الملفات', 'Print All Files')}</span>
            </button>
          )}

          <button
            onClick={onExportExcel}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-teal-700 text-white hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t(lang, 'تصدير Excel ERP', 'Export Excel ERP')}</span>
          </button>

          {onSignOut && (
            <button
              onClick={onSignOut}
              title={userEmail || t(lang, 'تسجيل الخروج', 'Sign Out')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300" />
              <span className="hidden xl:inline">{t(lang, 'خروج', 'Sign Out')}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
