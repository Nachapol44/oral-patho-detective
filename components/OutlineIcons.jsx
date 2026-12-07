// Hand-drawn SVG stand-ins for icons that have no generated asset yet.
// Drawn to match public/icons: dark navy outline (#101a26), flat palette fills.
// Decorative by default (aria-hidden); pass `alt` to give a Thai accessible name.

const OUT = "var(--opd-outline)";

function a11y(alt) {
  return alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true };
}

export function GearIcon({ size = 24, alt, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={style} {...a11y(alt)}>
      <path
        d="M10.02 4.04L10.26 1.54L13.74 1.54L13.98 4.04A8.2 8.2 0 0 1 16.23 4.97L18.16 3.38L20.62 5.84L19.03 7.77A8.2 8.2 0 0 1 19.96 10.02L22.46 10.26L22.46 13.74L19.96 13.98A8.2 8.2 0 0 1 19.03 16.23L20.62 18.16L18.16 20.62L16.23 19.03A8.2 8.2 0 0 1 13.98 19.96L13.74 22.46L10.26 22.46L10.02 19.96A8.2 8.2 0 0 1 7.77 19.03L5.84 20.62L3.38 18.16L4.97 16.23A8.2 8.2 0 0 1 4.04 13.98L1.54 13.74L1.54 10.26L4.04 10.02A8.2 8.2 0 0 1 4.97 7.77L3.38 5.84L5.84 3.38L7.77 4.97A8.2 8.2 0 0 1 10.02 4.04Z"
        fill="var(--opd-purple-l)" stroke={OUT} strokeWidth="1.5" strokeLinejoin="round"
      />
      <path d="M6.2 9.2A6.4 6.4 0 0 1 12 5.6" fill="none" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" opacity="0.7" />
      <circle cx="12" cy="12" r="3.4" fill="#fff" stroke={OUT} strokeWidth="1.5" />
    </svg>
  );
}

export function PenIcon({ size = 24, alt, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={style} {...a11y(alt)}>
      <g transform="rotate(-45 12 12)" strokeLinejoin="round" stroke={OUT} strokeWidth="1.4">
        <path d="M2.2 12L7 8.6V15.4Z" fill="#f6d9b0" />
        <path d="M2.2 12L4 10.7V13.3Z" fill={OUT} />
        <rect x="7" y="8.6" width="10.6" height="6.8" fill="var(--opd-amber)" />
        <path d="M7.6 10.7H17" stroke="#fff" strokeWidth="1" opacity="0.6" />
        <rect x="17.6" y="8.6" width="1.9" height="6.8" fill="#c3d2df" />
        <path d="M19.5 8.6H21a1.4 1.4 0 0 1 1.4 1.4v4a1.4 1.4 0 0 1-1.4 1.4h-1.5Z" fill="var(--opd-coral)" />
      </g>
    </svg>
  );
}
