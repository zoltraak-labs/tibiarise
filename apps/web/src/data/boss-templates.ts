export interface PredefinedMechanic {
  name: string;
  intervalSeconds: number;
  voiceAlert: string;
  preAlertSeconds: number;
}

export interface PredefinedBoss {
  id: string;
  name: string;
  description: string;
  mechanics: PredefinedMechanic[];
}

export const PREDEFINED_BOSSES: PredefinedBoss[] = [
  {
    id: "bakragore",
    name: "Bakragore (Rotten Blood)",
    description: "Rotten Blood final boss. Highly coordination-heavy stepping phases and soul cleanses.",
    mechanics: [
      {
        name: "Stepping Tiles (Pisos)",
        intervalSeconds: 60,
        voiceAlert: "bosses.bakragore.stepping_tiles",
        preAlertSeconds: 5,
      },
      {
        name: "Soul Feast (Banquete)",
        intervalSeconds: 150,
        voiceAlert: "bosses.bakragore.soul_feast",
        preAlertSeconds: 7,
      },
      {
        name: "Phase Check (Pools)",
        intervalSeconds: 180,
        voiceAlert: "bosses.bakragore.pools",
        preAlertSeconds: 5,
      }
    ]
  },
  {
    id: "goshinar",
    name: "Goshinar (Soul War)",
    description: "Soul War final boss. Coordinate soul matching, cage trapping, and enrage timings.",
    mechanics: [
      {
        name: "Soul Shift (Cores)",
        intervalSeconds: 90,
        voiceAlert: "bosses.goshinar.soul_shift",
        preAlertSeconds: 6,
      },
      {
        name: "Trap Spawns (Gaiolas)",
        intervalSeconds: 180,
        voiceAlert: "bosses.goshinar.trap_spawns",
        preAlertSeconds: 5,
      },
      {
        name: "Enrage Reset",
        intervalSeconds: 300,
        voiceAlert: "bosses.goshinar.enrage_reset",
        preAlertSeconds: 10,
      }
    ]
  },
  {
    id: "king-zelos",
    name: "King Zelos (Grave Danger)",
    description: "Grave Danger final boss. Precise coordinate checks for pillar activation and damage absorption reflection phases.",
    mechanics: [
      {
        name: "Pillar Trigger (Pilares)",
        intervalSeconds: 45,
        voiceAlert: "bosses.king_zelos.pillar_trigger",
        preAlertSeconds: 3,
      },
      {
        name: "Reflect Alert (Reflect)",
        intervalSeconds: 120,
        voiceAlert: "bosses.king_zelos.reflect_alert",
        preAlertSeconds: 5,
      }
    ]
  },
  {
    id: "alptramum",
    name: "Alptramum (Soul War)",
    description: "Soul War boss. Teleports characters to mirror dimensions and triggers massive visual fear zones.",
    mechanics: [
      {
        name: "Teleport mirror (Espelho)",
        intervalSeconds: 75,
        voiceAlert: "bosses.alptramum.teleport_mirror",
        preAlertSeconds: 5,
      },
      {
        name: "Fear Gaze (Olhar)",
        intervalSeconds: 150,
        voiceAlert: "bosses.alptramum.fear_gaze",
        preAlertSeconds: 5,
      }
    ]
  }
];
