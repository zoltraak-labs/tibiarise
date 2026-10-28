/**
 * Sends the sign-in code through Resend's HTTP API. Without RESEND_API_KEY
 * (local development) the code is printed to the server log instead.
 */
export async function sendLoginCodeEmail(to: string, code: string) {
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
      from: process.env.AUTH_EMAIL_FROM ?? "TibiaRise <login@tibiarise.com>",
      to,
      subject: `${code} is your TibiaRise sign-in code`,
      text: `Your TibiaRise sign-in code is ${code}. It expires in 10 minutes. If you did not request it, ignore this email.`,
    }),
  });
  if (!res.ok) throw new Error(`Resend responded ${res.status}`);
}
