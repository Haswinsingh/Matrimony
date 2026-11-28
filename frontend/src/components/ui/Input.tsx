import React from 'react';

interface FieldWrapperProps {
  label: string;
  error?: string;
  hint?: string;
  required?: boolean;
  htmlFor?: string;
  children: React.ReactNode;
}

export const FieldWrapper: React.FC<FieldWrapperProps> = ({
  label,
  error,
  hint,
  required,
  htmlFor,
  children,
}) => (
  <div className="space-y-1.5">
    <label
      htmlFor={htmlFor}
      className="block text-sm font-medium text-charcoal dark:text-stone-200"
    >
      {label}
      {required && <span className="text-maroon-700 dark:text-gold-400 ml-1">*</span>}
    </label>
    {children}
    {hint && !error && <p className="text-xs text-charcoal-light dark:text-stone-400">{hint}</p>}
    {error && (
      <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
        {error}
      </p>
    )}
  </div>
);

const controlBase =
  'w-full rounded-xl border border-stone-300 dark:border-stone-700 bg-white dark:bg-stone-900 px-3.5 py-2.5 text-sm text-charcoal dark:text-stone-100 placeholder:text-stone-400 focus:border-maroon-700 focus:outline-none focus:ring-2 focus:ring-maroon-700/20 disabled:opacity-60 transition';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export const FormInput = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, required, id, className = '', ...props }, ref) => {
    const inputId = id || props.name;
    return (
      <FieldWrapper label={label} error={error} hint={hint} required={required} htmlFor={inputId}>
        <input ref={ref} id={inputId} className={`${controlBase} ${className}`} {...props} />
      </FieldWrapper>
    );
  }
);
FormInput.displayName = 'FormInput';

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}

export const FormSelect = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, hint, required, id, className = '', children, ...props }, ref) => {
    const selectId = id || props.name;
    return (
      <FieldWrapper label={label} error={error} hint={hint} required={required} htmlFor={selectId}>
        <select ref={ref} id={selectId} className={`${controlBase} ${className}`} {...props}>
          {children}
        </select>
      </FieldWrapper>
    );
  }
);
FormSelect.displayName = 'FormSelect';

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  hint?: string;
}

export const FormTextarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, hint, required, id, className = '', ...props }, ref) => {
    const textareaId = id || props.name;
    return (
      <FieldWrapper label={label} error={error} hint={hint} required={required} htmlFor={textareaId}>
        <textarea ref={ref} id={textareaId} className={`${controlBase} ${className}`} {...props} />
      </FieldWrapper>
    );
  }
);
FormTextarea.displayName = 'FormTextarea';
