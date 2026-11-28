import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  goldAccent?: boolean;
}

export const Card: React.FC<CardProps> = ({ children, className = '', goldAccent = false }) => {
  return (
    <div
      className={`rounded-2xl bg-white dark:bg-stone-900 border ${
        goldAccent
          ? 'border-gold-400/50 shadow-gold'
          : 'border-stone-200/80 dark:border-stone-800 shadow-card'
      } ${className}`}
    >
      {children}
    </div>
  );
};
