"use server";

import { z } from "zod";
import { signIn, signOut } from "@/auth";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password";

export const signInGoogleAction = async () => {
  return await signIn("google");
};

const registrationSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
});

export async function registerWithPasswordAction(input: unknown) {
  const parsedInput = registrationSchema.safeParse(input);
  if (!parsedInput.success) {
    return {
      error: "Enter a valid email and a password of at least 8 characters.",
    };
  }

  const email = parsedInput.data.email.toLowerCase();
  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existingUser) {
    return {
      error:
        "An account already exists for this email. Please sign in instead.",
    };
  }

  await prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword(parsedInput.data.password),
    },
  });

  return { success: true };
}

export const signOutAction = async () => {
  return await signOut();
};
