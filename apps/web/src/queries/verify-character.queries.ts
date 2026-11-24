import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { track } from "@/lib/analytics";

interface VerificationCode {
  code: string;
}

// Server error codes with their own message under
// Dashboard.VerifyCharacterPage.errors.
const KNOWN_ERRORS: Record<string, string> = {
  expired: "codeExpired",
  tooManyCodes: "tooManyCodes",
  rateLimited: "rateLimited",
  conflict: "conflict",
  tibiaDataTimeout: "tibiaDataTimeout",
  tibiaDataUnavailable: "tibiaDataUnavailable",
  commentMissingCode: "commentMissingCode",
};

/** Dictionary key for a failed verification request, or the given fallback. */
export function verificationErrorKey(error: unknown, fallback: string) {
  const code = error instanceof Error ? error.message : "";
  return KNOWN_ERRORS[code] ?? fallback;
}

async function errorCode(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as {
    error?: unknown;
  } | null;
  return typeof body?.error === "string" ? body.error : "failed";
}

export interface PendingVerification {
  id: string;
  characterName: string;
  code: string;
  expiresAt: string;
}

export const PENDING_VERIFICATIONS_KEY = ["user", "pendingVerifications"];

export const useGetPendingVerifications = (enabled = true) =>
  useQuery<PendingVerification[]>({
    queryKey: PENDING_VERIFICATIONS_KEY,
    queryFn: async () => {
      const res = await fetch("/api/verify-character");
      if (!res.ok) throw new Error("Failed to fetch pending verifications");
      return res.json();
    },
    enabled,
    retry: 1,
  });

interface CreateVerificationCodeParams {
  email: string;
  characterName: string;
}

export const createVerificationCode = async ({
  email,
  characterName,
}: CreateVerificationCodeParams) => {
  const data = await fetch(`/api/verify-character`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ userId: email, characterName }),
  });

  if (!data.ok) {
    throw new Error(await errorCode(data));
  }

  const code = await data.json();
  return code;
};

export const checkVerificationCode = async (characterName: string) => {
  const data = await fetch(`/api/verify-character/${characterName}`, {
    method: "GET",
  });

  const res: VerificationCode = await data.json();

  if (!data.ok) {
    throw new Error("User doesn't have a verification code");
  }

  return res;
};

export const updateVerificationCode = async (code: string) => {
  const data = await fetch(`/api/verify-character/${code}`, {
    method: "PUT",
  });

  if (!data.ok) {
    throw new Error(await errorCode(data));
  }

  const response = await data.json();
  return response;
};

export const useCreateVerificationCode = () => {
  const t = useTranslations("Dashboard.VerifyCharacterPage.errors");
  const queryClient = useQueryClient();
  return useMutation<VerificationCode, Error, CreateVerificationCodeParams>({
    mutationKey: ["user", "verification"],
    mutationFn: ({ email, characterName }) =>
      createVerificationCode({ email, characterName }),
    retry: false,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PENDING_VERIFICATIONS_KEY });
    },
    onError: (error) => {
      toast.error(t(verificationErrorKey(error, "requestCodeFailed")));
    },
  });
};

export const useCheckVerificationCode = (characterName: string) => {
  return useQuery({
    queryKey: ["user", "verificationCheck", characterName],
    queryFn: () => checkVerificationCode(characterName),
    // A miss here just means "no pending code yet" — an expected, not a
    // transient failure, so retrying would only add latency to the flow.
    retry: false,
  });
};

export const useUpdateVerificationCode = () => {
  const t = useTranslations("Dashboard.VerifyCharacterPage.errors");
  return useMutation<{ message: string; hatched?: boolean }, Error, string>({
    mutationKey: ["user", "verification"],
    mutationFn: (code: string) => updateVerificationCode(code),
    retry: false,
    onSuccess: (data) =>
      track("character_verified", { had_egg: data.hatched === true }),
    onError: (error) => {
      toast.error(t(verificationErrorKey(error, "verificationFailed")));
    },
  });
};
