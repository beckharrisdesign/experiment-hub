// @vitest-environment node
/** Joining and confirming, over the wire (plc-newsletter-resend 4.5 to 4.7). */
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { checkBotId, sendConfirmEmail, addReader } = vi.hoisted(() => ({
  checkBotId: vi.fn(),
  sendConfirmEmail: vi.fn(),
  addReader: vi.fn(),
}));
vi.mock("botid/server", () => ({ checkBotId }));
vi.mock("@/lib/plc-newsletter/send-confirm", () => ({ sendConfirmEmail }));
vi.mock("@/lib/plc-newsletter/reader-list", () => ({ addReader }));

import { POST as join, GET as joinGet } from "@/app/plc-newsletter/join/route";
import { GET as openLinkRoute } from "@/app/plc-newsletter/c/[token]/route";
import { POST as send } from "@/app/plc-newsletter/api/send/route";
import { POST as confirm } from "@/app/plc-newsletter/api/confirm/route";
import { openPending, sealLink, sealPending } from "@/lib/plc-newsletter/token";

const NEWS = "https://news.peaceloveandcompost.com";
const PREVIEW = "https://experiment-abc-katy.vercel.app";
const EMAIL = "reader@example.com";
const DAY = 24 * 60 * 60 * 1000;

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("PLC_NEWSLETTER_SECRET", "a-test-secret-that-is-long-enough-to-use");
  checkBotId.mockResolvedValue({ isBot: false });
  sendConfirmEmail.mockResolvedValue("sent");
  addReader.mockResolvedValue(true);
});
afterEach(() => vi.unstubAllEnvs());

function request(url: string, { cookie, body, form, site = "same-origin" }: { cookie?: string; body?: object; form?: string; site?: string } = {}) {
  return new NextRequest(url, {
    method: "POST",
    headers: {
      host: new URL(url).host,
      "sec-fetch-site": site,
      ...(cookie ? { cookie } : {}),
      "content-type": form === undefined ? "application/json" : "application/x-www-form-urlencoded",
    },
    body: form ?? JSON.stringify(body ?? {}),
  });
}
const cookieOf = (res: Response, name: string) =>
  res.headers.getSetCookie().find((c) => c.startsWith(`${name}=`))?.match(/=([^;]*)/)?.[1] ?? "";

describe("the footer form", () => {
  it("keeps the address out of the page address and sends nothing yet", async () => {
    const res = await join(request(`${NEWS}/plc-newsletter/join`, { form: "email=+Reader%40Example.com" }));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`${NEWS}/check-your-inbox`);
    expect(openPending(cookieOf(res, "plc-address"))).toEqual({ email: EMAIL, sent: false });
    const header = res.headers.getSetCookie().join("\n");
    expect(header).toMatch(/HttpOnly/i);
    expect(header).toMatch(/SameSite=lax/i);
    expect(header).toMatch(/Max-Age=1800/i);
    expect(header).not.toContain("example.com");
    expect(sendConfirmEmail).not.toHaveBeenCalled();
  });

  it("stays on a preview's own address, under the hub's path", async () => {
    const res = await join(request(`${PREVIEW}/plc-newsletter/join`, { form: "email=reader@example.com" }));
    expect(res.headers.get("location")).toBe(`${PREVIEW}/plc-newsletter/check-your-inbox`);
  });

  it("clears the last address when the new one can't be one, so the page asks again", async () => {
    const res = await join(request(`${NEWS}/plc-newsletter/join`, { form: "email=nope" }));
    expect(res.status).toBe(303);
    expect(res.headers.getSetCookie().join()).toMatch(/plc-address=;/);
  });

  it("sends a typed-in address bar visit to the blog", () => {
    expect(joinGet().headers.get("location")).toBe("https://peaceloveandcompost.com/");
  });
});

