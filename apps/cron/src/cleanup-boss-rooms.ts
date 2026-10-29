import { prisma } from "@tibiarise/database";
import "dotenv/config";

// Configuration
const ROOM_IDLE_HOURS = 24; // Rooms with no action and no one connected for this long are deleted
// The web app ignores participants after 30s without a heartbeat. Rows are
// kept a little longer so a tab that slept briefly can resume its seat.
const PARTICIPANT_EXPIRY_MINUTES = 10;

export async function cleanupBossRooms(): Promise<{
  success: boolean;
  message: string;
  roomsDeleted: number;
  participantsDeleted: number;
  executionTime: number;
}> {
  console.log("Starting cleanupBossRooms job");
  const startTime = Date.now();

  try {
    const roomCutoff = new Date(Date.now() - ROOM_IDLE_HOURS * 60 * 60 * 1000);
    const participantCutoff = new Date(
      Date.now() - PARTICIPANT_EXPIRY_MINUTES * 60 * 1000,
    );

    // Idle: no host action (updatedAt) and no heartbeat since the cutoff.
    // Mechanics and participants cascade with the room.
    const rooms = await prisma.bossRoom.deleteMany({
      where: {
        updatedAt: { lt: roomCutoff },
        participants: { none: { lastSeenAt: { gte: roomCutoff } } },
      },
    });

    const participants = await prisma.bossRoomParticipant.deleteMany({
      where: { lastSeenAt: { lt: participantCutoff } },
    });

    const executionTime = (Date.now() - startTime) / 1000;
    const message = `Deleted ${rooms.count} idle boss rooms and ${participants.count} expired participants in ${executionTime.toFixed(2)}s`;

    console.log(message);

    return {
      success: true,
      message,
      roomsDeleted: rooms.count,
      participantsDeleted: participants.count,
      executionTime,
    };
  } catch (error) {
    const executionTime = (Date.now() - startTime) / 1000;
    const errorMessage = error instanceof Error ? error.message : String(error);

    console.error("Cleanup boss rooms job failed:", errorMessage);

    return {
      success: false,
      message: `Failed to clean up boss rooms: ${errorMessage}`,
      roomsDeleted: 0,
      participantsDeleted: 0,
      executionTime,
    };
  }
}

// Run standalone
if (require.main === module) {
  cleanupBossRooms()
    .then((result) => {
      console.log("Job completed:", result);
      process.exit(result.success ? 0 : 1);
    })
    .catch((error) => {
      console.error("Job failed:", error);
      process.exit(1);
    })
    .finally(() => {
      prisma.$disconnect();
    });
}
