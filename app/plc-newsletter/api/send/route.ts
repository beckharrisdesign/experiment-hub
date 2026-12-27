/**
 * Sends the confirm email, asked for by Check your inbox or by "Send me a new
 * link" (plc-newsletter-resend 4.3 to 4.6). The bot check comes first, before
 * anything is counted or sent.
 */
import { checkBotId } from "botid/server";
import { NextRequest, NextResponse } from "next/server";
import { sendConfirmEmail } from "@/lib/plc-newsletter/send-confirm";
import { openLink, openPending, sealPending } from "@/lib/plc-newsletter/token";
import { ADDRESS_COOKIE, fromOwnPage, LINK_COOKIE, pagesOrigin, setCookie } from "@/lib/plc-newsletter/web";

const failed = (status: number) => NextResponse.json({ result: "failed" }, { status });

export async function POST(request: NextRequest) {
  if (!fromOwnPage(request)) return failed(403);
  try {
    if ((await checkBotId()).isBot) return failed(403);
  } catch {
    console.error("[plc-newsletter] the bot check didn't answer");
    return failed(503);
  }

  const { from } = (await request.json().catch(() => ({}))) as { from?: string };
  if (from === "link") {
    const link = openLink(request.cookies.get(LINK_COOKIE)?.value);
    if (link.state === "broken") return failed(400);
    // The answer never says whose link it was: links get forwarded.
    return NextResponse.json({ result: await sendConfirmEmail(link.email, pagesOrigin(request)) });
  }

  const pending = openPending(request.cookies.get(ADDRESS_COOKIE)?.value);
  if (!pending) return failed(400);
  if (pending.sent) return NextResponse.json({ result: "sent" });
  const result = await sendConfirmEmail(pending.email, pagesOrigin(request));
  const response = NextResponse.json({ result });
  if (result === "sent") setCookie(response, ADDRESS_COOKIE, sealPending({ email: pending.email, sent: true }));
  return response;
}
