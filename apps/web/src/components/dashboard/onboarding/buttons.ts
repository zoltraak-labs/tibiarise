const BASE =
  "inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-full px-5 text-[14px] transition-[filter,background-color] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

export const PRIMARY_BUTTON = `${BASE} bg-brand font-semibold text-[#0d0e10] hover:brightness-105`;

export const SECONDARY_BUTTON = `${BASE} bg-paper-3 text-ink hover:bg-paper-4`;

/** On a paper-3 or brand-tint row, where a paper-3 fill would vanish. */
export const RAISED_BUTTON = `${BASE} bg-paper-2 text-ink shadow-[var(--shadow)] hover:bg-paper-4`;

export const TEXT_BUTTON = `${BASE} px-3 text-ink-2 hover:bg-paper-3 hover:text-ink`;
