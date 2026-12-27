/**
 * What the newsletter's two emails share: the blog's look in tables and inline
 * styles, because that is what inboxes draw (Figma page 02.3; design decisions
 * 9 and 10). Georgia, because Gmail loads no web fonts.
 *
 * Everything reads fine with pictures off: buttons are real text on a colored
 * cell, and the florals are a background picture that simply isn't there.
 */
import { EMAIL_PICTURES, SITE_NAME } from "./brand";

const INK = "#1f2127";
const BUTTON = "#1d1f25";
const CREAM = "#ece6dc";
const WHITE = "#ffffff";
const BLACK = "#000000";
const SERIF = "Georgia, 'Times New Roman', serif";

export const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

type Size = "h1" | "h2" | "body" | "small";
const SIZES: Record<Size, string> = {
  h1: "font-size:32px;line-height:40px;font-weight:bold;",
  h2: "font-size:24px;line-height:32px;font-weight:bold;",
  body: "font-size:16px;line-height:24px;",
  small: "font-size:14px;line-height:24px;",
};

interface TypeOptions {
  /** Space above, in steps of 8. Padding, because Outlook drops some margins. */
  above?: number;
  bold?: boolean;
  onBlack?: boolean;
}

const styleOf = (size: Size, { above = 0, bold, onBlack }: TypeOptions = {}) =>
  `margin:0;padding:${above}px 0 0;font-family:${SERIF};${SIZES[size]}color:${onBlack ? WHITE : INK};${bold ? "font-weight:bold;" : ""}`;

/** One line or paragraph. `html` must already be escaped. */
export function type(size: Size, html: string, options?: TypeOptions): string {
  const tag = size === "h1" || size === "h2" ? size : "p";
  return `<${tag} style="${styleOf(size, options)}">${html}</${tag}>`;
}

export function textLink(href: string, words: string, onBlack = false): string {
  return `<a href="${escapeHtml(href)}" style="color:${onBlack ? WHITE : INK};text-decoration:underline;">${escapeHtml(words)}</a>`;
}

export function button(href: string, words: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 0;"><tr><td bgcolor="${BUTTON}" style="background:${BUTTON};"><a href="${escapeHtml(href)}" style="display:inline-block;padding:12px 24px;font-family:${SERIF};font-size:16px;line-height:24px;font-weight:bold;color:${WHITE};text-decoration:none;">${escapeHtml(words)}</a></td></tr></table>`;
}

/** The logo and blog name are one picture, since the blog's typeface won't load. Without it, the name is type. */
function header(): string {
  const name = `font-family:${SERIF};font-size:24px;line-height:40px;font-weight:bold;color:${WHITE};`;
  const picture = EMAIL_PICTURES.header;
  return picture
    ? `<img src="${escapeHtml(picture.url)}" width="${picture.width}" height="40" alt="${escapeHtml(SITE_NAME)}" style="display:block;border:0;${name}">`
    : `<p style="margin:0;${name}">${escapeHtml(SITE_NAME)}</p>`;
}

function floralRow(url: string | null): string {
  if (!url) return "";
  const src = escapeHtml(url);
  return `<tr><td height="120" background="${src}" bgcolor="${WHITE}" style="height:120px;font-size:0;line-height:0;background:${WHITE} url('${src}') repeat-x center bottom;background-size:auto 120px;">&nbsp;</td></tr>\n`;
}

interface FrameOptions {
  subject: string;
  /** The row of florals on the footer, or null while there's none. */
  florals: string | null;
  body: string[];
  footer: string[];
}

export function emailFrame({ subject, florals, body, footer }: FrameOptions): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background:${CREAM};">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${CREAM}" style="background:${CREAM};">
<tr><td align="center" style="padding:32px 0;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="${WHITE}" style="width:100%;max-width:600px;background:${WHITE};">
<tr><td align="left" bgcolor="${BLACK}" style="padding:16px 32px;background:${BLACK};">${header()}</td></tr>
<tr><td align="left" style="padding:24px 32px 32px;">
${body.join("\n")}
</td></tr>
${floralRow(florals)}<tr><td align="left" bgcolor="${BLACK}" style="padding:24px 32px;background:${BLACK};">
${footer.join("\n")}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
