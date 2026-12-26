/**
 * At most 50 confirm emails a day (plc-newsletter-resend, design decision 5),
 * so signups can never use up the 100 a day Resend allows all of Katy's apps.
 *
 * One number per day in Supabase (migration 041), on UTC days because Resend's
 * day ends at midnight UTC. No addresses. A slot is taken before the send, so
 * two readers at once can't both be number 50, and given back if nothing went.
 */
import { createAdminSupabaseClient } from "../supabase-admin";

export const DAILY_LIMIT = 50;

/** `unavailable` means the count couldn't be read. Callers send nothing: uncounted is unlimited. */
export type Slot = "taken" | "full" | "unavailable";

export async function takeSlot(): Promise<Slot> {
  try {
    const supabase = createAdminSupabaseClient();
    if (!supabase) {
      console.error("[plc-newsletter] the daily counter isn't set up here");
      return "unavailable";
    }
    const { data, error } = await supabase.rpc("plc_newsletter_take_slot", { p_limit: DAILY_LIMIT });
    if (error) {
      console.error(`[plc-newsletter] the daily counter didn't answer: ${error.message}`);
      return "unavailable";
    }
    return data === true ? "taken" : "full";
  } catch {
    console.error("[plc-newsletter] the daily counter can't be reached");
    return "unavailable";
  }
}

export async function giveSlotBack(): Promise<void> {
  try {
    await createAdminSupabaseClient()?.rpc("plc_newsletter_give_slot_back");
  } catch {
    // One slot fewer today; nothing else depends on it.
    console.error("[plc-newsletter] couldn't give a slot back");
  }
}
