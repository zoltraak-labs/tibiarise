import { bossTimersRoute } from "@/domains/boss-room/flag";
import * as handler from "./handler";

export const POST = bossTimersRoute(handler.POST);
