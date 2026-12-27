import { NextRequest, NextResponse } from "next/server";
import { BLOG_HOME } from "@/lib/plc-newsletter/config";
import { confirmEmail } from "@/lib/plc-newsletter/confirm-email";
import { SAMPLE_WEEK, samplesAllowed } from "@/lib/plc-newsletter/samples";
import { weeklyEmail } from "@/lib/plc-newsletter/weekly-email";

/** The two emails as an inbox gets them, with made-up details (lib/plc-newsletter/samples.ts). */
export function GET(request: NextRequest) {
  if (!samplesAllowed()) return new NextResponse(null, { status: 404 });
  const { html } =
    request.nextUrl.searchParams.get("show") === "weekly" ? weeklyEmail(SAMPLE_WEEK) : confirmEmail(BLOG_HOME);
  return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
