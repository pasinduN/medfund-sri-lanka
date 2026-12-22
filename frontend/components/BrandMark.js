// MedFund's mark: a heartbeat line ending in a green dot, on the brand blue.
// Same drawing as the app icons in public/icons, so the site and the installed app match.
export default function BrandMark({ size = 32, className = "brand-mark" }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="mf-mark-blue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1f76a8" />
          <stop offset="1" stopColor="#145884" />
        </linearGradient>
      </defs>
      <rect width="100" height="100" rx="23" fill="url(#mf-mark-blue)" />
      <polyline
        points="20,51 39,51 46.5,31 55.5,69 62,51 80,51"
        fill="none"
        stroke="#fff"
        strokeWidth="7.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="80" cy="51" r="6.2" fill="#219a6f" stroke="#fff" strokeWidth="3.4" />
    </svg>
  );
}