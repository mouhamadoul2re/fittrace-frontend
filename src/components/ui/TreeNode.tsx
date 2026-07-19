import React, { useState } from 'react';
import { ChevronRight } from 'lucide-react';

interface TreeNodeProps {
  label: string;
  icon?: React.ReactNode;
  children?: React.ReactNode;
  defaultOpen?: boolean;
  level?: number;
}

export function TreeNode({ label, icon, children, defaultOpen = false, level = 0 }: TreeNodeProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const hasChildren = React.Children.count(children) > 0;

  return (
    <div>
      <div
        className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
        style={{ marginLeft: `${level * 16}px` }}
        onClick={() => hasChildren && setIsOpen(!isOpen)}
      >
        {hasChildren ? (
          <ChevronRight
            size={16}
            style={{
              transform: isOpen ? 'rotate(90deg)' : 'rotate(0)',
              transition: 'transform 200ms',
              flexShrink: 0,
            }}
          />
        ) : (
          <div style={{ width: 16 }} />
        )}
        {icon && <span className="flex-shrink-0">{icon}</span>}
        <span className="text-sm font-medium text-white">{label}</span>
      </div>
      {hasChildren && isOpen && (
        <div style={{ opacity: 1, maxHeight: '9999px', overflow: 'visible' }}>
          {children}
        </div>
      )}
    </div>
  );
}
