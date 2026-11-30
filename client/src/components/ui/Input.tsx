import { forwardRef, useId, type InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, className = '', id, ...rest },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;

  return (
    <div className="space-y-1">
      <label htmlFor={inputId} className="block text-sm font-medium text-[#221F1F]">
        {label}
      </label>
      <input
        id={inputId}
        ref={ref}
        aria-invalid={Boolean(error)}
        className={`w-full px-3.5 py-2.5 rounded-lg border bg-white text-sm text-[#221F1F] placeholder:text-stone-400 transition-colors focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60 focus:border-[#6B1D2F] ${
          error ? 'border-red-500' : 'border-stone-300'
        } ${className}`}
        {...rest}
      />
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
});
