import React from 'react';

type BadgeVariant = 'maroon' | 'gold' | 'green' | 'amber' | 'red' | 'neutral';

const styles: Record<BadgeVariant, string> = {
  maroon: 'bg-maroon-50 text-maroon-700 border-maroon-200 dark:bg-maroon-900/40 dark:text-maroon-200 dark:border-maroon-800',
  gold: 'bg-gold-50 text-gold-700 border-gold-300 dark:bg-gold-700/20 dark:text-gold-300 dark:border-gold-600/40',
  green: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800',
  amber: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800',
  red: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950 dark:text-red-300 dark:border-red-800',
  neutral: 'bg-stone-100 text-stone-700 border-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700',
};

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}> = ({ children, variant = 'neutral', className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[variant]} ${className}`}
  >
    {children}
  </span>
);
