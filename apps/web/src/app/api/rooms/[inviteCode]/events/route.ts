export { GET } from "./handler";

// The stream closes itself after EVENTS_STREAM_LIFETIME_MS (50s), leaving a
// margin before the platform stops the function. Kept literal: Next.js reads
// route segment config statically.
export const maxDuration = 60;
