interface SspartLogoProps {
  className?: string;
}

export function SspartLogo({ className = 'w-9 h-9' }: SspartLogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Outer dynamic blue and orange speed ring */}
      <path
        d="M46 11C34 5 18 9 11 21C5 31 7 45 16 52"
        stroke="#1E3A5F"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M16 52C26 59 42 57 50 46C56 38 57 27 53 19"
        stroke="#F59E0B"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {/* Speed lines */}
      <path
        d="M8 26H16M6 33H15M9 40H17M13 46H22"
        stroke="#1E3A5F"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Courier runner silhouette */}
      <circle cx="30" cy="20" r="4.5" fill="#1D6FB8" />
      <path d="M25.5 19.5C26 15.5 33.5 15 35.5 18.5L26 20Z" fill="#1E3A5F" />
      <path
        d="M25 26C25 24.5 26.5 23.5 28.5 23.5H32C34 23.5 35 25 35 27V35H25V26Z"
        fill="#1D6FB8"
      />
      <path
        d="M25 35L21 44M32 35L36 44"
        stroke="#1E3A5F"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      {/* Stacked orange delivery parcels */}
      <rect
        x="36"
        y="25"
        width="14"
        height="12"
        rx="2"
        fill="#F97316"
        stroke="#1E3A5F"
        strokeWidth="2"
      />
      <rect
        x="38"
        y="17"
        width="10"
        height="8"
        rx="1.5"
        fill="#FBBF24"
        stroke="#1E3A5F"
        strokeWidth="2"
      />
    </svg>
  );
}
