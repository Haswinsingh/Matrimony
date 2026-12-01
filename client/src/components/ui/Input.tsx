import { Eye, EyeOff } from 'lucide-react';
import { forwardRef, useId, useState, type InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, className = '', id, type = 'text', ...rest },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const isPassword = type === 'password';
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-medium text-[#25212A]">
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          ref={ref}
          type={isPassword && showPassword ? 'text' : type}
          aria-invalid={Boolean(error)}
          className={`w-full px-3.5 py-2.5 rounded-[13px] glass-input text-sm text-[#25212A] placeholder:text-[#77717D]/70 focus:outline-none ${
            isPassword ? 'pr-10' : ''
          } ${error ? 'border-red-500/80 ring-1 ring-red-400/40' : ''} ${className}`}
          {...rest}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute inset-y-0 right-2.5 flex items-center text-[#77717D] hover:text-[#8B2452] transition-colors cursor-pointer"
          >
            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-600 font-medium">
          {error}
        </p>
      )}
    </div>
  );
});
