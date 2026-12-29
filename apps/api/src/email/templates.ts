import type { Language } from '@sellora/shared';
import { OTP_TTL_MINUTES } from '../config';

export type Mail = { subject: string; text: string; html: string };

/** The logo travels inside the message, because mail apps don't show SVG and block pictures from the web. */
export const LOGO_CID = 'mark@sellora';

/*
 * The colours of packages/ui/theme.css. Mail apps know no CSS variables, and many read only inline styles,
 * so the light ones are written on each element and the dark ones replace them where an app allows it.
 */
const LIGHT = { brand: '#00804a', onBrand: '#ffffff', tint: '#e4f5ec', ink: '#1d1d1f', slate: '#424245', muted: '#6b6b70', paper: '#f5f5f7', surface: '#ffffff' };
const DARK = { brand: '#30d17e', onBrand: '#00210f', tint: '#10301f', ink: '#f5f5f7', slate: '#d1d1d6', muted: '#98989d', paper: '#000000', surface: '#1c1c1e' };

/** Bangla comes last: those fonts have digits too, and would take them from the Latin one. */
const FONT = "Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,'Noto Sans Bengali',sans-serif";

/** Shop names are typed by sellers. */
const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

type Layout = { language: Language; title: string; /** What inboxes show after the subject. */ preview: string; body: string; footer: string };

function layout({ language, title, preview, body, footer }: Layout): string {
  const bn = language === 'bn';
  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${escape(title)}</title>
<style>
:root{color-scheme:light dark}
@media (max-width:480px){.card{padding:32px 24px!important}}
@media (prefers-color-scheme:dark){
.paper{background:${DARK.paper}!important}.card{background:${DARK.surface}!important}
.ink{color:${DARK.ink}!important}.slate{color:${DARK.slate}!important}.muted{color:${DARK.muted}!important}
.tint{background:${DARK.tint}!important;color:${DARK.brand}!important}
.button{background:${DARK.brand}!important}.button a{color:${DARK.onBrand}!important}
}
</style>
</head>
<body class="paper" style="margin:0;padding:0;background:${LIGHT.paper};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escape(preview)}${'&#8199;&#847; '.repeat(60)}</div>
<table role="presentation" class="paper" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${LIGHT.paper}">
<tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;font-family:${FONT}">
<tr><td style="padding:0 4px 24px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td style="line-height:0"><img src="cid:${LOGO_CID}" width="36" height="36" alt="" style="display:block;border:0"></td>
<td class="ink" style="padding-left:11px;font-family:${FONT};font-size:22px;font-weight:600;letter-spacing:-0.03em;color:${LIGHT.ink}">Sellora AI</td>
</tr></table>
</td></tr>
<tr><td class="card" style="background:${LIGHT.surface};border-radius:20px;padding:40px">
<h1 class="ink" style="margin:0 0 12px;font-family:${FONT};font-size:28px;text-wrap:balance;line-height:${bn ? 1.35 : 1.12};font-weight:600;letter-spacing:${bn ? 0 : '-0.035em'};color:${LIGHT.ink}">${escape(title)}</h1>
${body}
</td></tr>
<tr><td class="muted" style="padding:24px 4px 0;font-family:${FONT};font-size:13px;line-height:${bn ? 1.7 : 1.5};color:${LIGHT.muted}">${escape(footer)}</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

const paragraph = (text: string, language: Language, margin: string, kind: 'slate' | 'muted' = 'slate') =>
  `<p class="${kind}" style="margin:${margin};font-family:${FONT};font-size:${kind === 'slate' ? 16 : 14}px;line-height:${language === 'bn' ? 1.7 : 1.5};color:${LIGHT[kind]}">${escape(text)}</p>`;

const CODE = {
  en: {
    login: { title: 'Your sign-in code', text: 'Enter this code to sign in to Sellora AI.', ignore: "Didn't ask for it? You can ignore this email. Nobody gets in without the code, so don't share it." },
    contact: { title: 'Confirm your email', text: 'Enter this code to add this email to a Sellora AI account.', ignore: "Didn't ask for it? Ignore this email and don't share the code with anyone." },
    subject: (code: string) => `${code} is your Sellora AI code`,
    expires: `It works once, for ${OTP_TTL_MINUTES} minutes.`,
    footer: 'You got this email because someone entered your address at Sellora AI.',
  },
  bn: {
    login: { title: 'আপনার সাইন ইন কোড', text: 'Sellora AI-তে সাইন ইন করতে এই কোডটি লিখুন।', ignore: 'আপনি চাননি? তাহলে এই ইমেইল বাদ দিন। কোড ছাড়া কেউ ঢুকতে পারে না, তাই কাউকে দেবেন না।' },
    contact: { title: 'ইমেইল নিশ্চিত করুন', text: 'এই ইমেইল একটি Sellora AI অ্যাকাউন্টে যোগ করতে কোডটি লিখুন।', ignore: 'আপনি চাননি? তাহলে এই ইমেইল বাদ দিন, আর কোডটি কাউকে দেবেন না।' },
    subject: (code: string) => `${code} আপনার Sellora AI কোড`,
    expires: `কোডটি একবারই কাজ করে, ${OTP_TTL_MINUTES.toLocaleString('bn-BD')} মিনিট পর্যন্ত।`,
    footer: 'Sellora AI-তে কেউ আপনার ঠিকানা লিখেছেন বলে এই ইমেইল পেয়েছেন।',
  },
} as const;

/** A 6-digit code, big enough to read from a locked phone and in one piece, so it can be copied. */
export function codeMail(code: string, purpose: 'login' | 'contact', language: Language): Mail {
  const words = CODE[language];
  const { title, text, ignore } = words[purpose];
  return {
    subject: words.subject(code),
    text: `${title}: ${code}\n\n${text} ${words.expires}\n\n${ignore}`,
    html: layout({
      language,
      title,
      preview: `${text} ${words.expires}`,
      body: `${paragraph(text, language, '0 0 28px')}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td class="tint" align="center" style="background:${LIGHT.tint};border-radius:16px;padding:22px 8px 22px 16px;font-family:${FONT};font-size:38px;line-height:1.1;font-weight:600;letter-spacing:0.2em;font-variant-numeric:tabular-nums;color:${LIGHT.brand}">${escape(code)}</td></tr></table>
${paragraph(words.expires, language, '16px 0 28px', 'muted')}
${paragraph(ignore, language, '0', 'muted')}`,
      footer: words.footer,
    }),
  };
}

export type NoticeMail = { language: Language; title: string; body: string; /** The button. */ action: string; link: string };

/** News about a shop, with one button. */
export function noticeMail({ language, title, body, action, link }: NoticeMail): Mail {
  return {
    subject: title,
    text: `${body}\n\n${action}: ${link}`,
    html: layout({
      language,
      title,
      preview: body,
      body: `${paragraph(body, language, '0 0 28px')}
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td class="button" style="background:${LIGHT.brand};border-radius:999px"><a href="${escape(link)}" style="display:inline-block;padding:14px 26px;font-family:${FONT};font-size:16px;line-height:20px;font-weight:500;color:${LIGHT.onBrand};text-decoration:none">${escape(action)}</a></td></tr></table>`,
      footer: language === 'bn' ? 'আপনার Sellora AI দোকানের জন্য এই ইমেইল পেয়েছেন।' : 'You got this email because you own a shop on Sellora AI.',
    }),
  };
}
