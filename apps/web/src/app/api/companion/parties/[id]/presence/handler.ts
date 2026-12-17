import { partyPresenceGet } from "@/lib/companion-live";

type Context = { params: Promise<{ id: string }> };

/** Who in a party the app's owner belongs to is connected right now. */
export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  return partyPresenceGet(request, id);
}