describe("sending from Check your inbox", () => {
  const pending = (sent = false) => `plc-address=${sealPending({ email: EMAIL, sent })}`;
  const post = (init: Parameters<typeof request>[1], origin = NEWS) => send(request(`${origin}/plc-newsletter/api/send`, init));

  it("sends one email, then remembers it went", async () => {
    const res = await post({ cookie: pending() });
    expect(await res.json()).toEqual({ result: "sent" });
    expect(sendConfirmEmail).toHaveBeenCalledWith(EMAIL, NEWS);
    expect(openPending(cookieOf(res, "plc-address"))).toEqual({ email: EMAIL, sent: true });
  });

  it("doesn't send again when the page is reloaded", async () => {
    expect(await (await post({ cookie: pending(true) })).json()).toEqual({ result: "sent" });
    expect(sendConfirmEmail).not.toHaveBeenCalled();
  });

  it("links to the preview from a preview, and to the real address from production", async () => {
    await post({ cookie: pending() }, PREVIEW);
    expect(sendConfirmEmail).toHaveBeenLastCalledWith(EMAIL, `${PREVIEW}/plc-newsletter`);
    vi.stubEnv("NEXT_PUBLIC_VERCEL_ENV", "production");
    await post({ cookie: pending() }, "https://labs.beckharrisdesign.com");
    expect(sendConfirmEmail).toHaveBeenLastCalledWith(EMAIL, NEWS);
  });

  it("sends nothing for a bot, or when the bot check can't answer", async () => {
    checkBotId.mockResolvedValueOnce({ isBot: true });
    const res = await post({ cookie: pending() });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ result: "failed" });
    checkBotId.mockRejectedValueOnce(new Error("no token"));
    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    expect((await post({ cookie: pending() })).status).toBe(503);
    expect(sendConfirmEmail).not.toHaveBeenCalled();
  });

  it("sends nothing for another site, or with no address waiting", async () => {
    expect((await post({ cookie: pending(), site: "cross-site" })).status).toBe(403);
    expect((await post({})).status).toBe(400);
    expect((await post({ cookie: "plc-address=junk" })).status).toBe(400);
    expect(sendConfirmEmail).not.toHaveBeenCalled();
  });

  it("passes on the other answers without claiming it was sent", async () => {
    for (const result of ["already-sent", "day-full", "failed"]) {
      sendConfirmEmail.mockResolvedValueOnce(result);
      const res = await post({ cookie: pending() });
      expect(await res.json()).toEqual({ result });
      expect(cookieOf(res, "plc-address")).toBe("");
    }
  });

  it("replaces an expired link without saying whose it was", async () => {
    const old = sealLink(EMAIL, Date.now() - 8 * DAY);
    const res = await post({ cookie: `plc-link=${old}`, body: { from: "link" } });
    expect(sendConfirmEmail).toHaveBeenCalledWith(EMAIL, NEWS);
    expect(await res.text()).toBe('{"result":"sent"}');
    expect(res.headers.getSetCookie()).toEqual([]);
  });
});

describe("the link in the email", () => {
  const visit = (token: string, origin = NEWS) =>
    openLinkRoute(new NextRequest(`${origin}/plc-newsletter/c/${token}`, { headers: { host: new URL(origin).host } }), {
      params: Promise.resolve({ token }),
    });

  it("moves the secret part out of the page address and adds nobody", async () => {
    const token = sealLink(EMAIL);
    const res = await visit(token);
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe(`${NEWS}/confirm`);
    expect(cookieOf(res, "plc-link")).toBe(token);
    expect(addReader).not.toHaveBeenCalled();
  });

  it("forgets any earlier link when this one is broken", async () => {
    const res = await visit("not-a-link");
    expect(res.headers.get("location")).toBe(`${NEWS}/confirm`);
    expect(res.headers.getSetCookie().join()).toMatch(/plc-link=;/);
  });
});

describe("confirming", () => {
  const post = (init: Parameters<typeof request>[1]) => confirm(request(`${NEWS}/plc-newsletter/api/confirm`, init));

  it("adds the reader from a good link, and again is fine", async () => {
    const cookie = `plc-link=${sealLink(EMAIL)}`;
    for (let i = 0; i < 2; i++) expect(await (await post({ cookie })).json()).toEqual({ result: "in" });
    expect(addReader).toHaveBeenCalledWith(EMAIL);
  });

  it("adds nobody from an old, broken, missing or cross-site one", async () => {
    expect(await (await post({ cookie: `plc-link=${sealLink(EMAIL, Date.now() - 8 * DAY)}` })).json()).toEqual({ result: "expired" });
    expect(await (await post({ cookie: "plc-link=junk" })).json()).toEqual({ result: "broken" });
    expect(await (await post({})).json()).toEqual({ result: "broken" });
    expect((await post({ cookie: `plc-link=${sealLink(EMAIL)}`, site: "cross-site" })).status).toBe(403);
    // The cookie from Check your inbox is the reader's to see, and must not open the door.
    expect(await (await post({ cookie: `plc-link=${sealPending({ email: EMAIL, sent: true })}` })).json()).toEqual({ result: "broken" });
    expect(addReader).not.toHaveBeenCalled();
  });

  it("never says they're in when Resend didn't take them", async () => {
    addReader.mockResolvedValue(false);
    const res = await post({ cookie: `plc-link=${sealLink(EMAIL)}` });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ result: "failed" });
  });
});
