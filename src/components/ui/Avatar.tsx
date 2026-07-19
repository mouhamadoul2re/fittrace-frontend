interface AvatarProps {
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  src?: string;
  className?: string;
}

const sizeMap = {
  sm:  { outer: 'w-8 h-8',   text: 'text-[11px]' },
  md:  { outer: 'w-10 h-10', text: 'text-sm' },
  lg:  { outer: 'w-16 h-16', text: 'text-lg' },
  xl:  { outer: 'w-20 h-20', text: 'text-xl' },
};

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

// Hash name to pick a gradient from accent/violet palette
function getGradient(name: string): string {
  const gradients = [
    'from-[#22d3ee] to-[#0ea5e9]',
    'from-[#22d3ee] to-[#a78bfa]',
    'from-[#a78bfa] to-[#ec4899]',
    'from-[#4ade80] to-[#22d3ee]',
    'from-[#fb923c] to-[#f87171]',
    'from-[#0ea5e9] to-[#a78bfa]',
  ];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return gradients[Math.abs(hash) % gradients.length];
}

export function Avatar({ name, size = 'md', src, className = '' }: AvatarProps) {
  const sz = sizeMap[size];
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className={`${sz.outer} rounded-full object-cover flex-shrink-0 ${className}`}
      />
    );
  }
  return (
    <div
      className={[
        'rounded-full flex items-center justify-center font-bold text-white flex-shrink-0',
        `bg-gradient-to-br ${getGradient(name)}`,
        sz.outer,
        sz.text,
        className,
      ].join(' ')}
    >
      {getInitials(name)}
    </div>
  );
}
