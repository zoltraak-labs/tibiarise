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
