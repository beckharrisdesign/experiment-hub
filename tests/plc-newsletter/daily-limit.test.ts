// @vitest-environment node
/** The 50 a day counter (plc-newsletter-resend 4.4; design decision 5). */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const { rpc, createAdminSupabaseClient } = vi.hoisted(() => {
  const rpc = vi.fn();
  return { rpc, createAdminSupabaseClient: vi.fn(() => ({ rpc }) as unknown) };
});
vi.mock("@/lib/supabase-admin", () => ({ createAdminSupabaseClient }));

import { DAILY_LIMIT, giveSlotBack, takeSlot } from "@/lib/plc-newsletter/daily-limit";

beforeEach(() => {
  vi.clearAllMocks();
  createAdminSupabaseClient.mockReturnValue({ rpc });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("the daily counter", () => {
  it("allows 50 a day, and asks with nothing but the limit", async () => {
    expect(DAILY_LIMIT).toBe(50);
    rpc.mockResolvedValue({ data: true, error: null });
    expect(await takeSlot()).toBe("taken");
    expect(rpc).toHaveBeenCalledWith("plc_newsletter_take_slot", { p_limit: 50 });
  });

  it("is full when the database says so", async () => {
    rpc.mockResolvedValue({ data: false, error: null });
    expect(await takeSlot()).toBe("full");
  });

  it("is unavailable, not open, when the database can't answer", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "down" } });
    expect(await takeSlot()).toBe("unavailable");
    rpc.mockRejectedValue(new Error("down"));
    expect(await takeSlot()).toBe("unavailable");
    createAdminSupabaseClient.mockReturnValue(null);
    expect(await takeSlot()).toBe("unavailable");
  });

  it("gives one back, and never throws doing it", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await giveSlotBack();
    expect(rpc).toHaveBeenCalledWith("plc_newsletter_give_slot_back");
    rpc.mockRejectedValue(new Error("down"));
    await expect(giveSlotBack()).resolves.toBeUndefined();
  });
});

describe("the migration", () => {
  const sql = readFileSync(join(__dirname, "../../supabase/migrations/041_plc_newsletter_daily.sql"), "utf8");

  it("holds a date and a number, counted on UTC days like Resend's, and no address", () => {
    const table = sql.match(/create table if not exists public\.plc_newsletter_daily \(([\s\S]*?)\n\);/)?.[1] ?? "";
    const columns = table.split("\n").map((l) => l.trim().split(/\s+/)[0]).filter((c) => /^[a-z]/.test(c));
    expect(columns).toEqual(["day", "sent"]);
    expect(sql).toContain("at time zone 'utc'");
  });

  it("is closed to everyone but the server", () => {
    expect(sql).toContain("alter table public.plc_newsletter_daily enable row level security");
    expect(sql).toMatch(/revoke all on public\.plc_newsletter_daily from public, anon, authenticated/);
    for (const fn of ["plc_newsletter_take_slot\\(integer\\)", "plc_newsletter_give_slot_back\\(\\)"]) {
      expect(sql).toMatch(new RegExp(`revoke all on function public\\.${fn} from public, anon, authenticated`));
      expect(sql).toMatch(new RegExp(`grant execute on function public\\.${fn} to service_role`));
    }
  });
});
