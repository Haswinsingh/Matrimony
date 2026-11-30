import { AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';

interface ErrorStateProps {
  title?: string;
  description?: string;
  onRetry?: () => void;
}

export function ErrorState({ title, description, onRetry }: ErrorStateProps) {
  const { t } = useTranslation();
  return (
    <div
      role="alert"
      className="bg-white rounded-2xl border border-red-200 p-10 text-center space-y-3"
    >
      <AlertTriangle className="w-10 h-10 text-red-600 mx-auto" />
      <h3 className="text-lg font-serif font-semibold text-[#221F1F]">
        {title ?? t('common.errorTitle')}
      </h3>
      <p className="text-sm text-[#221F1F]/70 max-w-md mx-auto">
        {description ?? t('common.errorDescription')}
      </p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      )}
    </div>
  );
}
