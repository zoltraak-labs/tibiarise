export interface Charm {
  id: string;
  name: string;
  type: "Damage" | "Utility" | "Critical";
  element?: "Ice" | "Energy" | "Earth" | "Fire" | "Death" | "Holy" | "Physical";
  description: string;
  image: string;
}

export const CHARMS: Charm[] = [
  {
    id: "carnage",
    name: "Carnage",
    type: "Damage",
    element: "Physical",
    description: "Charms.carnage",
    image: "/assets/charms/Carnage_Icon.gif",
  },
  {
    id: "curse",
    name: "Curse",
    type: "Damage",
    element: "Death",
    description: "Charms.curse",
    image: "/assets/charms/Curse_Icon.gif",
  },
  {
    id: "divineWrath",
    name: "Divine Wrath",
    type: "Damage",
    element: "Holy",
    description: "Charms.divineWrath",
    image: "/assets/charms/Divine_Wrath_Icon.gif",
  },
  {
    id: "dodge",
    name: "Dodge",
    type: "Utility",
    description: "Charms.dodge",
    image: "/assets/charms/Dodge_Icon.gif",
  },
  {
    id: "enflame",
    name: "Enflame",
    type: "Damage",
    element: "Fire",
    description: "Charms.enflame",
    image: "/assets/charms/Enflame_Icon.gif",
  },
  {
    id: "freeze",
    name: "Freeze",
    type: "Damage",
    element: "Ice",
    description: "Charms.freeze",
    image: "/assets/charms/Freeze_Icon.gif",
  },
  {
    id: "lowBlow",
    name: "Low Blow",
    type: "Critical",
    description: "Charms.lowBlow",
    image: "/assets/charms/Low_Blow_Icon.gif",
  },
  {
    id: "overpower",
    name: "Overpower",
    type: "Damage",
    description: "Charms.overpower",
    image: "/assets/charms/Overpower_Icon.gif",
  },
  {
    id: "overflux",
    name: "Overflux",
    type: "Damage",
    description: "Charms.overflux",
    image: "/assets/charms/Overflux_Icon.gif",
  },
  {
    id: "parry",
    name: "Parry",
    type: "Utility",
    description: "Charms.parry",
    image: "/assets/charms/Parry_Icon.gif",
  },
  {
    id: "poison",
    name: "Poison",
    type: "Damage",
    element: "Earth",
    description: "Charms.poison",
    image: "/assets/charms/Poison_Icon.gif",
  },
  {
    id: "savageBlow",
    name: "Savage Blow",
    type: "Critical",
    description: "Charms.savageBlow",
    image: "/assets/charms/Savage_Blow_Icon.gif",
  },
  {
    id: "wound",
    name: "Wound",
    type: "Damage",
    element: "Physical",
    description: "Charms.wound",
    image: "/assets/charms/Wound_Icon.gif",
  },
  {
    id: "zap",
    name: "Zap",
    type: "Damage",
    element: "Energy",
    description: "Charms.zap",
    image: "/assets/charms/Zap_Icon.gif",
  },
];
