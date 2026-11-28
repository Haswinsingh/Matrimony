import React from 'react';
import { AlertTriangle, Info, Loader2, SearchX } from 'lucide-react';

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="flex flex-col items-center justify-center py-12 text-center">
    <Loader2 className="h-8 w-8 animate-spin text-maroon-700 dark:text-gold-400" />
    <p className="mt-3 text-sm text-charcoal-muted dark:text-stone-400">{label}</p>
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-700 bg-warm-cream/40 dark:bg-stone-900/40 p-10 text-center">
    <SearchX className="mx-auto h-10 w-10 text-maroon-700/60 dark:text-gold-400/70" />
    <h3 className="mt-3 text-base font-semibold text-charcoal dark:text-stone-100">{title}</h3>
    {description && (
      <p className="mt-1 text-sm text-charcoal-muted dark:text-stone-400 max-w-md mx-auto">
        {description}
      </p>
    )}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ErrorState: React.FC<{
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}> = ({ message, onRetry, retryLabel = 'Retry' }) => (
  <div
    role="alert"
    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/40 dark:border-red-900 p-4 text-sm text-red-800 dark:text-red-200"
  >
    <div className="flex items-start gap-3">
      <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-stone-900 px-3 py-1 text-xs font-semibold text-red-800 dark:text-red-200 hover:bg-red-100 dark:hover:bg-red-900/40"
      >
        {retryLabel}
      </button>
    )}
  </div>
);

export const SampleDataBanner: React.FC<{ message: string }> = ({ message }) => (
  <div className="flex items-start gap-3 rounded-xl border border-gold-300 bg-gold-50/90 dark:bg-gold-700/15 dark:border-gold-600/40 px-4 py-3 text-xs sm:text-sm text-charcoal dark:text-gold-200">
    <Info className="h-4 w-4 shrink-0 mt-0.5 text-gold-700 dark:text-gold-300" />
    <span>{message}</span>
  </div>
);
