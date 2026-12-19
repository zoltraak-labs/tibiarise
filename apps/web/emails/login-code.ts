/**
 * Resend template for the sign-in code email, one per locale. The only
 * variable is {{{CODE}}}; everything else is static copy. Published to Resend
 * by `npm run emails:sync` and sent by alias (see src/lib/send-login-email.ts).
 */
export const EMAIL_LOCALES = ["en", "pt", "es"] as const;
export type EmailLocale = (typeof EMAIL_LOCALES)[number];

export const loginCodeTemplateAlias = (locale: EmailLocale) =>
  `login-code-${locale}`;

export const loginCodeSubject: Record<EmailLocale, string> = {
  en: "Your tibiarise sign-in code",
  pt: "Seu código de acesso ao tibiarise",
  es: "Tu código de acceso a tibiarise",
};

const COPY: Record<
  EmailLocale,
  {
    preheader: string;
    title: string;
    intro: string;
    expires: string;
    ignore: string;
    footer: string;
  }
> = {
  en: {
    preheader: "Use this code to sign in. It expires in 10 minutes.",
    title: "Your sign-in code",
    intro: "Enter this code on the tibiarise login page to continue.",
    expires: "It expires in 10 minutes and works only once.",
    ignore:
      "Didn't ask for it? You can safely ignore this email. Nobody can sign in without the code.",
    footer: "Made by Zoltraak Labs",
  },
  pt: {
    preheader: "Use este código para entrar. Ele expira em 10 minutos.",
    title: "Seu código de acesso",
    intro: "Digite este código na página de login do tibiarise para continuar.",
    expires: "Ele expira em 10 minutos e só vale uma vez.",
    ignore:
      "Não pediu? Pode ignorar este e-mail. Ninguém consegue entrar sem o código.",
    footer: "Feito pela Zoltraak Labs",
  },
  es: {
    preheader: "Usa este código para entrar. Expira en 10 minutos.",
    title: "Tu código de acceso",
    intro:
      "Introduce este código en la página de inicio de sesión de tibiarise para continuar.",
    expires: "Expira en 10 minutos y solo sirve una vez.",
    ignore:
      "¿No lo pediste? Puedes ignorar este correo. Nadie puede entrar sin el código.",
    footer: "Hecho por Zoltraak Labs",
  },
};

/**
 * Mail clients do not load Allo or SVG. The stack falls back to Arial, and
 * the lockup is a PNG of the outlines in packages/ui Logo (tone "ink").
 */
const FONT = "Allo,Arial,Helvetica,sans-serif";
const LOCKUP = "https://tibiarise.app/brand/lockup-ink.png";

/** Table-based, inline-styled HTML: the only thing every mail client renders. */
export function renderLoginCodeHtml(locale: EmailLocale): string {
  const c = COPY[locale];
  return `<!doctype html>
<html lang="${locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${c.title}</title>
</head>
<body style="margin:0;padding:0;background:#f2f2ef;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${c.preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f2ef;">
  <tr><td align="center" style="padding:32px 16px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;">
      <tr><td align="center" style="padding-bottom:20px;">
        <img src="${LOCKUP}" width="178" height="40" alt="tibiarise" style="display:block;border:0;height:40px;width:auto;">
      </td></tr>
      <tr><td style="background:#ffffff;border-radius:28px;padding:36px 32px;font-family:${FONT};color:#15161a;">
        <h1 style="margin:0 0 8px;font-size:24px;line-height:1.2;font-weight:600;letter-spacing:-0.02em;color:#15161a;">${c.title}</h1>
        <p style="margin:0 0 24px;font-size:15px;line-height:1.5;color:#6b6e76;">${c.intro}</p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr><td align="center" style="background:#ececff;border-radius:20px;padding:22px 12px;">
            <span style="font-family:${FONT};font-size:36px;line-height:1;font-weight:600;letter-spacing:0.28em;padding-left:0.28em;color:#4b4cd6;">{{{CODE}}}</span>
          </td></tr>
        </table>
        <p style="margin:16px 0 0;font-size:14px;line-height:1.5;color:#15161a;">${c.expires}</p>
        <p style="margin:20px 0 0;padding-top:20px;border-top:1px solid #e6e6e0;font-size:13px;line-height:1.5;color:#6b6e76;">${c.ignore}</p>
      </td></tr>
      <tr><td style="padding:20px 8px 0;font-family:${FONT};font-size:12px;line-height:1.5;color:#6b6e76;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td align="left" style="font-family:${FONT};font-size:12px;color:#6b6e76;">tibiarise.app</td>
            <td align="right" style="font-family:${FONT};font-size:12px;color:#6b6e76;">${c.footer}</td>
          </tr>
        </table>
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`;
}
