/**
 * Where the newsletter's pages are served, and the two cookies they use
 * (plc-newsletter-resend 4.6; design decisions 1 and 8).
 */
import type { NextRequest, NextResponse } from "next/server";
import { isProductionDeploy } from "../own-hosts";
import { PENDING_MINUTES, PLC_NEWS_HOST, PLC_NEWS_PREFIX } from "./config";

/** The address a reader typed, waiting for its email to go out. */
export const ADDRESS_COOKIE = "plc-address";
/** The secret part of the link they tapped, moved out of the page address. */
export const LINK_COOKIE = "plc-link";

const hostOf = (request: NextRequest) => request.headers.get("host") ?? request.nextUrl.host;

/** The front of every page address: news. itself, or a preview's host and the hub's path. */
export function pagesOrigin(request: NextRequest): string {
  const host = hostOf(request);
  if (host === PLC_NEWS_HOST || isProductionDeploy()) return `https://${PLC_NEWS_HOST}`;
  return `${request.nextUrl.protocol}//${host}${PLC_NEWS_PREFIX}`;
}

export function setCookie(response: NextResponse, name: string, value: string): void {
  response.cookies.set(name, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // Lax, not strict: the reader arrives from the blog's form or from their inbox.
    sameSite: "lax",
    path: "/",
    maxAge: value ? PENDING_MINUTES * 60 : 0,
  });
}

/** Only our own pages may ask the server to send or confirm. */
export function fromOwnPage(request: NextRequest): boolean {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  // Browsers too old for that header still send Origin on a POST.
  const origin = request.headers.get("origin");
  return !!origin && URL.canParse(origin) && new URL(origin).host === hostOf(request);
}
