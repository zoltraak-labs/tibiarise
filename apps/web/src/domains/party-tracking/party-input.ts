import { z } from "zod";

// Server Action arguments and route bodies are whatever the client sent: the
// TypeScript signature is not checked at runtime. Every write to a Party or a
// PartyDrop goes through one of these strict schemas, and callers copy the
// parsed fields one by one into Prisma instead of spreading them, so a client
// can never reach partyId, relations or nested writes.

const MAX_BIGINT = BigInt("9223372036854775807");

export const PARTY_NAME_MAX_LENGTH = 100;
export const PARTY_DESCRIPTION_MAX_LENGTH = 500;
export const PARTY_MIN_MEMBERS = 2;
export const PARTY_MAX_MEMBERS = 10;

const partyName = z.string().trim().min(1).max(PARTY_NAME_MAX_LENGTH);
const partyDescription = z.string().trim().max(PARTY_DESCRIPTION_MAX_LENGTH);

export const createPartySchema = z
  .object({
    name: partyName,
    description: partyDescription.optional(),
    characterId: z.string().min(1),
  })
  .strict();

export const updatePartySchema = z
  .object({
    name: partyName.optional(),
    description: partyDescription.nullable().optional(),
    maxMembers: z
      .number()
      .int()
      .min(PARTY_MIN_MEMBERS)
      .max(PARTY_MAX_MEMBERS)
      .optional(),
  })
  .strict();

export type UpdatePartyInput = z.infer<typeof updatePartySchema>;

/** Only the parsed fields that were actually sent, ready for prisma.party.update. */
export function partyUpdateData(input: UpdatePartyInput) {
  return {
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.description !== undefined
      ? { description: input.description || null }
      : {}),
    ...(input.maxMembers !== undefined ? { maxMembers: input.maxMembers } : {}),
  };
}

const dropValueSchema = z
  .union([z.string(), z.number().int().nonnegative().safe()])
  .transform(String)
  .pipe(
    z
      .string()
      .regex(/^\d+$/)
      .refine((value) => /^\d+$/.test(value) && BigInt(value) <= MAX_BIGINT),
  );

const dropCurrency = z.enum(["GOLD", "TIBIA_COIN"]);
const dropSource = z.string().trim().max(255);
const dropDate = z.string().datetime({ offset: true });

export const createDropSchema = z.object({
  itemName: z.string().trim().min(1).max(255),
  itemId: z.number().int().positive().optional(),
  quantity: z.number().int().min(1),
  value: dropValueSchema,
  sold: z.boolean().optional().default(false),
  source: dropSource.optional(),
  currency: dropCurrency.optional().default("GOLD"),
  droppedAt: dropDate.optional(),
  characterName: z.string().trim().max(255).optional(),
});

export const updateDropSchema = z
  .object({
    quantity: z.number().int().min(1).optional(),
    value: dropValueSchema.optional(),
    sold: z.boolean().optional(),
    source: dropSource.nullable().optional(),
    currency: dropCurrency.optional(),
    droppedAt: dropDate.optional(),
  })
  .strict();

export type CreateDropInput = z.input<typeof createDropSchema>;
export type UpdateDropInput = z.input<typeof updateDropSchema>;

export function dropCreateData(
  partyId: string,
  data: z.output<typeof createDropSchema>,
) {
  return {
    partyId,
    itemName: data.itemName,
    itemId: data.itemId,
    quantity: data.quantity,
    value: BigInt(data.value),
    sold: data.sold,
    source: data.source || undefined,
    currency: data.currency,
    droppedAt: data.droppedAt ? new Date(data.droppedAt) : new Date(),
    characterName: data.characterName || undefined,
  };
}

export function dropUpdateData(data: z.output<typeof updateDropSchema>) {
  return {
    ...(data.quantity !== undefined ? { quantity: data.quantity } : {}),
    ...(data.value !== undefined ? { value: BigInt(data.value) } : {}),
    ...(data.sold !== undefined ? { sold: data.sold } : {}),
    ...(data.source !== undefined ? { source: data.source || null } : {}),
    ...(data.currency !== undefined ? { currency: data.currency } : {}),
    ...(data.droppedAt !== undefined
      ? { droppedAt: new Date(data.droppedAt) }
      : {}),
  };
}
