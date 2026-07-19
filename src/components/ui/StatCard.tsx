import type { ReactNode } from 'react';

interface StatCardProps {
  icon: ReactNode;
  label: string;
  value: string | number;
  trend?: { value: number; label?: string };
  iconBg?: string;
  loading?: boolean;
  iconColor?: string;
}

export function StatCard({ icon, label, value, trend, iconBg, loading }: StatCardProps) {
  return (
    <div className="glass-card p-5 flex flex-col gap-3" style={{ minHeight: '120px' }}>
      <div className="flex items-start justify-between">
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ background: iconBg ?? 'rgba(34,211,238,0.12)', color: '#22d3ee' }}
        >
          {icon}
        </div>
        {trend !== undefined && (
          <span
            className="text-xs font-bold px-2 py-0.5 rounded-full"
            style={{
              background: trend.value >= 0 ? 'rgba(74,222,128,0.1)' : 'rgba(248,113,113,0.1)',
              color: trend.value >= 0 ? '#4ade80' : '#f87171',
            }}
          >
            {trend.value >= 0 ? '+' : ''}{trend.value}%
          </span>
        )}
      </div>
      <div>
        <span className="label">{label}</span>
        {loading ? (
          <div className="h-8 w-20 skeleton rounded-lg mt-1" />
        ) : (
          <p className="kpi-num mt-0.5" style={{ fontSize: '34px', letterSpacing: '-1px', color: 'var(--text)' }}>
            {value}
          </p>
        )}
      </div>
    </div>
  );
}
