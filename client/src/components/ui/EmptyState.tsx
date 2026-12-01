import { Inbox } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface EmptyStateProps {
  title?: string;
  description?: string;
}

export function EmptyState({ title, description }: EmptyStateProps) {
  const { t } = useTranslation();
  return (
    <div className="glass-card rounded-[24px] p-10 text-center space-y-3">
      <div className="w-12 h-12 rounded-2xl bg-[#8B2452]/10 text-[#8B2452] flex items-center justify-center mx-auto">
        <Inbox className="w-6 h-6" />
      </div>
      <h3 className="text-lg font-serif font-bold text-[#25212A]">
        {title ?? t('common.emptyTitle')}
      </h3>
      <p className="text-sm text-[#77717D] max-w-md mx-auto leading-relaxed">
        {description ?? t('common.emptyDescription')}
      </p>
    </div>
  );
}
