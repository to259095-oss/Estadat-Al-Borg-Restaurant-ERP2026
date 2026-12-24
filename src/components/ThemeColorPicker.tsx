import React, { useEffect, useRef, useState } from 'react';
import { Check, Moon, Palette, Sun } from 'lucide-react';
import { Language } from '../types/erp';
import { t } from '../utils/formatters';

export type AccentThemeId = 'teal' | 'gold' | 'navy' | 'emerald' | 'burgundy' | 'slate';

export const ACCENT_STORAGE_KEY = 'estadat_accent_v1';

export interface AccentPreset {
  id: AccentThemeId;
  labelAr: string;
  labelEn: string;
  swatch: string;
  hover: string;
}

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: 'teal', labelAr: 'بترولي', labelEn: 'Teal', swatch: '#0f766e', hover: '#115e59' },
  { id: 'gold', labelAr: 'ذهبي (البرج)', labelEn: 'Al-Borg Gold', swatch: '#9a741c', hover: '#7c5c14' },
  { id: 'navy', labelAr: 'أزرق تنفيذي', labelEn: 'Navy Blue', swatch: '#1d4ed8', hover: '#1e40af' },
  { id: 'emerald', labelAr: 'زمردي', labelEn: 'Emerald', swatch: '#047857', hover: '#065f46' },
  { id: 'burgundy', labelAr: 'عنابي', labelEn: 'Burgundy', swatch: '#9f1239', hover: '#881337' },
  { id: 'slate', labelAr: 'رمادي رسمي', labelEn: 'Slate', swatch: '#334155', hover: '#1e293b' },
];

export function loadSavedAccent(): AccentThemeId {
  try {
    const val = localStorage.getItem(ACCENT_STORAGE_KEY) as AccentThemeId | null;
    if (val && ACCENT_PRESETS.some((p) => p.id === val)) {
      return val;
    }
  } catch {
    // ignore storage errors
  }
  return 'teal';
}

export function applyAccentTheme(accent: AccentThemeId): void {
  document.documentElement.setAttribute('data-accent', accent);
  try {
    localStorage.setItem(ACCENT_STORAGE_KEY, accent);
  } catch {
    // ignore storage errors
  }
}

interface ThemeColorPickerProps {
  accent: AccentThemeId;
  onChangeAccent: (accent: AccentThemeId) => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  lang: Language;
  variant?: 'popover' | 'inline' | 'icon';
}

export const ThemeColorPicker: React.FC<ThemeColorPickerProps> = ({
  accent,
  onChangeAccent,
  theme,
  onToggleTheme,
  lang,
  variant = 'popover',
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const current = ACCENT_PRESETS.find((p) => p.id === accent) ?? ACCENT_PRESETS[0];

  useEffect(() => {
    if (!open || variant === 'inline') return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open, variant]);

  if (variant === 'inline') {
    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <Palette className="w-3.5 h-3.5" />
            {t(lang, 'لون التطبيق', 'App Color')}
          </span>
          <span className="text-[11px] font-medium text-slate-700 dark:text-slate-200">
            {lang === 'ar' ? current.labelAr : current.labelEn}
          </span>
        </div>
        <div className="grid grid-cols-6 gap-2 px-0.5">
          {ACCENT_PRESETS.map((preset) => {
            const active = preset.id === accent;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChangeAccent(preset.id)}
                title={lang === 'ar' ? preset.labelAr : preset.labelEn}
                aria-label={lang === 'ar' ? preset.labelAr : preset.labelEn}
                aria-pressed={active}
                className={`h-9 w-full rounded-lg flex items-center justify-center transition-transform cursor-pointer active:scale-95 ${
                  active
                    ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900'
                    : 'border border-slate-200 dark:border-slate-700'
                }`}
                style={{ backgroundColor: preset.swatch }}
              >
                {active && <Check className="w-4 h-4 text-white" strokeWidth={2.8} />}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="relative" ref={containerRef}>
      {variant === 'icon' ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={t(lang, 'تغيير ألوان التطبيق', 'Change app colors')}
          aria-expanded={open}
          className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer active:scale-[0.96] relative"
        >
          <Palette className="w-4.5 h-4.5" />
          <span
            className="w-2.5 h-2.5 rounded-full border border-white dark:border-slate-900 absolute bottom-1.5 end-1.5"
            style={{ backgroundColor: current.swatch }}
          />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          title={t(lang, 'تغيير ألوان التطبيق', 'Change app colors')}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span
            className="w-3 h-3 rounded-full border border-black/15 shrink-0"
            style={{ backgroundColor: current.swatch }}
          />
          <span>{t(lang, 'الألوان', 'Colors')}</span>
        </button>
      )}

      {open && (
        <div
          className={`absolute top-full mt-2 ${
            lang === 'ar' ? 'left-0' : 'right-0'
          } w-64 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-3 z-50 space-y-3`}
          role="dialog"
          aria-label={t(lang, 'اختيار ألوان الواجهة', 'Choose interface colors')}
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
              {t(lang, 'تخصيص الألوان', 'Theme Colors')}
            </span>
            {onToggleTheme && theme && (
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-3 h-3 text-amber-400" />
                    <span>{t(lang, 'نهاري', 'Light')}</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3 h-3 text-slate-600" />
                    <span>{t(lang, 'ليلي', 'Dark')}</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {ACCENT_PRESETS.map((preset) => {
              const active = preset.id === accent;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    onChangeAccent(preset.id);
                    setOpen(false);
                  }}
                  className={`flex items-center gap-2 px-2.5 py-2 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'border-slate-900 dark:border-white bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-semibold'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full flex items-center justify-center shrink-0 border border-black/10"
                    style={{ backgroundColor: preset.swatch }}
                  >
                    {active && <Check className="w-2.5 h-2.5 text-white" strokeWidth={3} />}
                  </span>
                  <span className="truncate">{lang === 'ar' ? preset.labelAr : preset.labelEn}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
