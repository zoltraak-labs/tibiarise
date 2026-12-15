import { z } from "zod";

/** Shared by the page and the API so a short or huge name never reaches the lookup. */
export const retrospectibiaNameSchema = z.object({
  name: z.string().trim().min(2).max(50),
});
