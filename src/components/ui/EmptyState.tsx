import type { ReactNode } from 'react';
import { Button } from './Button';

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  ctaLabel?: string;
  onCta?: () => void;
}

export function EmptyState({ icon, title, description, ctaLabel, onCta }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      {icon && (
        <div
          className="mb-4 w-16 h-16 rounded-2xl flex items-center justify-center"
          style={{
            background: 'var(--surface-2)',
            border: '1px solid var(--border)',
            color: 'var(--text-3)',
          }}
        >
          {icon}
        </div>
      )}
      <p className="text-base font-bold" style={{ color: 'var(--text)' }}>{title}</p>
      {description && (
        <p className="mt-1.5 text-sm max-w-xs" style={{ color: 'var(--text-2)' }}>
          {description}
        </p>
      )}
      {ctaLabel && onCta && (
        <Button size="md" className="mt-5" onClick={onCta}>
          {ctaLabel}
        </Button>
      )}
    </div>
  );
}
