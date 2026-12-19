import { ProfileFrame, VocationAvatar } from "@tibiarise/ui";
import type { SocialCharacter } from "@/services/social/types";

/** Framed avatar of a character in lists and cards. */
export function CharacterAvatar({
  character,
  size = 40,
}: {
  character: Pick<SocialCharacter, "name" | "vocation" | "tier" | "avatarUrl">;
  size?: number;
}) {
  return (
    <ProfileFrame tier={character.tier} size={size}>
      <VocationAvatar
        vocation={character.vocation}
        name={character.name}
        photoUrl={character.avatarUrl}
        size="fill"
      />
    </ProfileFrame>
  );
}
