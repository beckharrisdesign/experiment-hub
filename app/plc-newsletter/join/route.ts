/**
 * The blog's footer form posts here (plc-newsletter-resend 4.6). It keeps the
 * address in the reader's own browser, encrypted, and moves them to a clean
 * page address. Nothing is sent yet: the bot check needs a page of ours, so
 * Check your inbox asks for the email once it opens.
 */
import { NextRequest, NextResponse } from "next/server";
import { readAddress } from "@/lib/plc-newsletter/address";
import { BLOG_HOME } from "@/lib/plc-newsletter/config";
import { hasSecret, sealPending } from "@/lib/plc-newsletter/token";
import { ADDRESS_COOKIE, pagesOrigin, setCookie } from "@/lib/plc-newsletter/web";

export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const email = readAddress(form?.get("email"));
  const response = NextResponse.redirect(`${pagesOrigin(request)}/check-your-inbox`, 303);
  // Without an address the page asks for one.
  setCookie(response, ADDRESS_COOKIE, email && hasSecret() ? sealPending({ email, sent: false }) : "");
  return response;
}

/** Someone opened the form's address by hand. */
export function GET() {
  return NextResponse.redirect(BLOG_HOME, 307);
}
