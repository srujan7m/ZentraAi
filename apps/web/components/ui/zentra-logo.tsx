import React from 'react';

export const ZentraLogo = ({ className = "h-8 w-8" }: { className?: string }) => {
  return (
    <svg
      className={className}
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="zentra-gradient" x1="0" y1="0" x2="100" y2="100">
          <stop offset="0%" stopColor="currentColor" stopOpacity="1" />
          <stop offset="100%" stopColor="#818cf8" stopOpacity="1" />
        </linearGradient>
      </defs>

      {/* Outer Hexagon Ring */}
      <path
        d="M50 5 L88.97 27.5 V72.5 L50 95 L11.03 72.5 V27.5 L50 5Z"
        stroke="url(#zentra-gradient)"
        strokeWidth="8"
        strokeLinejoin="round"
        fill="none"
      />

      {/* Inner Z-like trace or Core */}
      <path
        d="M35 35 L65 35 L35 65 L65 65"
        stroke="url(#zentra-gradient)"
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Connecting nodes */}
      <circle cx="50" cy="5" r="5" fill="currentColor" />
      <circle cx="88.97" cy="27.5" r="5" fill="currentColor" />
      <circle cx="88.97" cy="72.5" r="5" fill="currentColor" />
      <circle cx="50" cy="95" r="5" fill="currentColor" />
      <circle cx="11.03" cy="72.5" r="5" fill="currentColor" />
      <circle cx="11.03" cy="27.5" r="5" fill="currentColor" />
    </svg>
  );
};
