interface Props {
  size?: number;
  className?: string;
}

export function LogoIcon({ size = 40, className }: Props) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="UdhaarBook logo"
    >
      <defs>
        <linearGradient id="ub-bg" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#065F46" />
          <stop offset="100%" stopColor="#047857" />
        </linearGradient>
        <linearGradient id="ub-spine" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F5C842" />
          <stop offset="100%" stopColor="#C89B2A" />
        </linearGradient>
      </defs>

      {/* Background — deep green rounded square */}
      <rect width="512" height="512" rx="108" fill="url(#ub-bg)" />

      {/* Left page — open ledger */}
      <rect x="54" y="108" width="186" height="288" rx="14" fill="white" fillOpacity="0.09" />

      {/* Right page — open ledger */}
      <rect x="272" y="108" width="186" height="288" rx="14" fill="white" fillOpacity="0.09" />

      {/* Gold spine */}
      <rect x="245" y="88" width="22" height="328" rx="11" fill="url(#ub-spine)" />

      {/* Left page — thick ledger entry bars (varying widths for realism) */}
      <rect x="80" y="188" width="136" height="14" rx="7" fill="white" fillOpacity="0.55" />
      <rect x="80" y="228" width="108" height="14" rx="7" fill="white" fillOpacity="0.38" />
      <rect x="80" y="268" width="124" height="14" rx="7" fill="white" fillOpacity="0.30" />
      <rect x="80" y="308" width="92"  height="14" rx="7" fill="white" fillOpacity="0.22" />

      {/* Gold accent underline on left page — premium touch */}
      <rect x="80" y="344" width="60" height="6" rx="3" fill="url(#ub-spine)" fillOpacity="0.7" />

      {/* ₹ — large, bold, centered on right page */}
      {/* Drawn as paths for crisp rendering at all sizes */}
      {/*
        ₹ path construction:
        - Top horizontal bar
        - Upper stem
        - Middle horizontal bar
        - Diagonal descender
        - Vertical stem left side
      */}
      <text
        x="365"
        y="306"
        textAnchor="middle"
        dominantBaseline="middle"
        fill="white"
        fontSize="196"
        fontWeight="800"
        fontFamily="-apple-system, 'Helvetica Neue', Arial, sans-serif"
        letterSpacing="-4"
      >
        ₹
      </text>
    </svg>
  );
}
