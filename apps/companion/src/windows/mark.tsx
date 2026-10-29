/** The TibiaRise "R" mark, same drawing as apps/web/public/mark.svg. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true">
      <rect width="36" height="36" rx="11" fill="#8C8DFF" />
      <g transform="translate(7 7) scale(0.9167)">
        <path
          d="M6.5 20.5V4.5h5.8a4 4 0 0 1 0 8H6.5 M11.8 12.5l4.4 8"
          fill="none"
          stroke="#0D0E10"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M19.5 1.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z"
          fill="#0D0E10"
        />
      </g>
    </svg>
  );
}
