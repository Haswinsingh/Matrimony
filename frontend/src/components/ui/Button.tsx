import React from 'react';
import { Loader2 } from 'lucide-react';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-maroon-700 text-white hover:bg-maroon-800 focus-visible:ring-maroon-700 shadow-sm border border-maroon-800',
  secondary:
    'bg-gold-400 text-charcoal hover:bg-gold-300 focus-visible:ring-gold-500 shadow-gold border border-gold-500/40 font-semibold',
  outline:
    'bg-transparent border border-maroon-700/30 text-maroon-700 hover:bg-maroon-50 dark:border-gold-400/40 dark:text-gold-300 dark:hover:bg-stone-800',
  ghost:
    'bg-transparent text-charcoal hover:bg-warm-sand/60 dark:text-stone-200 dark:hover:bg-stone-800',
  danger:
    'bg-red-700 text-white hover:bg-red-800 focus-visible:ring-red-600 border border-red-800',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-lg gap-1.5',
  md: 'px-4 py-2.5 text-sm rounded-xl gap-2',
  lg: 'px-6 py-3 text-base rounded-xl gap-2.5',
};

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  disabled,
  className = '',
  children,
  ...props
}) => {
  return (
    <button
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-55 disabled:cursor-not-allowed ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : leftIcon}
      <span>{children}</span>
    </button>
  );
};
