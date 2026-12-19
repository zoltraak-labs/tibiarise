import {
  type EmailLocale,
  loginCodeSubject,
  loginCodeTemplateAlias,
} from "../../emails/login-code";

/**
 * Sends the sign-in code with the published Resend template for the user's
 * locale (see emails/login-code.ts). Without RESEND_API_KEY (local
 * development) the code is printed to the server log instead.
 */
export async function sendLoginCodeEmail(
  to: string,
  code: string,
  locale: EmailLocale = "en",
) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("RESEND_API_KEY is not configured");
    }
    console.info(`[login-code] ${to}: ${code}`);
    return;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.AUTH_EMAIL_FROM ?? "tibiarise <no-reply@tibiarise.app>",
      to,
      subject: `${code} · ${loginCodeSubject[locale]}`,
      template: {
        id: loginCodeTemplateAlias(locale),
        variables: { CODE: code },
      },
    }),
  });
  if (!res.ok) throw new Error(`Resend responded ${res.status}`);
}
