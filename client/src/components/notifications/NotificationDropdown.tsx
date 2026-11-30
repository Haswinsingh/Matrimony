import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export interface NotificationItem {
  id: string;
  type: string;
  category: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

interface NotificationDropdownProps {
  items: NotificationItem[];
  onMarkRead: (id: string) => void;
  onClose: () => void;
}

export function NotificationDropdown({
  items,
  onMarkRead,
  onClose,
}: NotificationDropdownProps) {
  const { t } = useTranslation();

  return (
    <div className="absolute right-0 mt-2 w-80 bg-white text-[#221F1F] rounded-2xl shadow-xl border border-[#D4AF37]/40 z-50 overflow-hidden">
      <div className="px-4 py-3 bg-[#FAF6F0] border-b border-[#D4AF37]/30 flex items-center justify-between">
        <span className="font-serif font-bold text-sm text-[#6B1D2F]">
          {t('dash.nav.notifications')}
        </span>
        <Link
          to="/dashboard/notifications"
          onClick={onClose}
          className="text-xs font-semibold text-[#6B1D2F] hover:underline"
        >
          {t('notif.viewAll')}
        </Link>
      </div>

      {items.length === 0 ? (
        <p className="p-4 text-xs text-stone-500 text-center">{t('notif.empty')}</p>
      ) : (
        <div className="max-h-72 overflow-y-auto divide-y divide-stone-100">
          {items.slice(0, 5).map((item) => (
            <div
              key={item.id}
              className={`p-3 text-xs space-y-1 ${item.isRead ? 'bg-white' : 'bg-[#FAF6F0]/70'}`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-[#221F1F]">{item.title}</p>
                {!item.isRead && (
                  <button
                    type="button"
                    onClick={() => onMarkRead(item.id)}
                    aria-label={t('notif.markRead')}
                    className="p-1 rounded hover:bg-[#6B1D2F]/10 text-[#6B1D2F] cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-stone-600">{item.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
