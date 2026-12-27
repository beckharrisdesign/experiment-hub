/**
 * The newest "This week in the garden" post, from the blog's public feed
 * (plc-newsletter-resend, design decision 7). The only place these pages look
 * at WordPress. If it can't be read there's no card, the button goes to the
 * blog's home page, and signing up works all the same.
 */
import { BLOG_ORIGIN } from "./config";

const FEED = `${BLOG_ORIGIN}/feed/`;
const WEEKLY = "this week in the garden";
const HOUR = 3600;

export interface WeeklyPost {
  link: string;
  /** Without the series name and the year, which the card already says or doesn't need. */
  title: string;
  /** The excerpt's first paragraph. Empty when there isn't one. */
  summary: string;
}

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…" };

/** Entities to characters. The result is shown as text, never as markup. */
const decode = (text: string) =>
  text.replace(/&(?:#(\d{1,6})|#x([\da-f]{1,5})|([a-z]+));/gi, (whole, dec, hex, name) => {
    if (name) return NAMED[name.toLowerCase()] ?? whole;
    const code = dec ? parseInt(dec, 10) : parseInt(hex, 16);
    return code <= 0x10ffff ? String.fromCodePoint(code) : "";
  });

function field(item: string, name: string): string {
  const raw = item.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1] ?? "";
  return raw.trim().replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1").trim();
}

function summaryOf(description: string): string {
  const paragraph = description.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? description;
  const text = decode(paragraph.replace(/<[^>]*>/g, "")).replace(/[<>]/g, "").replace(/\s+/g, " ").trim();
  return text.length <= 160 ? text : "";
}

/** The first weekly post in the feed, which is newest first. Null unless it's a page on the blog. */
export function newestWeeklyPost(xml: string): WeeklyPost | null {
  for (const [, item] of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)) {
    const categories = [...item.matchAll(/<category[^>]*>[\s\S]*?<\/category>/g)].map(([tag]) =>
      field(tag.replace(/<category[^>]*>/, "<category>"), "category").toLowerCase(),
    );
    if (!categories.includes(WEEKLY)) continue;
    const link = field(item, "link");
    if (!URL.canParse(link) || new URL(link).origin !== BLOG_ORIGIN) return null;
    const title = decode(field(item, "title"))
      .replace(/^this week in the garden:\s*/i, "")
      .replace(/,\s*\d{4}$/, "");
    return { link, title, summary: summaryOf(field(item, "description")) };
  }
  return null;
}

export async function weeklyPost(): Promise<WeeklyPost | null> {
  try {
    const res = await fetch(FEED, { next: { revalidate: HOUR }, signal: AbortSignal.timeout(3000) });
    return res.ok ? newestWeeklyPost(await res.text()) : null;
  } catch {
    return null;
  }
}
