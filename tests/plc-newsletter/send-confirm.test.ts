// @vitest-environment node
/** Sending the confirm email (plc-newsletter-resend 4.3 and 4.4). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { takeSlot, giveSlotBack } = vi.hoisted(() => ({ takeSlot: vi.fn(), giveSlotBack: vi.fn() }));
vi.mock("@/lib/plc-newsletter/daily-limit", () => ({ takeSlot, giveSlotBack }));

import { sendConfirmEmail } from "@/lib/plc-newsletter/send-confirm";
import { openLink } from "@/lib/plc-newsletter/token";

const EMAIL = "reader@example.com";
const ORIGIN = "https://news.peaceloveandcompost.com";
const NOW = Date.UTC(2027, 0, 4, 18);

const logged: string[] = [];
let fetchMock: ReturnType<typeof vi.fn>;
const answer = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

beforeEach(() => {
  vi.clearAllMocks();
  logged.length = 0;
  vi.stubEnv("PLC_NEWSLETTER_SECRET", "a-test-secret-that-is-long-enough-to-use");
  vi.stubEnv("PLC_NEWSLETTER_RESEND_KEY", "re_plc_test");
  vi.stubEnv("RESEND_API_KEY", "re_hub_other");
  takeSlot.mockResolvedValue("taken");
  giveSlotBack.mockResolvedValue(undefined);
  fetchMock = vi.fn().mockResolvedValue(answer(200, { id: "email_1" }));
  vi.stubGlobal("fetch", fetchMock);
  for (const level of ["log", "info", "warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation((...args) => void logged.push(args.map(String).join(" ")));
  }
});
afterEach(() => {
  expect(logged.join("\n")).not.toContain(EMAIL);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const sentBody = () => JSON.parse(fetchMock.mock.calls[0][1].body);
const sentHeaders = () => fetchMock.mock.calls[0][1].headers;

describe("sendConfirmEmail", () => {
  it("sends one email with this newsletter's own key, never the hub's", async () => {
    expect(await sendConfirmEmail(EMAIL, ORIGIN, NOW)).toBe("sent");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sentHeaders().Authorization).toBe("Bearer re_plc_test");
    expect(sentBody()).toMatchObject({
      from: "Katy at Peace Love & Compost <katy@news.peaceloveandcompost.com>",
      to: [EMAIL],
      reply_to: "hello@peaceloveandcompost.com",
      subject: "One tap to get my garden emails",
    });
  });

  it("puts a working link in both versions, with no address in it", async () => {
    await sendConfirmEmail(EMAIL, ORIGIN, NOW);
    for (const part of [sentBody().html, sentBody().text] as string[]) {
      const link = part.match(/https:\/\/news\.peaceloveandcompost\.com\/c\/([A-Za-z0-9_-]+)/);
      expect(openLink(link?.[1], NOW)).toEqual({ state: "good", email: EMAIL });
      expect(part).not.toContain(EMAIL);
    }
  });

  it("marks the send so Resend refuses a second one within 24 hours, without showing the address", async () => {
    await sendConfirmEmail(EMAIL, ORIGIN, NOW);
    const key = sentHeaders()["Idempotency-Key"];
    expect(key).toMatch(/^plc-confirm-[a-f0-9]{64}$/);
    fetchMock.mockClear();
    await sendConfirmEmail(EMAIL, ORIGIN, NOW + 1000);
    expect(sentHeaders()["Idempotency-Key"]).toBe(key);
    fetchMock.mockClear();
    await sendConfirmEmail("someone@example.com", ORIGIN, NOW);
    expect(sentHeaders()["Idempotency-Key"]).not.toBe(key);
  });

  it("says already sent when Resend refuses the repeat, and gives the day's count back", async () => {
    for (const name of ["invalid_idempotent_request", "concurrent_idempotent_requests"]) {
      giveSlotBack.mockClear();
      fetchMock.mockResolvedValueOnce(answer(409, { name, message: "used before" }));
      expect(await sendConfirmEmail(EMAIL, ORIGIN, NOW)).toBe("already-sent");
      expect(giveSlotBack).toHaveBeenCalledTimes(1);
    }
  });

  it("sends nothing once the day's 50 are used", async () => {
    takeSlot.mockResolvedValue("full");
    expect(await sendConfirmEmail(EMAIL, ORIGIN, NOW)).toBe("day-full");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(giveSlotBack).not.toHaveBeenCalled();
  });

  it("treats Resend's own daily limit as a full day", async () => {
    fetchMock.mockResolvedValue(answer(429, { name: "daily_quota_exceeded", message: "" }));
    expect(await sendConfirmEmail(EMAIL, ORIGIN, NOW)).toBe("day-full");
  });

  it("says it failed, and logs why without the address, when anything breaks", async () => {
    fetchMock.mockResolvedValueOnce(answer(422, { name: "validation_error", message: `Invalid to: ${EMAIL}` }));
    expect(await sendConfirmEmail(EMAIL, ORIGIN, NOW)).toBe("failed");
    expect(logged.join("\n")).toContain("validation_error");

    fetchMock.mockRejectedValueOnce(new Error(`socket closed for ${EMAIL}`));
    expect(await sendConfirmEmail(EMAIL, ORIGIN, NOW)).toBe("failed");
    expect(giveSlotBack).toHaveBeenCalledTimes(2);
  });

  it("fails rather than send uncounted when the counter can't be reached", async () => {
    takeSlot.mockResolvedValue("unavailable");
    expect(await sendConfirmEmail(EMAIL, ORIGIN, NOW)).toBe("failed");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("fails without a key or a secret, and never falls back to the hub's key", async () => {
    vi.stubEnv("PLC_NEWSLETTER_RESEND_KEY", "");
    expect(await sendConfirmEmail(EMAIL, ORIGIN, NOW)).toBe("failed");
    vi.stubEnv("PLC_NEWSLETTER_RESEND_KEY", "re_plc_test");
    vi.stubEnv("PLC_NEWSLETTER_SECRET", "");
    expect(await sendConfirmEmail(EMAIL, ORIGIN, NOW)).toBe("failed");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(takeSlot).not.toHaveBeenCalled();
  });
});
