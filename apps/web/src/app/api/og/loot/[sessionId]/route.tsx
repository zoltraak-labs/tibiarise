import { ImageResponse } from "next/og";
import {
  prepareMappedHuntSessions,
  type StoredPlayerMappings,
} from "@/domains/party-tracking/player-mapping";
import { prisma } from "@/lib/db";
import { getCharacterProfile } from "@/services/character/get-character-profile";
import { buildOverlayPayload } from "@/services/overlay/overlay-data";
import type { BadgeTier } from "@/utils/calculate-badges";
import { loadAlloFonts as loadShareFonts } from "../../_lib/fonts";
import {
  alpha,
  BRAND,
  DISPLAY,
  GOLD,
  INK,
  MUTED,
  resolveShareLocale,
  SHARE_HEIGHT,
  SHARE_WIDTH,
  ShareCanvas,
  ShareFrame,
  type ShareLocale,
  ShareLogo,
  shareDate,
  shareNumber,
} from "../../_lib/share-card";

const LABELS: Record<
  ShareLocale,
  {
    chip: string;
    each: string;
    balanceOnly: string;
    loot: string;
    supplies: string;
    balance: string;
  }
> = {
  pt: {
    chip: "Divisão de loot",
    each: "gp pra cada",
    balanceOnly: "gp de saldo",
    loot: "Loot",
    supplies: "Supplies",
    balance: "Saldo",
  },
  en: {
    chip: "Loot split",
    each: "gp each",
    balanceOnly: "gp balance",
    loot: "Loot",
    supplies: "Supplies",
    balance: "Balance",
  },
  es: {
    chip: "Reparto de loot",
    each: "gp para cada uno",
    balanceOnly: "gp de balance",
    loot: "Loot",
    supplies: "Supplies",
    balance: "Balance",
  },
  pl: {
    chip: "Podział lootu",
    each: "gp na osobę",
    balanceOnly: "gp bilansu",
    loot: "Loot",
    supplies: "Supplies",
    balance: "Bilans",
  },
};

const MAX_MEMBERS = 4;

/** 125 minutes → "2h 05m". */
function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = String(minutes % 60).padStart(2, "0");
  return hours > 0 ? `${hours}h ${rest}m` : `${minutes % 60}m`;
}

type Member = {
  name: string;
  vocation: string | null;
  tier: BadgeTier;
};

/**
 * Party members get their vocation and frame from the character profile;
 * guests in the log (not in the party) show their initial and no frame.
 */
async function resolveMembers(
  names: string[],
  partyCharacters: { name: string; vocation: string | null }[],
): Promise<Member[]> {
  const byName = new Map(
    partyCharacters.map((character) => [
      character.name.toLocaleLowerCase(),
      character,
    ]),
  );
  return Promise.all(
    names.slice(0, MAX_MEMBERS).map(async (name) => {
      const character = byName.get(name.toLocaleLowerCase());
      if (!character) return { name, vocation: null, tier: "none" as const };
      const profile = await getCharacterProfile(character.name).catch(
        () => null,
      );
      if (!profile) {
        return { name, vocation: character.vocation, tier: "none" as const };
      }
      const payload = buildOverlayPayload(profile);
      return { name, vocation: payload.vocation, tier: payload.frameTier };
    }),
  );
}

