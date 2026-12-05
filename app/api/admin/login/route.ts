import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import {
  TRAFFIC_COOKIE,
  TRAFFIC_COOKIE_DOMAIN,
  TRAFFIC_COOKIE_MAX_AGE,
  TRAFFIC_COOKIE_VALUE,
} from "@/lib/analytics/traffic";

export async function POST(request: NextRequest) {
  const adminSecret = process.env.ADMIN_SECRET;
  if (!adminSecret) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const formData = await request.formData();
  const secret = formData.get("secret")?.toString() ?? "";

  const secretBuf = Buffer.from(secret);
  const adminBuf = Buffer.from(adminSecret);
  const match =
    secretBuf.length === adminBuf.length &&
    timingSafeEqual(secretBuf, adminBuf);

  if (!match) {
    return NextResponse.redirect(new URL("/admin/login?error=1", request.url));
  }

  const response = NextResponse.redirect(new URL("/admin", request.url));
  response.cookies.set("hub-edit", adminSecret, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  // Mark the browser as Katy's (design D1). Set by the server so Safari keeps
  // it past 7 days; readable by scripts because the tracker reads it; shared
  // across *.beckharrisdesign.com. Off that domain (previews, localhost) it is
  // host-only, since a browser refuses a Domain the page isn't on. Logging out
  // leaves it: it marks the browser, not the session.
  const host = new URL(request.url).hostname;
  const onDomain = host === TRAFFIC_COOKIE_DOMAIN || host.endsWith(`.${TRAFFIC_COOKIE_DOMAIN}`);
  response.cookies.set(TRAFFIC_COOKIE, TRAFFIC_COOKIE_VALUE, {
    ...(onDomain ? { domain: TRAFFIC_COOKIE_DOMAIN } : {}),
    httpOnly: false,
    secure: new URL(request.url).protocol === "https:",
    sameSite: "lax",
    path: "/",
    maxAge: TRAFFIC_COOKIE_MAX_AGE,
  });
  return response;
}
