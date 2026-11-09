/**
 * Party Live: who in a party is connected, from the companion's heartbeats.
 *
 * A member is online when one of their paired devices sent a heartbeat
 * recently AND reported being logged in as that member's character. The
 * character name comes from the Tibia window title, never from the screen.
 */

/**
 * A heartbeat older than this counts as gone. The app sends one when the
 * character changes and a keepalive every 5 s, so three missed keepalives
 * mean the app or the network is gone.
 */
export const PRESENCE_GRACE_MS = 15_000;

export type DevicePresence = {
  userId: string;
  presenceAt: Date | null;
  presenceCharacter: string | null;
};

export type PartyMemberRow = {
  userId: string;
  character: { name: string };
};

export type MemberStatus = "online" | "offline" | "noCompanion";

export type MemberPresence = {
  name: string;
  status: MemberStatus;
  /** The reader's own character. A player does not need an alert for it. */
  self: boolean;
};

function sameName(a: string, b: string) {
  return a.localeCompare(b, undefined, { sensitivity: "accent" }) === 0;
}

export function memberStatus(
  member: PartyMemberRow,
  devices: DevicePresence[],
  now: number,
): MemberStatus {
  const own = devices.filter((device) => device.userId === member.userId);
  if (!own.some((device) => device.presenceAt)) return "noCompanion";
  const online = own.some(
    (device) =>
      device.presenceAt !== null &&
      now - device.presenceAt.getTime() <= PRESENCE_GRACE_MS &&
      device.presenceCharacter !== null &&
      sameName(device.presenceCharacter, member.character.name),
  );
  return online ? "online" : "offline";
}

export function partyPresence(
  members: PartyMemberRow[],
  devices: DevicePresence[],
  readerUserId: string,
  now: number,
): MemberPresence[] {
  return members.map((member) => ({
    name: member.character.name,
    status: memberStatus(member, devices, now),
    self: member.userId === readerUserId,
  }));
}
