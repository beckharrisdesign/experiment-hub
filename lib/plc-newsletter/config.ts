/**
 * Peace Love & Compost's newsletter signup: its fixed facts
 * (openspec/changes/plc-newsletter-resend). Two settings live in the
 * environment instead, both server-only: PLC_NEWSLETTER_RESEND_KEY and
 * PLC_NEWSLETTER_SECRET (.env.example).
 */

/** Its own address, on the blog's domain, and the hub path behind it (lib/own-hosts.ts). */
export const PLC_NEWS_HOST = "news.peaceloveandcompost.com";
export const PLC_NEWS_PREFIX = "/plc-newsletter";

/** Forms and fetches use the full path: it works on news. and on a preview alike. */
export const JOIN_PATH = `${PLC_NEWS_PREFIX}/join`;
export const SEND_PATH = `${PLC_NEWS_PREFIX}/api/send`;
export const CONFIRM_PATH = `${PLC_NEWS_PREFIX}/api/confirm`;

/** The blog, which these pages link back to and never depend on. */
export const BLOG_ORIGIN = "https://peaceloveandcompost.com";
export const BLOG_HOME = `${BLOG_ORIGIN}/`;
export const PRIVACY_POLICY = `${BLOG_ORIGIN}/privacy-policy/`;

/** Mail goes out from the newsletter's own address. Replies go to the blog's, which forwards to Katy. */
export const SENDER = "Katy at Peace Love & Compost <katy@news.peaceloveandcompost.com>";
export const REPLY_TO = "hello@peaceloveandcompost.com";

/**
 * The "Peace Love & Compost" list in Resend. An id, not a secret. Empty until
 * the list is made (tasks.md 3.2); until then nobody can be added and the
 * confirm page says so.
 */
export const RESEND_LIST_ID = "";

/** How long a confirm link works, and how long the reader's browser keeps the address they typed. */
export const LINK_DAYS = 7;
export const PENDING_MINUTES = 30;
