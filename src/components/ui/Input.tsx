import { type InputHTMLAttributes, forwardRef } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, leftIcon, rightIcon, className = '', id, ...rest }, ref) => {
    const inputId = id ?? label?.toLowerCase().replace(/\s+/g, '-');
    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="label">
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <span
              className="absolute left-4 top-1/2 -translate-y-1/2 flex items-center pointer-events-none"
              style={{ color: 'rgba(var(--ink-rgb),0.3)' }}
            >
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            className={[
              'input-field',
              leftIcon ? 'pl-11' : '',
              rightIcon ? 'pr-11' : '',
              error ? 'has-error' : '',
              className,
            ].join(' ')}
            {...rest}
          />
          {rightIcon && (
            <span
              className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center"
              style={{ color: 'rgba(var(--ink-rgb),0.3)' }}
            >
              {rightIcon}
            </span>
          )}
        </div>
        {error && (
          <p className="text-xs" style={{ color: '#f87171' }}>
            {error}
          </p>
        )}
        {hint && !error && (
          <p className="text-xs" style={{ color: 'rgba(var(--ink-rgb),0.25)' }}>
            {hint}
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
