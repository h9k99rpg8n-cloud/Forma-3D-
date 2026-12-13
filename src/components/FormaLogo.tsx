export function FormaLogo({size = 38}: {size?: number}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="64" height="64" rx="16" fill="#141926" />
      <rect
        x="0.75"
        y="0.75"
        width="62.5"
        height="62.5"
        rx="15.25"
        stroke="rgba(255,255,255,0.1)"
        strokeWidth="1.5"
      />
      <polygon points="32,12 50,22.4 32,32.8 14,22.4" fill="#60A5FA" />
      <polygon points="14,22.4 32,32.8 32,52 14,41.6" fill="#2563EB" />
      <polygon points="50,22.4 50,41.6 32,52 32,32.8" fill="#1D4ED8" />
      <polyline
        points="14,22.4 32,32.8 50,22.4"
        stroke="#BFDBFE"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <line
        x1="32"
        y1="32.8"
        x2="32"
        y2="52"
        stroke="#BFDBFE"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
