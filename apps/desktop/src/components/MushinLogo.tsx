import React from 'react';

interface MushinLogoProps {
  size?: number;
  className?: string;
}

/**
 * Architectural monochrome Mushin "M" mark — inspired by Swiss-grid minimalism.
 */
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
    {/* Left & right architectural pillars + sculpted precision V-bridge */}
    <path
      d="M4.5 25V7H10.1L16 16.4L21.9 7H27.5V25H22.3V14.7L17.6 22.1H14.4L9.7 14.7V25H4.5Z"
      fill="currentColor"
    />
  </svg>
);
