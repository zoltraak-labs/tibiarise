export interface Charm {
  id: string;
  name: string;
  type: "Damage" | "Utility" | "Critical";
  element?: "Ice" | "Energy" | "Earth" | "Fire" | "Death" | "Holy" | "Physical";
  description: string;
  image: string;
  color: string;
}

export const CHARMS: Charm[] = [
  {
    id: "carnage",
    name: "Carnage",
    type: "Damage",
    element: "Physical",
    description: "Charms.carnage",
    image: "/assets/charms/Carnage_Icon.gif",
    color: "#A05040",
  },
  {
    id: "curse",
    name: "Curse",
    type: "Damage",
    element: "Death",
    description: "Charms.curse",
    image: "/assets/charms/Curse_Icon.gif",
    color: "#7A6090",
  },
  {
    id: "divineWrath",
    name: "Divine Wrath",
    type: "Damage",
    element: "Holy",
    description: "Charms.divineWrath",
    image: "/assets/charms/Divine_Wrath_Icon.gif",
    color: "#C4A040",
  },
  {
    id: "dodge",
    name: "Dodge",
    type: "Utility",
    description: "Charms.dodge",
    image: "/assets/charms/Dodge_Icon.gif",
    color: "#4A6741",
  },
  {
    id: "enflame",
    name: "Enflame",
    type: "Damage",
    element: "Fire",
    description: "Charms.enflame",
    image: "/assets/charms/Enflame_Icon.gif",
    color: "#B05A30",
  },
  {
    id: "freeze",
    name: "Freeze",
    type: "Damage",
    element: "Ice",
    description: "Charms.freeze",
    image: "/assets/charms/Freeze_Icon.gif",
    color: "#4A80A0",
  },
  {
    id: "lowBlow",
    name: "Low Blow",
    type: "Critical",
    description: "Charms.lowBlow",
    image: "/assets/charms/Low_Blow_Icon.gif",
    color: "#A05040",
  },
  {
    id: "overpower",
    name: "Overpower",
    type: "Damage",
    description: "Charms.overpower",
    image: "/assets/charms/Overpower_Icon.gif",
    color: "#7A6090",
  },
  {
    id: "overflux",
    name: "Overflux",
    type: "Damage",
    description: "Charms.overflux",
    image: "/assets/charms/Overflux_Icon.gif",
    color: "#4A6741",
  },
  {
    id: "parry",
    name: "Parry",
    type: "Utility",
    description: "Charms.parry",
    image: "/assets/charms/Parry_Icon.gif",
    color: "#6080A0",
  },
  {
    id: "poison",
    name: "Poison",
    type: "Damage",
    element: "Earth",
    description: "Charms.poison",
    image: "/assets/charms/Poison_Icon.gif",
    color: "#5A7A40",
  },
  {
    id: "savageBlow",
    name: "Savage Blow",
    type: "Critical",
    description: "Charms.savageBlow",
    image: "/assets/charms/Savage_Blow_Icon.gif",
    color: "#A05040",
  },
  {
    id: "wound",
    name: "Wound",
    type: "Damage",
    element: "Physical",
    description: "Charms.wound",
    image: "/assets/charms/Wound_Icon.gif",
    color: "#904040",
  },
  {
    id: "zap",
    name: "Zap",
    type: "Damage",
    element: "Energy",
    description: "Charms.zap",
    image: "/assets/charms/Zap_Icon.gif",
    color: "#8090C0",
  },
];
