import { getUserCharacters } from "@/app/actions/dashboard";
import { OverlayView } from "@/views/dashboard/overlay";

export default async function OverlayPage() {
  const characters = await getUserCharacters();
  return <OverlayView characters={characters} />;
}
