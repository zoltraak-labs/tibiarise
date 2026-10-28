import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/db";

const CODE_TTL_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 5;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function hashCode(email: string, code: string): string {
  return createHash("sha256")
    .update(`${process.env.AUTH_SECRET ?? ""}:${email}:${code}`)
    .digest("hex");
}

/** Replaces any pending code for the email with a fresh 6-digit one. */
export async function issueLoginCode(rawEmail: string): Promise<string> {
  const email = normalizeEmail(rawEmail);
  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  await prisma.$transaction([
    prisma.loginCode.deleteMany({ where: { email } }),
    prisma.loginCode.create({
      data: {
        email,
        codeHash: hashCode(email, code),
        expiresAt: new Date(Date.now() + CODE_TTL_MS),
      },
    }),
  ]);
  return code;
}

/** Single-use check: a correct code is consumed, a wrong one burns an attempt. */
export async function consumeLoginCode(
  rawEmail: string,
  code: string,
): Promise<boolean> {
  const email = normalizeEmail(rawEmail);
  const record = await prisma.loginCode.findFirst({
    where: { email },
    orderBy: { createdAt: "desc" },
  });
  if (!record || record.expiresAt < new Date()) return false;
  if (record.attempts >= MAX_ATTEMPTS) return false;

  const expected = Buffer.from(record.codeHash);
  const actual = Buffer.from(hashCode(email, code.trim()));
  const ok =
    expected.length === actual.length && timingSafeEqual(expected, actual);

  if (!ok) {
    await prisma.loginCode.update({
      where: { id: record.id },
      data: { attempts: { increment: 1 } },
    });
    return false;
  }
  await prisma.loginCode.deleteMany({ where: { email } });
  return true;
}
