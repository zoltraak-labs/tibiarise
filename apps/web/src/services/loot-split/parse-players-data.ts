// The parser lives in @tibiarise/shared so the companion app reads copied
// sessions exactly like the site does.
export {
  type PlayerData,
  parseSessionData,
  type SessionData,
} from "@tibiarise/shared";
