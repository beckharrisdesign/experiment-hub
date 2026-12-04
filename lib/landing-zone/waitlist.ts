/**
 * The early-access offer under the tool (design D6). Posts to the shared
 * signup API — no new route, no new table — and fires `waitlist_join` once,
 * only on a 200. Price and offer copy are placeholders until Katy's pass.
 */
import { track, visitAttribution, EXPERIMENT_SLUG } from "./analytics";

export const OFFER_PRICE_USD = 70;
export const OFFER = "Forward school emails to one address";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function emailProblem(raw: string): string | null {
  const email = raw.trim();
  if (!email) return "Enter your email.";
  if (!EMAIL.test(email)) return "Enter a valid email address.";
  return null;
}

export type JoinResult = { ok: true } | { ok: false; fieldError?: string; formError?: string };

export async function joinWaitlist(raw: string, fetchImpl: typeof fetch = fetch): Promise<JoinResult> {
  const problem = emailProblem(raw);
  if (problem) return { ok: false, fieldError: problem };

  let response: Response;
  try {
    response = await fetchImpl("/api/landing-submission", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        experiment: EXPERIMENT_SLUG,
        source: "pdf-to-calendar",
        email: raw.trim(),
        offer: OFFER,
        price_usd: OFFER_PRICE_USD,
        ...visitAttribution(),
      }),
    });
  } catch {
    return { ok: false, formError: "That didn't go through. Check your connection and try again." };
  }

  if (response.status === 200) {
    track("waitlist_join", { price: OFFER_PRICE_USD });
    return { ok: true };
  }
  if (response.status === 400) {
    return { ok: false, fieldError: "Enter a valid email address." };
  }
  return { ok: false, formError: "That didn't go through. Please try again in a minute." };
}
