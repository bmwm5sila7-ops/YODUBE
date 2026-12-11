import React from 'react';

interface YoudubeLogoProps {
  className?: string;
}

export const YoudubeLogo: React.FC<YoudubeLogoProps> = ({ className = '' }) => {
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none ${className}`}>
      <svg
        width="30"
        height="24"
        viewBox="0 0 36 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="1" y="1" width="34" height="26" rx="7.5" fill="#F25C05" />
        <path
          d="M14.5 8.8C14.5 8.15 15.22 7.76 15.77 8.1L24.2 13.3C24.72 13.62 24.72 14.38 24.2 14.7L15.77 19.9C15.22 20.24 14.5 19.85 14.5 19.2V8.8Z"
          fill="#FFFFFF"
        />
        <rect x="6" y="7" width="3" height="14" rx="1.5" fill="#FFFFFF" fillOpacity="0.92" />
      </svg>
      <span className="font-display text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
        Youdube
      </span>
    </span>
  );
};
