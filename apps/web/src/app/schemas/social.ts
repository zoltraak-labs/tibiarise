import {
  normalizeHandle,
  SOCIAL_NETWORKS,
  type SocialNetwork,
} from "@tibiarise/shared";
import { z } from "zod";

const handle = (network: SocialNetwork) =>
  z
    .string()
    .max(200)
    .transform((value, ctx) => {
      const clean = normalizeHandle(network, value);
      if (clean === null) {
        ctx.addIssue({ code: "custom", message: "invalid_handle" });
        return z.NEVER;
      }
      return clean;
    });

/** Usernames only. Blank means "not shown"; the site builds the links. */
export const socialLinksSchema = z.object(
  Object.fromEntries(
    SOCIAL_NETWORKS.map((network) => [network, handle(network).optional()]),
  ) as Record<SocialNetwork, z.ZodOptional<ReturnType<typeof handle>>>,
);

export const socialSettingsSchema = z.object({
  followAsCharacterId: z.string().min(1).nullable(),
  links: socialLinksSchema,
  showOtherCharacters: z.boolean(),
  showFollowing: z.boolean(),
  showFollowers: z.boolean(),
  characters: z
    .array(
      z.object({
        id: z.string().min(1),
        showSocialLinks: z.boolean(),
        hiddenFromOwnerList: z.boolean(),
      }),
    )
    .max(50),
});

export const followBodySchema = z.object({
  asCharacterId: z.string().min(1).nullable().optional(),
});
