import React from 'react';

interface MushinLogoProps {
  size?: number;
  className?: string;
}

export const MushinLogo: React.FC<MushinLogoProps> = ({ size = 18, className = '' }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M23.5 9.8A10 10 0 1 0 24.8 20.4"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <circle cx="16" cy="16" r="2.6" fill="currentColor" />
    <circle cx="25.2" cy="15.2" r="1.7" fill="var(--accent)" />
  </svg>
);
