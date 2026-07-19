type BadgeVariant =
  | 'active'
  | 'expired'
  | 'suspended'
  | 'pending'
  | 'cancelled'
  | 'pending_validation'
  | 'success'
  | 'warning'
  | 'danger'
  | 'default';

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
}

const variantStyles: Record<BadgeVariant, React.CSSProperties> = {
  active: {
    background: 'rgba(74,222,128,0.1)',
    color: '#4ade80',
    border: '1px solid rgba(74,222,128,0.2)',
  },
  success: {
    background: 'rgba(74,222,128,0.1)',
    color: '#4ade80',
    border: '1px solid rgba(74,222,128,0.2)',
  },
  expired: {
    background: 'rgba(248,113,113,0.1)',
    color: '#f87171',
    border: '1px solid rgba(248,113,113,0.2)',
  },
  danger: {
    background: 'rgba(248,113,113,0.1)',
    color: '#f87171',
    border: '1px solid rgba(248,113,113,0.2)',
  },
  suspended: {
    background: 'rgba(251,146,60,0.1)',
    color: '#fb923c',
    border: '1px solid rgba(251,146,60,0.2)',
  },
  warning: {
    background: 'rgba(251,146,60,0.1)',
    color: '#fb923c',
    border: '1px solid rgba(251,146,60,0.2)',
  },
  pending: {
    background: 'rgba(34,211,238,0.1)',
    color: '#22d3ee',
    border: '1px solid rgba(34,211,238,0.2)',
  },
  pending_validation: {
    background: 'rgba(167,139,250,0.1)',
    color: '#a78bfa',
    border: '1px solid rgba(167,139,250,0.2)',
  },
  cancelled: {
    background: 'rgba(var(--ink-rgb),0.05)',
    color: 'rgba(var(--ink-rgb),0.4)',
    border: '1px solid rgba(var(--ink-rgb),0.08)',
  },
  default: {
    background: 'rgba(var(--ink-rgb),0.05)',
    color: 'rgba(var(--ink-rgb),0.4)',
    border: '1px solid rgba(var(--ink-rgb),0.08)',
  },
};

export function Badge({ variant = 'default', children, className = '' }: BadgeProps) {
  return (
    <span
      style={{
        ...variantStyles[variant],
        display: 'inline-flex',
        alignItems: 'center',
        padding: '2px 10px',
        borderRadius: '9999px',
        fontSize: '11px',
        fontWeight: 700,
        letterSpacing: '0.3px',
      }}
      className={className}
    >
      {children}
    </span>
  );
}

export function statusVariant(status: string): BadgeVariant {
  const map: Record<string, BadgeVariant> = {
    ACTIVE: 'active',
    EXPIRED: 'expired',
    SUSPENDED: 'suspended',
    PENDING: 'pending',
    PENDING_VALIDATION: 'pending_validation',
    LEAVE_REQUESTED: 'pending_validation',
    CANCELLED: 'cancelled',
    COMPLETED: 'active',
    FAILED: 'danger',
    REFUNDED: 'warning',
    DELETED: 'danger',
  };
  return map[status.toUpperCase()] ?? 'default';
}
