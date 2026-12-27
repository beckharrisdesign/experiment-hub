/**
 * Puts a confirmed reader on the Resend list (plc-newsletter-resend 4.7). The
 * address goes to Resend and nowhere else: failures are logged by name only.
 */
import { RESEND_API } from "../email";
import { RESEND_LIST_ID } from "./config";

const CONTACTS = `${RESEND_API}/contacts`;

/** True once they're on the list and will get the emails. Joining twice is joining once. */
export async function addReader(email: string): Promise<boolean> {
  const key = process.env.PLC_NEWSLETTER_RESEND_KEY;
  if (!key || !RESEND_LIST_ID) {
    console.error("[plc-newsletter] the Resend key or list isn't set, so nobody can be added");
    return false;
  }
  const call = (method: string, path: string, body?: object) =>
    fetch(`${CONTACTS}${path}`, {
      method,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  const fail = async (step: string, res: Response) => {
    const { name } = (await res.json().catch(() => ({}))) as { name?: string };
    console.error(`[plc-newsletter] ${step} failed: ${res.status} ${name ?? ""}`);
    return false;
  };

  try {
    const created = await call("POST", "", { email, unsubscribed: false, segments: [{ id: RESEND_LIST_ID }] });
    if (created.ok) {
      // Someone who left and came back: make sure they're not still marked as gone.
      const { id } = (await created.json()) as { id: string };
      const updated = await call("PATCH", `/${id}`, { unsubscribed: false });
      return updated.ok || fail("confirming", updated);
    }
    // Resend's docs don't say what it answers for an address it already has.
    // If it refuses, update that reader instead of adding a second.
    const updated = await call("PATCH", `/${encodeURIComponent(email)}`, { unsubscribed: false });
    if (!updated.ok) return fail("adding", created);
    const { id } = (await updated.json()) as { id: string };
    const listed = await call("POST", `/${id}/segments/${RESEND_LIST_ID}`);
    return listed.ok || fail("listing", listed);
  } catch {
    console.error("[plc-newsletter] Resend can't be reached");
    return false;
  }
}
