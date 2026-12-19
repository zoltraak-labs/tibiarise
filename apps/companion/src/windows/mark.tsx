/**
 * The TibiaRise symbol for the dark companion windows: two paper squares on
 * the ground and one stepped up in light indigo. Same drawing as
 * packages/ui Logo (tone "dark") and apps/web/public/mark.svg.
 */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="1 1 14 14" aria-hidden="true">
      <rect x="1" y="9" width="6" height="6" fill="#f2f2ef" />
      <rect x="9" y="9" width="6" height="6" fill="#f2f2ef" />
      <rect x="9" y="1" width="6" height="6" fill="#8c8dff" />
    </svg>
  );
}
