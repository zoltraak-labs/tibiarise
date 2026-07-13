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
