interface BarChartProps {
  data: { label: string; value: number }[];
  maxValue?: number;
  height?: string;
}

export function BarChart({ data, maxValue, height = '200px' }: BarChartProps) {
  const max = maxValue || Math.max(...data.map(d => d.value), 1);

  return (
    <div style={{ height, display: 'flex', alignItems: 'flex-end', gap: '12px', paddingBottom: '20px' }}>
      {data.map((item, i) => {
        const percentage = (item.value / max) * 100;
        return (
          <div key={i} className="flex-1 flex flex-col items-center gap-2">
            <div
              className="w-full rounded-t-lg transition-all hover:opacity-80 cursor-pointer"
              style={{
                height: `${Math.max(percentage, 3)}%`,
                background: `hsl(${190 + i * 20}, 70%, 50%)`,
              }}
              title={`${item.label}: ${item.value}`}
            />
            <span className="text-xs text-white/60 text-center truncate w-full">{item.label}</span>
            <span className="text-xs font-bold" style={{ color: `hsl(${190 + i * 20}, 70%, 50%)` }}>
              {item.value}
            </span>
          </div>
        );
      })}
    </div>
  );
}
