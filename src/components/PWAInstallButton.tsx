import React, { useState } from 'react';
import { Download, MoreVertical, Share, X } from 'lucide-react';
import { Language } from '../types/erp';
import { t } from '../utils/formatters';
import { usePWAInstall } from '../hooks/usePWAInstall';

const DISMISS_KEY = 'estadat_install_banner_dismissed_v1';

interface PWAInstallButtonProps {
  lang: Language;
  variant?: 'compact' | 'full' | 'icon' | 'banner';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang,
  variant = 'full',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });

  // Hide completely when already running as an installed standalone mobile app
  if (isInstalled) {
    return null;
  }

  const handleTrigger = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const handleDismissBanner = () => {
    setBannerDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore storage quota errors
    }
  };

  const renderGuideModal = () =>
    showGuide ? (
      <div
        className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/60 p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        onClick={() => setShowGuide(false)}
      >
        <div
          className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-6 pb-safe shadow-2xl space-y-5"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="w-10 h-1 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto sm:hidden" />

          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-14 h-14 rounded-2xl bg-black border border-slate-800 overflow-hidden shadow-md shrink-0 flex items-center justify-center">
                <img
                  src="/apple-touch-icon.png"
                  alt="Estadat"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {t(lang, 'تثبيت تطبيق Estadat', 'Install Estadat App')}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                  {t(
                    lang,
                    'يظهر على شاشتك الرئيسية بلوجو Estadat الأصلي مباشرة',
                    'Appears directly on your home screen with the original Estadat logo'
                  )}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              aria-label={t(lang, 'إغلاق', 'Close')}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {isIOS ? (
            <ol className="space-y-3 text-xs text-slate-700 dark:text-slate-200">
              <li className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-teal-50 dark:bg-teal-950 border border-teal-200 dark:border-teal-700 text-teal-800 dark:text-teal-200 font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <span className="flex items-center gap-1.5 flex-wrap">
                  {t(lang, 'اضغط على زر المشاركة', 'Tap the')}
                  <Share className="w-3.5 h-3.5 text-teal-700 dark:text-teal-300 inline" />
                  <strong>{t(lang, 'Share', 'Share button')}</strong>
                  {t(lang, 'في شريط Safari.', 'in Safari.')}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-teal-50 dark:bg-teal-950 border border-teal-200 dark:border-teal-700 text-teal-800 dark:text-teal-200 font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <span>
                  {t(
                    lang,
                    'اختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen) ثم اضغط "إضافة".',
                    'Tap "Add to Home Screen" then tap "Add".'
                  )}
                </span>
              </li>
            </ol>
          ) : (
            <ol className="space-y-3 text-xs text-slate-700 dark:text-slate-200">
              <li className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-teal-50 dark:bg-teal-950 border border-teal-200 dark:border-teal-700 text-teal-800 dark:text-teal-200 font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <span className="flex items-center gap-1.5 flex-wrap">
                  {t(lang, 'افتح قائمة المتصفح', 'Open the browser menu')}
                  <MoreVertical className="w-3.5 h-3.5 text-teal-700 dark:text-teal-300 inline" />
                  <strong>Chrome / Edge</strong>
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-teal-50 dark:bg-teal-950 border border-teal-200 dark:border-teal-700 text-teal-800 dark:text-teal-200 font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <span>
                  {t(
                    lang,
                    'اختر "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية" (Install App / Add to Home Screen).',
                    'Select "Install App" or "Add to Home Screen".'
                  )}
                </span>
              </li>
            </ol>
          )}

          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="w-full min-h-[44px] rounded-xl bg-black dark:bg-teal-700 text-white text-xs font-semibold hover:bg-slate-900 dark:hover:bg-teal-800 transition-colors cursor-pointer"
          >
            {t(lang, 'حسناً، فهمت', 'Got it')}
          </button>
        </div>
      </div>
    ) : null;

  if (variant === 'banner') {
    if (bannerDismissed) return null;
    return (
      <>
        <div className="lg:hidden fixed inset-x-3 bottom-[calc(64px+env(safe-area-inset-bottom,0px))] z-30 no-print">
          <div className="flex items-center justify-between gap-2.5 rounded-2xl bg-black text-white border border-slate-800 shadow-2xl px-3 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-black border border-slate-700 overflow-hidden shrink-0 flex items-center justify-center">
                <img
                  src="/pwa-192x192.png"
                  alt="Estadat"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold leading-tight truncate">
                  {t(lang, 'تثبيت تطبيق Estadat', 'Install Estadat')}
                </div>
                <div className="text-[11px] text-slate-300 leading-tight truncate">
                  {t(lang, 'باللوجو الأصلي مباشرة على الموبايل', 'Original logo on your home screen')}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleTrigger}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition-colors cursor-pointer active:scale-[0.97]"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>{t(lang, 'تثبيت', 'Install')}</span>
              </button>
              <button
                type="button"
                onClick={handleDismissBanner}
                aria-label={t(lang, 'إخفاء', 'Dismiss')}
                className="min-w-[32px] min-h-[36px] rounded-xl flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
        {renderGuideModal()}
      </>
    );
  }

  if (variant === 'icon') {
    return (
      <>
        <button
          type="button"
          onClick={handleTrigger}
          aria-label={t(lang, 'تثبيت تطبيق Estadat', 'Install Estadat App')}
          title={t(lang, 'تثبيت تطبيق Estadat', 'Install Estadat App')}
          className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-teal-700 dark:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer active:scale-[0.96]"
        >
          <Download className="w-4.5 h-4.5" />
        </button>
        {renderGuideModal()}
      </>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={handleTrigger}
        className={
          variant === 'compact'
            ? 'inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 rounded-lg bg-black hover:bg-slate-900 dark:bg-teal-700 dark:hover:bg-teal-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'w-full flex items-center justify-center gap-2.5 min-h-[46px] px-4 py-2 rounded-xl bg-black hover:bg-slate-900 dark:bg-teal-700 dark:hover:bg-teal-800 text-white border border-slate-800 dark:border-teal-600 text-xs font-semibold transition-colors cursor-pointer'
        }
      >
        <img
          src="/pwa-192x192.png"
          alt="Estadat"
          className="w-6 h-6 rounded-md object-contain bg-black shrink-0"
        />
        <span>
          {isInstallable
            ? t(lang, 'تثبيت تطبيق Estadat مباشرة', 'Install Estadat App')
            : isIOS
            ? t(lang, 'تثبيت Estadat على iPhone', 'Add Estadat to iPhone')
            : t(lang, 'تثبيت تطبيق Estadat', 'Install Estadat App')}
        </span>
      </button>
      {renderGuideModal()}
    </>
  );
};
