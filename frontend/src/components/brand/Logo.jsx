/**
 * Buildora brand marks.
 *
 *  <Wordmark />  — full logo: "Buildora." (bold geometric, orange full stop)
 *  <LogoMark />  — short / dynamic identity: "B." in a rounded tile (favicon, tight spaces)
 *
 * Brand colours: ink #1c1b18, safety orange #f97316.
 */

const INK = '#1c1b18';
const ORANGE = '#f97316';

const SIZES = {
  sm: 'text-lg',
  md: 'text-[22px]',
  lg: 'text-3xl',
  xl: 'text-5xl',
};

export function Wordmark({ size = 'md', inverted = false, className = '' }) {
  return (
    <span
      className={`font-outfit font-extrabold leading-none select-none ${SIZES[size] ?? size} ${className}`}
      style={{ letterSpacing: '-0.045em', color: inverted ? '#ffffff' : INK }}
    >
      Buildora<span style={{ color: ORANGE }}>.</span>
    </span>
  );
}

/** "B." mark. Drawn as geometry (not text) so it renders identically everywhere, incl. the favicon. */
export function LogoMark({ size = 28, inverted = false, className = '', title = 'Buildora' }) {
  const tile = inverted ? '#ffffff' : INK;
  const letter = inverted ? INK : '#ffffff';
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      role="img"
      aria-label={title}
      className={className}
    >
      <rect width="32" height="32" rx="8" fill={tile} />
      <path
        d="M9.5 7.5V24.5M9.5 7.5H15.75a4.25 4.25 0 0 1 0 8.5H9.5M9.5 16H16.75a4.25 4.25 0 0 1 0 8.5H9.5"
        fill="none"
        stroke={letter}
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="25" cy="23.4" r="2.3" fill={ORANGE} />
    </svg>
  );
}

/** Mark + wordmark lock-up, collapsing to just the mark on small screens. */
export function Logo({ size = 'md', className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark size={size === 'sm' ? 22 : 26} className="sm:hidden" />
      <Wordmark size={size} className="hidden sm:inline" />
    </span>
  );
}
