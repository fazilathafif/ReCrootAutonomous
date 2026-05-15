interface LogoProps {
  iconSize?: number;
  showText?: boolean;
  textClass?: string;
  /** 'dark' = lighter text for use on dark/coloured backgrounds */
  variant?: 'default' | 'dark';
}

/* Brand colours */
const TEAL = '#1a5272';
const GREEN = '#5aab35';

export function LogoIcon({ size = 32 }: { size?: number }) {
  /* Scale factor: design is 44 wide × 56 tall */
  const w = size * (44 / 56);
  const h = size;
  return (
    <svg
      width={w}
      height={h}
      viewBox="0 0 44 56"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Outer ring */}
      <circle cx="22" cy="18" r="15" stroke={TEAL} strokeWidth="2.4" />
      {/* Person head */}
      <circle cx="22" cy="11" r="5" fill={GREEN} />
      {/* Person shoulders */}
      <path
        d="M13 23 Q13 18.5 22 18.5 Q31 18.5 31 23 L31 26 Q22 30 13 26 Z"
        fill={GREEN}
      />
      {/* Stem */}
      <line x1="22" y1="33" x2="22" y2="39" stroke={TEAL} strokeWidth="2" strokeLinecap="round" />
      {/* Root laterals */}
      <path d="M22 39 Q18 39.5 13.5 38.5" stroke={TEAL} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M22 39 Q26 39.5 30.5 38.5" stroke={TEAL} strokeWidth="1.8" strokeLinecap="round" />
      {/* Left secondary roots */}
      <path d="M16 38.8 Q13 40.5 11 43.5" stroke={TEAL} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M14 38.4 Q11.5 41.5 10 45" stroke={TEAL} strokeWidth="1.1" strokeLinecap="round" />
      {/* Right secondary roots */}
      <path d="M28 38.8 Q31 40.5 33 43.5" stroke={TEAL} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M30 38.4 Q32.5 41.5 34 45" stroke={TEAL} strokeWidth="1.1" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ iconSize = 32, showText = true, textClass = '', variant = 'default' }: LogoProps) {
  const recColor  = variant === 'dark' ? '#93c5fd' : TEAL;
  const rootColor = variant === 'dark' ? '#86efac'  : GREEN;

  return (
    <div className="flex items-center gap-2.5">
      <LogoIcon size={iconSize} />
      {showText && (
        <span className={`text-lg font-bold tracking-tight leading-none ${textClass}`}>
          <span style={{ color: recColor }}>Rec</span>
          <span style={{ color: rootColor }}>Root</span>
        </span>
      )}
    </div>
  );
}
