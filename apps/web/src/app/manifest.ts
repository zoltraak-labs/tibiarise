import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "TibiaRise - Tibia Companion & Analytics",
    short_name: "TibiaRise",
    description:
      "Seu companheiro definitivo para Tibia: analisador de hunts, calculadora de loot split, progresso de personagens e ferramentas diárias.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["window-controls-overlay", "standalone", "minimal-ui"],
    background_color: "#0d0e10",
    theme_color: "#0d0e10",
    orientation: "portrait-primary",
    lang: "pt",
    categories: ["games", "utilities", "entertainment"],
    icons: [
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-maskable-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "maskable",
      },
      {
        src: "/icons/icon-maskable-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "Loot Split",
        short_name: "Loot Split",
        description:
          "Calculadora e divisor de loot e supply para hunts em party",
        url: "/tools/loot-split",
        icons: [{ src: "/icons/icon-192x192.png", sizes: "192x192" }],
      },
      {
        name: "Boss Companion",
        short_name: "Bosses",
        description: "Rastreador de bosses e cooldowns em grupo",
        url: "/tools/boss-companion",
        icons: [{ src: "/icons/icon-192x192.png", sizes: "192x192" }],
      },
      {
        name: "Simulador de EXP",
        short_name: "EXP Simulator",
        description:
          "Calcule tempo e experiência necessária para o próximo nível",
        url: "/tools/experience-simulator",
        icons: [{ src: "/icons/icon-192x192.png", sizes: "192x192" }],
      },
    ],
    prefer_related_applications: false,
  };
}
