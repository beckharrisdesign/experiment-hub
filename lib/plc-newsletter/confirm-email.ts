/**
 * The confirm email (plc-newsletter-resend 4.10; Figma page 02.3, "3 Confirm
 * email"). Words approved by Katy on 2026-12-26 (design.md, "Words for
 * approval").
 */
import { EMAIL_PICTURES, SITE_NAME } from "./brand";
import { button, emailFrame, escapeHtml as e, type } from "./email-frame";

export const CONFIRM_SUBJECT = "One tap to get my garden emails";

const HEADING = "One tap and you’re in";
const WHY = `You asked for new posts from ${SITE_NAME}. Tap the button and I’ll email you about once a week with what to do in the garden, plus any new posts.`;
const YES = "Yes, sign me up";
const SMALL = "works for 7 days. If you didn’t ask for this, ignore this email and you won’t be added.";
const TAGLINE = "Central Texas vegetable gardening, month by month.";
const REPLY = "Questions? Just reply. It comes to me.";

export function confirmEmail(link: string): { subject: string; html: string; text: string } {
  const html = emailFrame({
    subject: CONFIRM_SUBJECT,
    florals: EMAIL_PICTURES.waitingRow,
    body: [
      type("h1", e(HEADING)),
      type("body", e(WHY), { above: 24 }),
      button(link, YES),
      type("small", e(`The button ${SMALL}`), { above: 24 }),
      type("body", "Katy", { above: 24 }),
    ],
    footer: [type("small", e(TAGLINE), { onBlack: true }), type("small", e(REPLY), { above: 8, onBlack: true })],
  });
  const text = [HEADING, WHY, `${YES}:\n${link}`, `The link ${SMALL}`, "Katy", `${TAGLINE}\n${REPLY}`].join("\n\n");
  return { subject: CONFIRM_SUBJECT, html, text };
}
