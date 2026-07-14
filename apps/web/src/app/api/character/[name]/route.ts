import { type NextRequest, NextResponse } from "next/server";
import { getCharacterProfile } from "@/services/character/get-character-profile";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ name: string }> },
) {
  const { name } = await params;
  const requestedName = decodeURIComponent(name);
  const page = Math.max(
    1,
    Number.parseInt(request.nextUrl.searchParams.get("page") ?? "1", 10),
  );

  try {
    const result = await getCharacterProfile(requestedName, page);
    if (!result) {
      return NextResponse.json(
        { message: "Character not found" },
        { status: 404 },
      );
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error("Error fetching character:", error);
    return NextResponse.json(
      { error: "Failed to fetch character" },
      { status: 500 },
    );
  }
}
