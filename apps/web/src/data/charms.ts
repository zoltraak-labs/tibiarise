export interface Charm {
  name: string;
  type: "Damage" | "Utility" | "Critical";
  element?: "Ice" | "Energy" | "Earth" | "Fire" | "Death" | "Holy" | "Physical";
  description: string;
  image: string;
}

export const CHARMS: Charm[] = [
  {
    name: "Carnage",
    type: "Damage",
    element: "Physical",
    description: "Charms.carnage",
    image: "/assets/charms/Carnage_Icon.gif",
  },
  {
    name: "Curse",
    type: "Damage",
    element: "Death",
    description: "Charms.curse",
    image: "/assets/charms/Curse_Icon.gif",
  },
  {
    name: "Divine Wrath",
    type: "Damage",
    element: "Holy",
    description: "Charms.divineWrath",
    image: "/assets/charms/Divine_Wrath_Icon.gif",
  },
  {
    name: "Dodge",
    type: "Utility",
    description: "Charms.dodge",
    image: "/assets/charms/Dodge_Icon.gif",
  },
  {
    name: "Enflame",
    type: "Damage",
    element: "Fire",
    description: "Charms.enflame",
    image: "/assets/charms/Enflame_Icon.gif",
  },
  {
    name: "Freeze",
    type: "Damage",
    element: "Ice",
    description: "Charms.freeze",
    image: "/assets/charms/Freeze_Icon.gif",
  },
  {
    name: "Low Blow",
    type: "Critical",
    description: "Charms.lowBlow",
    image: "/assets/charms/Low_Blow_Icon.gif",
  },
  {
    name: "Overpower",
    type: "Damage",
    description: "Charms.overpower",
    image: "/assets/charms/Overpower_Icon.gif",
  },
  {
    name: "Overflux",
    type: "Damage",
    description: "Charms.overflux",
    image: "/assets/charms/Overflux_Icon.gif",
  },
  {
    name: "Parry",
    type: "Utility",
    description: "Charms.parry",
    image: "/assets/charms/Parry_Icon.gif",
  },
  {
    name: "Poison",
    type: "Damage",
    element: "Earth",
    description: "Charms.poison",
    image: "/assets/charms/Poison_Icon.gif",
  },
  {
    name: "Savage Blow",
    type: "Critical",
    description: "Charms.savageBlow",
    image: "/assets/charms/Savage_Blow_Icon.gif",
  },
  {
    name: "Wound",
    type: "Damage",
    element: "Physical",
    description: "Charms.wound",
    image: "/assets/charms/Wound_Icon.gif",
  },
  {
    name: "Zap",
    type: "Damage",
    element: "Energy",
    description: "Charms.zap",
    image: "/assets/charms/Zap_Icon.gif",
  },
];
