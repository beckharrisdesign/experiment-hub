/**
 * The hub's one Resend sender: lib/email.ts.
 *
 * Etsy Listing Kit and the executive-function assessment each carried their
 * own copy of this until 2026-12-01. These tests pin the shared behaviour, and
 * the last block keeps new copies from creeping back.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { sendEmail } from "@/lib/email";

const MESSAGE = {
  label: "elk",
  from: "Etsy Listing Kit <kit@example.com>",
  to: "buyer@example.com",
  subject: "Your kit is ready",
  html: "<p>ready</p>",
  text: "ready",
};

beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", "re_test_key");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("sendEmail", () => {
  it("returns no-provider and logs what it would have sent when RESEND_API_KEY is unset", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    expect(await sendEmail(MESSAGE)).toEqual({ sent: false, id: null, reason: "no-provider" });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith(
      '[elk email] no provider configured — would send "Your kit is ready" to buyer@example.com',
    );
  });

  it("posts the message to Resend and returns its id", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: "re_1" }) });
    vi.stubGlobal("fetch", fetchMock);

    expect(await sendEmail(MESSAGE)).toEqual({ sent: true, id: "re_1" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.resend.com/emails");
    expect(init.headers).toEqual({ Authorization: "Bearer re_test_key", "Content-Type": "application/json" });
    expect(JSON.parse(init.body)).toEqual({
      from: MESSAGE.from,
      to: [MESSAGE.to],
      subject: MESSAGE.subject,
      html: MESSAGE.html,
      text: MESSAGE.text,
    });
  });

  it("adds reply_to and custom headers only when given", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: "re_2" }) });
    vi.stubGlobal("fetch", fetchMock);

    await sendEmail({ ...MESSAGE, replyTo: "katy@example.com", headers: { "X-Experiment-Id": "etsy-listing-kit" } });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.reply_to).toBe("katy@example.com");
    expect(body.headers).toEqual({ "X-Experiment-Id": "etsy-listing-kit" });
  });

  it("reports the provider's status and a short body when Resend refuses", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 403, text: async () => "domain not verified ".repeat(20) });
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendEmail(MESSAGE);
    expect(result.sent).toBe(false);
    expect(result.reason).toMatch(/^provider 403: domain not verified/);
    expect(result.reason!.length).toBeLessThanOrEqual("provider 403: ".length + 140);
  });

  it("never throws: a network failure comes back as a reason", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("ECONNRESET")));
    expect(await sendEmail(MESSAGE)).toEqual({ sent: false, id: null, reason: "ECONNRESET" });
  });
});

describe("no second copy", () => {
  function sources(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return sources(path);
      return /\.(ts|tsx)$/.test(name) ? [path] : [];
    });
  }

  it("only lib/email.ts calls the Resend API in the hub's app and lib", () => {
    const root = process.cwd();
    const callers = [...sources(join(root, "app")), ...sources(join(root, "lib"))]
      .filter((file) => readFileSync(file, "utf8").includes("api.resend.com"))
      .map((file) => file.slice(root.length + 1));
    expect(callers).toEqual(["lib/email.ts"]);
  });
});
