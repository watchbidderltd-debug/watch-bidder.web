import React from 'react';

export function Card({
  title,
  icon: Icon,
  children,
  className = '',
}: {
  title?: string;
  icon?: React.ElementType;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`bg-white border border-neutral-7 rounded-xl p-4 sm:p-5 ${className}`}
    >
      {title && (
        <div className="flex items-center gap-2 mb-3">
          {Icon && <Icon size={16} className="text-primary" />}
          <h3 className="text-sm font-bold text-black tracking-wide uppercase">
            {title}
          </h3>
        </div>
      )}
      {children}
    </div>
  );
}
