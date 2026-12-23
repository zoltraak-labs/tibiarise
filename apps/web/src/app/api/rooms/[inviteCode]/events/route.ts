import { bossTimersRoute } from "@/domains/boss-room/flag";
import * as handler from "./handler";

export const GET = bossTimersRoute(handler.GET);

// The stream closes itself after EVENTS_STREAM_LIFETIME_MS (50s), leaving a
// margin before the platform stops the function. Kept literal: Next.js reads
// route segment config statically.
export const maxDuration = 60;