/**
 * 1200×630 loot-split card (spec §6, ShareLoot artboard): place, date,
 * duration, the share per player, loot, supplies, balance and members.
 *
 * The public Loot Split tool keeps nothing on the server, so the persisted
 * entity is a party HuntSession. Only sessions of public, active parties are
 * served; those numbers are already on the party's public page.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ sessionId: string }> },
) {
  const { sessionId } = await params;
  const locale = resolveShareLocale(request);
  const [session, fonts] = await Promise.all([
    prisma.huntSession.findFirst({
      where: {
        id: sessionId,
        party: { isPublic: true, isActive: true, slug: { not: null } },
      },
      select: {
        huntName: true,
        huntDate: true,
        duration: true,
        loot: true,
        supplies: true,
        balance: true,
        rawSessionData: true,
        playerMappings: true,
        party: {
          select: {
            members: {
              select: {
                characterId: true,
                character: {
                  select: { name: true, vocation: true, formerNames: true },
                },
              },
            },
          },
        },
      },
    }),
    loadShareFonts(),
  ]);
  if (!session) {
    return new Response("Not found", { status: 404 });
  }

  const l = LABELS[locale];
  const prepared = prepareMappedHuntSessions(
    [
      {
        rawSessionData: session.rawSessionData ?? null,
        playerMappings:
          (session.playerMappings as StoredPlayerMappings | null) ?? null,
      },
    ],
    session.party.members.map((member) => ({
      characterId: member.characterId,
      name: member.character.name,
      formerNames: member.character.formerNames,
    })),
  ).sessions[0];
  const players = prepared?.players ?? [];
  const perPlayer = players.length ? prepared.transfersData.profitEach : null;
  const members = await resolveMembers(
    players.map((player) => player.name),
    session.party.members.map((member) => member.character),
  );

  const loot = Number(session.loot);
  const supplies = Number(session.supplies);
  const balance = Number(session.balance);
  const headline = perPlayer ?? balance;
  const meta = [
    session.huntName.trim(),
    shareDate(session.huntDate, locale, false),
    session.duration ? formatDuration(session.duration) : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const signed = (value: number) =>
    `${value < 0 ? "−" : ""}${shareNumber(Math.abs(value), locale)}`;

  return new ImageResponse(
    <ShareCanvas
      glow={`radial-gradient(70% 100% at 100% 100%, ${alpha(GOLD, 0.22)}, ${alpha(GOLD, 0)} 60%), radial-gradient(60% 90% at 0% 0%, ${alpha(BRAND, 0.2)}, ${alpha(BRAND, 0)} 55%)`}
      gridAt="80% 80%"
      gridAlpha={0.05}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <ShareLogo />
        <div
          style={{
            display: "flex",
            fontSize: 18,
            padding: "8px 18px",
            borderRadius: 999,
            background: alpha(GOLD, 0.16),
            color: GOLD,
          }}
        >
          {l.chip}
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column" }}>
        <div style={{ display: "flex", fontSize: 26, color: MUTED }}>
          {meta}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "baseline",
            gap: 20,
            marginTop: 4,
          }}
        >
          <span
            style={{
              ...DISPLAY,
              fontSize: 132,
              fontWeight: 600,
              letterSpacing: "-0.03em",
              lineHeight: 0.95,
            }}
          >
            {signed(headline)}
          </span>
          <span style={{ fontSize: 30, color: MUTED }}>
            {perPlayer === null ? l.balanceOnly : l.each}
          </span>
        </div>
        <div
          style={{
            display: "flex",
            gap: 28,
            marginTop: 14,
            fontSize: 22,
            color: MUTED,
          }}
        >
          {[
            { label: l.loot, value: signed(loot), color: INK },
            { label: l.supplies, value: signed(-supplies), color: INK },
            { label: l.balance, value: signed(balance), color: GOLD },
          ].map((item) => (
            <span key={item.label} style={{ display: "flex", gap: 8 }}>
              {item.label}
              <span style={{ color: item.color, fontWeight: 600 }}>
                {item.value}
              </span>
            </span>
          ))}
        </div>
      </div>

      {members.length > 0 ? (
        <div style={{ display: "flex", gap: 12 }}>
          {members.map((member) => (
            <div
              key={member.name}
              style={{
                flex: 1,
                display: "flex",
                alignItems: "center",
                gap: 14,
                background: "rgba(255,255,255,0.06)",
                borderRadius: 24,
                padding: "14px 18px",
                minWidth: 0,
              }}
            >
              <ShareFrame
                tier={member.tier}
                vocation={member.vocation}
                name={member.name}
                size={56}
              />
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  minWidth: 0,
                }}
              >
                <span style={{ fontSize: 22, fontWeight: 600 }}>
                  {member.name}
                </span>
                {member.vocation && (
                  <span style={{ fontSize: 17, color: MUTED }}>
                    {member.vocation}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div style={{ display: "flex" }} />
      )}
    </ShareCanvas>,
    {
      width: SHARE_WIDTH,
      height: SHARE_HEIGHT,
      fonts: fonts.length ? fonts : undefined,
      headers: {
        // s-maxage lets the Vercel CDN keep the image; max-age alone only reaches
        // browsers, so every crawler fetch rendered the PNG again.
        "Cache-Control":
          "public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400",
      },
    },
  );
}
