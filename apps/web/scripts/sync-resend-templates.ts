/**
 * Creates or updates the login-code templates in Resend and publishes them.
 * Usage: RESEND_API_KEY=... npm run emails:sync (from apps/web)
 */
import {
  EMAIL_LOCALES,
  loginCodeSubject,
  loginCodeTemplateAlias,
  renderLoginCodeHtml,
} from "../emails/login-code";

const apiKey = process.env.RESEND_API_KEY;
if (!apiKey) throw new Error("RESEND_API_KEY is required");

const from =
  process.env.AUTH_EMAIL_FROM ?? "tibiarise <no-reply@tibiarise.app>";

async function resend(method: string, path: string, body?: unknown) {
  const res = await fetch(`https://api.resend.com${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json().catch(() => ({})) };
}

async function main() {
  for (const locale of EMAIL_LOCALES) {
    const alias = loginCodeTemplateAlias(locale);
    const payload = {
      name: alias,
      alias,
      from,
      subject: loginCodeSubject[locale],
      html: renderLoginCodeHtml(locale),
      variables: [{ key: "CODE", type: "string", fallback_value: "000000" }],
    };

    let res = await resend("PATCH", `/templates/${alias}`, payload);
    if (res.status === 404) res = await resend("POST", "/templates", payload);
    if (res.status >= 300) {
      throw new Error(`${alias}: ${res.status} ${JSON.stringify(res.json)}`);
    }

    const published = await resend("POST", `/templates/${alias}/publish`);
    if (published.status >= 300) {
      throw new Error(
        `${alias} publish: ${published.status} ${JSON.stringify(published.json)}`,
      );
    }
    console.info(`synced ${alias}`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
