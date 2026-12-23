import { bossTimersRoute } from "@/domains/boss-room/flag";
import * as handler from "./handler";

export const DELETE = bossTimersRoute(handler.DELETE);
export const PATCH = bossTimersRoute(handler.PATCH);
export const POST = bossTimersRoute(handler.POST);
