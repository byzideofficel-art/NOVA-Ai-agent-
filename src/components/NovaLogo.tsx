import React from 'react';

interface NovaLogoProps {
  size?: 'sm' | 'md' | 'lg';
}

export const NovaLogo: React.FC<NovaLogoProps> = ({ size = 'md' }) => {
  const iconDim = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-11 h-11' : 'w-8 h-8';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg';

  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        className={`${iconDim} shrink-0`}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="novaMarkGrad" x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="55%" stopColor="#6366F1" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
        <rect x="2" y="2" width="60" height="60" rx="16" fill="#0B1328" stroke="#1E293B" strokeWidth="2" />
        <path
          d="M32 11L49 21V43L32 53L15 43V21L32 11Z"
          stroke="url(#novaMarkGrad)"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M23 41V23L41 41V23"
          stroke="url(#novaMarkGrad)"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <span className={`font-display font-bold tracking-tight text-white ${textSize}`}>
        NOVA <span className="text-blue-400">AI</span>
      </span>
    </span>
  );
};
