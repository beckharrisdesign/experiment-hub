/**
 * The confirm link and the waiting cookie (plc-newsletter-resend, design
 * decisions 1 to 3). Both hold a reader's address, so both are encrypted, not
 * only signed: a signed link would still show the address to anyone who
 * decoded it.
 *
 * Each is sealed for one purpose. The reader can see their own cookie, and one
 * that opened as a confirm link would let anyone skip the email.
 *
 * Server-only: node:crypto and PLC_NEWSLETTER_SECRET.
 */
import { createCipheriv, createDecipheriv, createHmac, hkdfSync, randomBytes } from "node:crypto";
import { LINK_DAYS, PENDING_MINUTES } from "./config";

type Purpose = "confirm-link" | "pending-cookie";

const LINK_MS = LINK_DAYS * 24 * 60 * 60 * 1000;
const PENDING_MS = PENDING_MINUTES * 60 * 1000;
/** Clocks on two servers can differ a little; a link from further ahead was not made by us. */
const CLOCK_SLACK_MS = 5 * 60 * 1000;
/** Real ones are about 150 characters. Longer is somebody trying something. */
const MAX_TOKEN = 1024;
const IV_BYTES = 12;
const TAG_BYTES = 16;

function secret(): string {
  const value = process.env.PLC_NEWSLETTER_SECRET ?? "";
  if (value.length < 32) throw new Error("PLC_NEWSLETTER_SECRET must be set, and at least 32 characters");
  return value;
}

const keyFor = (use: string) => Buffer.from(hkdfSync("sha256", secret(), "plc-newsletter", use, 32));

export function hasSecret(): boolean {
  return (process.env.PLC_NEWSLETTER_SECRET ?? "").length >= 32;
}

function seal(purpose: Purpose, data: object): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", keyFor(purpose), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(data), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

function open<T>(purpose: Purpose, token: string | undefined): T | null {
  if (!token || token.length > MAX_TOKEN) return null;
  try {
    const raw = Buffer.from(token, "base64url");
    // Re-encoded: base64url ignores stray bits, and one link should have one spelling.
    if (raw.length <= IV_BYTES + TAG_BYTES || raw.toString("base64url") !== token) return null;
    const decipher = createDecipheriv("aes-256-gcm", keyFor(purpose), raw.subarray(0, IV_BYTES), {
      authTagLength: TAG_BYTES,
    });
    decipher.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    const body = Buffer.concat([decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]);
    return JSON.parse(body.toString("utf8")) as T;
  } catch {
    return null;
  }
}

export type OpenedLink = { state: "good" | "expired"; email: string } | { state: "broken" };

/** The secret part of a confirm link. */
export function sealLink(email: string, now = Date.now()): string {
  return seal("confirm-link", { e: email, t: now });
}

export function openLink(token: string | undefined, now = Date.now()): OpenedLink {
  const data = open<{ e: string; t: number }>("confirm-link", token);
  if (!data || data.t > now + CLOCK_SLACK_MS) return { state: "broken" };
  return { state: now - data.t < LINK_MS ? "good" : "expired", email: data.e };
}

/** The address a reader typed, and whether their email has gone out. */
export interface Pending {
  email: string;
  sent: boolean;
}

export function sealPending({ email, sent }: Pending, now = Date.now()): string {
  return seal("pending-cookie", { e: email, s: sent, t: now });
}

export function openPending(value: string | undefined, now = Date.now()): Pending | null {
  const data = open<{ e: string; s: boolean; t: number }>("pending-cookie", value);
  if (!data || now - data.t > PENDING_MS || data.t > now + CLOCK_SLACK_MS) return null;
  return { email: data.e, sent: data.s };
}

/** A stand-in for an address that can't be turned back into it, for Resend's repeat check. */
export function addressMark(email: string): string {
  return createHmac("sha256", keyFor("address-mark")).update(email).digest("hex");
}
