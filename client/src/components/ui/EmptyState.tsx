import { Inbox } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface EmptyStateProps {
  title?: string;
  description?: string;
}

export function EmptyState({ title, description }: EmptyStateProps) {
  const { t } = useTranslation();
  return (
    <div className="bg-white rounded-2xl border border-[#D4AF37]/30 p-10 text-center space-y-3">
      <Inbox className="w-10 h-10 text-[#6B1D2F]/60 mx-auto" />
      <h3 className="text-lg font-serif font-semibold text-[#221F1F]">
        {title ?? t('common.emptyTitle')}
      </h3>
      <p className="text-sm text-[#221F1F]/70 max-w-md mx-auto">
        {description ?? t('common.emptyDescription')}
      </p>
    </div>
  );
}
