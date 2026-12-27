/**
 * The link in the confirm email (plc-newsletter-resend 4.7). It moves its
 * secret part into a cookie, so it isn't in the page address, history or
 * analytics. It adds nobody: mail filters open links too, and only the page
 * running in a browser finishes the signup.
 */
import { NextRequest, NextResponse } from "next/server";
import { openLink } from "@/lib/plc-newsletter/token";
import { LINK_COOKIE, pagesOrigin, setCookie } from "@/lib/plc-newsletter/web";

export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const response = NextResponse.redirect(`${pagesOrigin(request)}/confirm`, 303);
  setCookie(response, LINK_COOKIE, openLink(token).state === "broken" ? "" : token);
  response.headers.set("Cache-Control", "no-store");
  return response;
}
