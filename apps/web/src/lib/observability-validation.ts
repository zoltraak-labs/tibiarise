const SESSION_DURATION_SECONDS = 15 * 60;
export const OBSERVABILITY_VALIDATION_COOKIE =
  "__Host-tibiarise-observability-validation";

type Environment = Record<string, string | undefined>;

function encodeBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/u, "");
}

function decodeBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

async function importSigningKey(token: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(token),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

async function constantTimeEqual(
  left: string,
  right: string,
): Promise<boolean> {
  const [leftDigest, rightDigest] = await Promise.all([
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(left)),
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(right)),
  ]);
  const leftBytes = new Uint8Array(leftDigest);
  const rightBytes = new Uint8Array(rightDigest);
  let difference = 0;
  for (let index = 0; index < leftBytes.length; index++) {
    difference |= leftBytes[index] ^ rightBytes[index];
  }
  return difference === 0;
}

export function isObservabilityValidationEnabled(
  environment: Environment = process.env,
): boolean {
  return (
    environment.OBSERVABILITY_VALIDATION_ENABLED === "true" &&
    Boolean(environment.OBSERVABILITY_VALIDATION_TOKEN)
  );
}

export async function authorizeValidationBootstrap(
  request: Request,
  environment: Environment = process.env,
): Promise<boolean> {
  if (!isObservabilityValidationEnabled(environment)) return false;

  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return false;

  return constantTimeEqual(
    authorization.slice("Bearer ".length),
    environment.OBSERVABILITY_VALIDATION_TOKEN ?? "",
  );
}

export async function createValidationSession(
  token: string,
  now: () => number = Date.now,
  createId: () => string = () => crypto.randomUUID(),
): Promise<string> {
  const payload = encodeBase64Url(
    new TextEncoder().encode(
      JSON.stringify({
        purpose: "observability-validation",
        nonce: createId(),
        expiresAt: now() + SESSION_DURATION_SECONDS * 1_000,
      }),
    ),
  );
  const signature = new Uint8Array(
    await crypto.subtle.sign(
      "HMAC",
      await importSigningKey(token),
      new TextEncoder().encode(payload),
    ),
  );
  return `${payload}.${encodeBase64Url(signature)}`;
}

export async function verifyValidationSession(
  value: string | undefined,
  environment: Environment = process.env,
  now: () => number = Date.now,
): Promise<boolean> {
  if (!value || !isObservabilityValidationEnabled(environment)) return false;

  try {
    const [payload, signature, extra] = value.split(".");
    if (!payload || !signature || extra) return false;
    const token = environment.OBSERVABILITY_VALIDATION_TOKEN ?? "";
    const validSignature = await crypto.subtle.verify(
      "HMAC",
      await importSigningKey(token),
      decodeBase64Url(signature),
      new TextEncoder().encode(payload),
    );
    if (!validSignature) return false;

    const parsed = JSON.parse(
      new TextDecoder().decode(decodeBase64Url(payload)),
    ) as { purpose?: unknown; expiresAt?: unknown };
    return (
      parsed.purpose === "observability-validation" &&
      typeof parsed.expiresAt === "number" &&
      parsed.expiresAt > now()
    );
  } catch {
    return false;
  }
}

export function readCookie(request: Request, name: string): string | undefined {
  const cookies = request.headers.get("cookie")?.split(";") ?? [];
  for (const cookie of cookies) {
    const [key, ...value] = cookie.trim().split("=");
    if (key === name) return decodeURIComponent(value.join("="));
  }
  return undefined;
}

export async function authorizeValidationSession(
  request: Request,
  environment: Environment = process.env,
): Promise<boolean> {
  return verifyValidationSession(
    readCookie(request, OBSERVABILITY_VALIDATION_COOKIE),
    environment,
  );
}
