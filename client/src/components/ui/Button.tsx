import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  children: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-gradient-to-r from-[#8B2452] to-[#A63366] hover:from-[#6D193F] hover:to-[#8B2452] text-white shadow-[0_6px_20px_rgba(139,36,82,0.24)] border border-white/20',
  secondary:
    'bg-gradient-to-r from-[#D9A441] to-[#E6B85C] hover:from-[#C28E2C] hover:to-[#D9A441] text-[#25212A] font-semibold shadow-[0_6px_20px_rgba(217,164,65,0.28)] border border-white/40',
  outline:
    'border border-[#8B2452]/35 text-[#8B2452] bg-white/55 backdrop-blur-md hover:bg-white/85 hover:border-[#8B2452]/60 shadow-xs',
  ghost:
    'text-[#25212A] hover:bg-white/60 backdrop-blur-sm bg-transparent border border-transparent',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-3.5 py-2 text-xs rounded-[12px]',
  md: 'px-4 py-2.5 text-sm rounded-[14px]',
  lg: 'px-6 py-3 text-base rounded-[16px]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center gap-2 font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#D9A441] focus:ring-offset-1 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer active:scale-[0.99] ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
