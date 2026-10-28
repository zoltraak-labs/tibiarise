// SSE Client Registry for real-time room synchronization in Next.js Serverless Edge / Node environments
const globalForRooms = globalThis as unknown as {
  sseClients?: Record<string, Set<ReadableStreamDefaultController>>;
};

if (!globalForRooms.sseClients) {
  globalForRooms.sseClients = {};
}

export const sseClients = globalForRooms.sseClients;

export function broadcastToRoom(
  inviteCode: string,
  eventName: string,
  data: any,
) {
  const clients = sseClients[inviteCode];
  if (!clients || clients.size === 0) return;

  const encoder = new TextEncoder();
  const payload = encoder.encode(
    `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`,
  );

  for (const client of clients) {
    try {
      client.enqueue(payload);
    } catch (_err) {
      // Client connection broken, remove it
      clients.delete(client);
    }
  }
}

/** Someone connected to a boss room, as shown in "Na sala". */
export interface RoomParticipant {
  id: string;
  name: string;
  audio: boolean;
}

const globalForPresence = globalThis as unknown as {
  roomPresence?: Record<string, Map<string, RoomParticipant>>;
};

if (!globalForPresence.roomPresence) {
  globalForPresence.roomPresence = {};
}

const roomPresence = globalForPresence.roomPresence;

/** Random client id generated in the browser; never personal data. */
export const PARTICIPANT_ID_PATTERN = /^[A-Za-z0-9-]{8,64}$/;
export const PARTICIPANT_NAME_MAX = 30;

export function listParticipants(inviteCode: string): RoomParticipant[] {
  return [...(roomPresence[inviteCode]?.values() ?? [])];
}

export function broadcastPresence(inviteCode: string) {
  broadcastToRoom(inviteCode, "room-presence", listParticipants(inviteCode));
}

/** Adds or updates a participant and tells the room. */
export function upsertParticipant(
  inviteCode: string,
  participant: { id: string } & Partial<Omit<RoomParticipant, "id">>,
) {
  if (!roomPresence[inviteCode]) roomPresence[inviteCode] = new Map();
  const room = roomPresence[inviteCode];
  const current = room.get(participant.id);
  room.set(participant.id, {
    id: participant.id,
    name: (participant.name ?? current?.name ?? "")
      .trim()
      .slice(0, PARTICIPANT_NAME_MAX),
    audio: participant.audio ?? current?.audio ?? false,
  });
  broadcastPresence(inviteCode);
}

export function removeParticipant(inviteCode: string, id: string) {
  const room = roomPresence[inviteCode];
  if (!room?.delete(id)) return;
  if (room.size === 0) delete roomPresence[inviteCode];
  broadcastPresence(inviteCode);
}
