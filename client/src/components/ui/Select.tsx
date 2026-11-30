import { forwardRef, useId, type SelectHTMLAttributes } from 'react';

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: SelectOption[];
  error?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, options, error, className = '', id, ...rest },
  ref,
) {
  const generatedId = useId();
  const selectId = id ?? generatedId;

  return (
    <div className="space-y-1">
      <label htmlFor={selectId} className="block text-sm font-medium text-[#221F1F]">
        {label}
      </label>
      <select
        id={selectId}
        ref={ref}
        aria-invalid={Boolean(error)}
        className={`w-full px-3.5 py-2.5 rounded-lg border bg-white text-sm text-[#221F1F] transition-colors focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/60 focus:border-[#6B1D2F] ${
          error ? 'border-red-500' : 'border-stone-300'
        } ${className}`}
        {...rest}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
});
