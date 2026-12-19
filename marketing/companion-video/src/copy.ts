export type Lang = "pt" | "en";

export const COPY = {
  pt: {
    intro: ["Você joga.", "O tibiarise conta."],
    chores: [
      "Copiar o log da hunt",
      "Anotar cada achievement",
      "Avisar o level up na live",
    ],
    punchline: "Tudo à mão. Toda vez.",
    pairingCaption: "Instale, digite o código e pronto.",
    pairing: {
      heading: "Conecte à sua conta",
      body: "No site, abra Minha conta › Companion e digite este código.",
      waiting: "Aguardando confirmação",
      connected: "Conectado",
      pageBody: "Digite o código que aparece no app.",
      label: "Código",
      confirm: "Confirmar",
      nav: ["Perfil", "Profit", "Party", "Companion"],
    },
    loopCaption:
      "Cada level, boss e achievement vira linha do tempo no perfil e alerta na live.",
    loop: {
      timeline: "Linha do tempo",
      older: ["Boss · Ferumbras", "Bestiary · Demon", "Level up · 1368"],
      olderTime: ["20:02", "19:47", "ontem"],
      alert: "Subiu de level!",
      overlay: "Overlay da live · OBS",
    },
    clipboardCaption:
      "Copiou o Hunt Analyser?\nEle salva na party ou no seu profit.",
    clipboard: {
      title: "Salvar no profit?",
      balance: "1.228.200",
      character: "Personagem",
      later: "Agora não",
      save: "Salvar",
    },
    trust: "Nunca toca no cliente do Tibia.",
    trustSmall: "Só lê os screenshots que o jogo já salva.",
    cta: "Baixe grátis para Windows",
    url: "tibiarise.app/companion",
  },
  en: {
    intro: ["You play.", "tibiarise keeps score."],
    chores: [
      "Copy the hunt log",
      "Write down every achievement",
      "Announce the level up on stream",
    ],
    punchline: "By hand. Every time.",
    pairingCaption: "Install it, type the code, done.",
    pairing: {
      heading: "Connect your account",
      body: "On the site, open My account › Companion and type this code.",
      waiting: "Waiting for confirmation",
      connected: "Connected",
      pageBody: "Type the code shown in the app.",
      label: "Code",
      confirm: "Confirm",
      nav: ["Profile", "Profit", "Party", "Companion"],
    },
    loopCaption:
      "Every level, boss and achievement lands on your profile and on stream.",
    loop: {
      timeline: "Timeline",
      older: ["Boss · Ferumbras", "Bestiary · Demon", "Level up · 1368"],
      olderTime: ["20:02", "19:47", "yesterday"],
      alert: "Level up!",
      overlay: "Stream overlay · OBS",
    },
    clipboardCaption:
      "Copied the Hunt Analyser?\nIt saves to your party or your profit.",
    clipboard: {
      title: "Save to profit?",
      balance: "1,228,200",
      character: "Character",
      later: "Not now",
      save: "Save",
    },
    trust: "Never touches the Tibia client.",
    trustSmall: "It only reads the screenshots the game already saves.",
    cta: "Free download for Windows",
    url: "tibiarise.app/companion",
  },
} as const;

export type Copy = (typeof COPY)[Lang];
