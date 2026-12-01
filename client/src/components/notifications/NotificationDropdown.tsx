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
    <div className="absolute right-0 mt-2 w-80 glass-panel text-[#25212A] rounded-[22px] z-50 overflow-hidden">
      <div className="px-4 py-3 bg-white/55 border-b border-white/70 flex items-center justify-between">
        <span className="font-serif font-bold text-sm text-[#8B2452]">
          {t('dash.nav.notifications')}
        </span>
        <Link
          to="/dashboard/notifications"
          onClick={onClose}
          className="text-xs font-semibold text-[#8B2452] hover:underline"
        >
          {t('notif.viewAll')}
        </Link>
      </div>

      {items.length === 0 ? (
        <p className="p-4 text-xs text-[#77717D] text-center">{t('notif.empty')}</p>
      ) : (
        <div className="max-h-72 overflow-y-auto divide-y divide-white/60">
          {items.slice(0, 5).map((item) => (
            <div
              key={item.id}
              className={`p-3.5 text-xs space-y-1 ${
                item.isRead ? 'bg-transparent' : 'bg-[#8B2452]/5'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold text-[#25212A]">{item.title}</p>
                {!item.isRead && (
                  <button
                    type="button"
                    onClick={() => onMarkRead(item.id)}
                    aria-label={t('notif.markRead')}
                    className="p-1 rounded-lg hover:bg-[#8B2452]/10 text-[#8B2452] cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <p className="text-[#77717D]">{item.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
