import { NextResponse } from "next/server";

type VerificationLogger = (
  message: string,
  context: { characterName: string },
) => void;

export function logVerificationMismatch(
  characterName: string,
  logger: VerificationLogger = console.warn,
): void {
  logger("Character comment does not contain the verification code", {
    characterName,
  });
}

export function verificationMismatchResponse(
  characterName: string,
  logger?: VerificationLogger,
): NextResponse {
  logVerificationMismatch(characterName, logger);
  return NextResponse.json(
    { error: "Comment does not contain verification code" },
    { status: 401 },
  );
}
