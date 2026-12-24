import React from 'react';
import { WifiOff } from 'lucide-react';
import { Language } from '../types/erp';
import { t } from '../utils/formatters';
import { useOnlineStatus } from '../hooks/usePWAInstall';

interface OfflineIndicatorProps {
  lang: Language;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ lang }) => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 lg:bottom-4 start-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg no-print"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>{t(lang, 'بدون اتصال — يتم عرض البيانات المحفوظة', 'Offline — showing cached data')}</span>
    </div>
  );
};
