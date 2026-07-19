import type { HTMLAttributes } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  hover?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  highlight?: boolean;
}

const paddingMap = { none: '', sm: 'p-4', md: 'p-5', lg: 'p-6' };

export function Card({
  children,
  hover = false,
  padding = 'md',
  highlight = false,
  className = '',
  ...rest
}: CardProps) {
  return (
    <div
      className={[
        'glass-card',
        hover ? 'glass-card-hover cursor-pointer' : '',
        paddingMap[padding],
        className,
      ].join(' ')}
      style={
        highlight
          ? { borderColor: 'rgba(34,211,238,0.4)', boxShadow: '0 0 0 1px rgba(34,211,238,0.15), 0 8px 32px rgba(0,0,0,0.5)' }
          : undefined
      }
      {...rest}
    >
      {children}
    </div>
  );
}
