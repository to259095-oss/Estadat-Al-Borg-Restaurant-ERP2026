import React from 'react';
import {
  BarChart3,
  BriefcaseBusiness,
  Menu,
  Package,
  Receipt,
} from 'lucide-react';
import { Language } from '../types/erp';
import { t } from '../utils/formatters';
import type { NavTab } from './Sidebar';

interface MobileBottomNavProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenMenu: () => void;
  lang: Language;
  lowStockCount: number;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onSelectTab,
  onOpenMenu,
  lang,
  lowStockCount,
}) => {
  const tabs: {
    id: NavTab | 'more';
    labelAr: string;
    labelEn: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    {
      id: 'dashboard',
      labelAr: 'لوحة CFO',
      labelEn: 'CFO',
      icon: <BarChart3 className="w-5 h-5" />,
    },
    {
      id: 'cfo_review',
      labelAr: 'المراجعة',
      labelEn: 'Review',
      icon: <BriefcaseBusiness className="w-5 h-5" />,
    },
    {
      id: 'pos',
      labelAr: 'المبيعات',
      labelEn: 'Sales',
      icon: <Receipt className="w-5 h-5" />,
    },
    {
      id: 'inventory',
      labelAr: 'المخزون',
      labelEn: 'Stock',
      icon: <Package className="w-5 h-5" />,
      badge: lowStockCount > 0 ? lowStockCount : undefined,
    },
    {
      id: 'more',
      labelAr: 'القائمة',
      labelEn: 'Menu',
      icon: <Menu className="w-5 h-5" />,
    },
  ];

  const isSecondaryActive =
    activeTab === 'strategy' ||
    activeTab === 'roi_simulator' ||
    activeTab === 'purchases' ||
    activeTab === 'accounting' ||
    activeTab === 'quality';

  return (
    <nav
      aria-label={t(lang, 'التنقل السريع', 'Mobile Bottom Navigation')}
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe no-print"
    >
      <div className="grid grid-cols-5 h-14 items-stretch">
        {tabs.map((item) => {
          const isMore = item.id === 'more';
          const isActive = isMore ? isSecondaryActive : activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (isMore) onOpenMenu();
                else onSelectTab(item.id as NavTab);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center min-h-[44px] px-1 transition-colors cursor-pointer select-none active:scale-[0.96] ${
                isActive
                  ? 'text-teal-700 dark:text-teal-300'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <span className="relative flex items-center justify-center">
                {item.icon}
                {item.badge !== undefined && (
                  <span className="absolute -top-1 -end-2.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-600 text-white font-mono-num text-[9px] font-bold flex items-center justify-center">
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </span>
              <span
                className={`mt-0.5 text-[10px] leading-tight whitespace-nowrap truncate max-w-full ${
                  isActive ? 'font-bold' : 'font-medium'
                }`}
              >
                {lang === 'ar' ? item.labelAr : item.labelEn}
              </span>
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-3 h-0.5 rounded-b-full bg-teal-700 dark:bg-teal-400"
                />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
