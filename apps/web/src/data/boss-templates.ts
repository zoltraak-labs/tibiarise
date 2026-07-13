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
    name: "bosses.bakragore.name",
    description: "bosses.bakragore.description",
    mechanics: [
      {
        name: "bosses.bakragore.mech_stepping_tiles",
        intervalSeconds: 60,
        voiceAlert: "bosses.bakragore.stepping_tiles",
        preAlertSeconds: 5,
      },
      {
        name: "bosses.bakragore.mech_soul_feast",
        intervalSeconds: 150,
        voiceAlert: "bosses.bakragore.soul_feast",
        preAlertSeconds: 7,
      },
      {
        name: "bosses.bakragore.mech_pools",
        intervalSeconds: 180,
        voiceAlert: "bosses.bakragore.pools",
        preAlertSeconds: 5,
      },
    ],
  },
  {
    id: "goshinar",
    name: "bosses.goshinar.name",
    description: "bosses.goshinar.description",
    mechanics: [
      {
        name: "bosses.goshinar.mech_soul_shift",
        intervalSeconds: 90,
        voiceAlert: "bosses.goshinar.soul_shift",
        preAlertSeconds: 6,
      },
      {
        name: "bosses.goshinar.mech_trap_spawns",
        intervalSeconds: 180,
        voiceAlert: "bosses.goshinar.trap_spawns",
        preAlertSeconds: 5,
      },
      {
        name: "bosses.goshinar.mech_enrage_reset",
        intervalSeconds: 300,
        voiceAlert: "bosses.goshinar.enrage_reset",
        preAlertSeconds: 10,
      },
    ],
  },
  {
    id: "king-zelos",
    name: "bosses.king_zelos.name",
    description: "bosses.king_zelos.description",
    mechanics: [
      {
        name: "bosses.king_zelos.mech_pillar_trigger",
        intervalSeconds: 45,
        voiceAlert: "bosses.king_zelos.pillar_trigger",
        preAlertSeconds: 3,
      },
      {
        name: "bosses.king_zelos.mech_reflect_alert",
        intervalSeconds: 120,
        voiceAlert: "bosses.king_zelos.reflect_alert",
        preAlertSeconds: 5,
      },
    ],
  },
  {
    id: "alptramum",
    name: "bosses.alptramum.name",
    description: "bosses.alptramum.description",
    mechanics: [
      {
        name: "bosses.alptramum.mech_teleport_mirror",
        intervalSeconds: 75,
        voiceAlert: "bosses.alptramum.teleport_mirror",
        preAlertSeconds: 5,
      },
      {
        name: "bosses.alptramum.mech_fear_gaze",
        intervalSeconds: 150,
        voiceAlert: "bosses.alptramum.fear_gaze",
        preAlertSeconds: 5,
      },
    ],
  },
];
