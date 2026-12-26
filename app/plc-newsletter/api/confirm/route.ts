/**
 * Finishes a signup, asked for by the confirm page once it runs in a browser
 * (plc-newsletter-resend 4.7). No bot check: the link itself shows that
 * someone read the inbox.
 */
import { NextRequest, NextResponse } from "next/server";
import { addReader } from "@/lib/plc-newsletter/reader-list";
import { openLink } from "@/lib/plc-newsletter/token";
import { fromOwnPage, LINK_COOKIE } from "@/lib/plc-newsletter/web";

export async function POST(request: NextRequest) {
  if (!fromOwnPage(request)) return NextResponse.json({ result: "failed" }, { status: 403 });
  const link = openLink(request.cookies.get(LINK_COOKIE)?.value);
  if (link.state !== "good") return NextResponse.json({ result: link.state });
  const added = await addReader(link.email);
  return NextResponse.json({ result: added ? "in" : "failed" }, { status: added ? 200 : 502 });
}
