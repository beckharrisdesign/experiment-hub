/**
 * Sends the one confirm email (plc-newsletter-resend 4.3). Call it only after
 * the bot check: it takes one of the day's 50.
 *
 * The same address gets one a day. Each send carries a mark made from the
 * address and a secret, and Resend refuses a second with the same mark for 24
 * hours, so nothing about the reader is stored here (design decision 4).
 */
import { sendEmail } from "../email";
import { REPLY_TO, SENDER } from "./config";
import { confirmEmail } from "./confirm-email";
import { giveSlotBack, takeSlot } from "./daily-limit";
import { addressMark, hasSecret, sealLink } from "./token";

export type SendResult = "sent" | "already-sent" | "day-full" | "failed";

/** What Resend's refusals mean to the reader. Anything else is a failure. */
const REFUSALS: Record<string, SendResult> = {
  invalid_idempotent_request: "already-sent",
  concurrent_idempotent_requests: "already-sent",
  daily_quota_exceeded: "day-full",
};

/** `origin` is where the confirm page is served, with any path in front of it. */
export async function sendConfirmEmail(email: string, origin: string, now = Date.now()): Promise<SendResult> {
  const key = process.env.PLC_NEWSLETTER_RESEND_KEY;
  if (!key || !hasSecret()) {
    console.error("[plc-newsletter] PLC_NEWSLETTER_RESEND_KEY or PLC_NEWSLETTER_SECRET isn't set");
    return "failed";
  }

  const slot = await takeSlot();
  if (slot !== "taken") return slot === "full" ? "day-full" : "failed";

  const result = await sendEmail({
    label: "plc-newsletter",
    from: SENDER,
    to: email,
    replyTo: REPLY_TO,
    ...confirmEmail(`${origin}/c/${sealLink(email, now)}`),
    private: { key, onceKey: `plc-confirm-${addressMark(email)}` },
  });
  if (result.sent) return "sent";

  await giveSlotBack();
  const meaning = REFUSALS[result.error ?? ""] ?? "failed";
  if (meaning === "failed") console.error(`[plc-newsletter] confirm email didn't send: ${result.reason}`);
  return meaning;
}
