// @vitest-environment node
/** Adding a confirmed reader to the Resend list (plc-newsletter-resend 4.7). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/plc-newsletter/config", async (original) => ({
  ...(await original<typeof import("@/lib/plc-newsletter/config")>()),
  RESEND_LIST_ID: "list-1",
}));
import { addReader } from "@/lib/plc-newsletter/reader-list";

const EMAIL = "reader@example.com";
const logged: string[] = [];
let fetchMock: ReturnType<typeof vi.fn>;
const answer = (status: number, body: unknown = {}) => new Response(JSON.stringify(body), { status });
const calls = () => fetchMock.mock.calls.map(([url, init]) => [init.method, url, init.body && JSON.parse(init.body)]);

beforeEach(() => {
  logged.length = 0;
  vi.stubEnv("PLC_NEWSLETTER_RESEND_KEY", "re_plc_test");
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation((...args) => void logged.push(args.map(String).join(" ")));
});
afterEach(() => {
  expect(logged.join("\n")).not.toContain(EMAIL);
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("addReader", () => {
  it("adds the reader to the list, then makes sure they get the emails", async () => {
    fetchMock.mockResolvedValueOnce(answer(201, { id: "contact-1" })).mockResolvedValueOnce(answer(200));
    expect(await addReader(EMAIL)).toBe(true);
    expect(calls()).toEqual([
      ["POST", "https://api.resend.com/contacts", { email: EMAIL, unsubscribed: false, segments: [{ id: "list-1" }] }],
      ["PATCH", "https://api.resend.com/contacts/contact-1", { unsubscribed: false }],
    ]);
  });

  it("brings back a reader Resend already knows, once, on the same list", async () => {
    fetchMock
      .mockResolvedValueOnce(answer(409, { name: "validation_error", message: `${EMAIL} exists` }))
      .mockResolvedValueOnce(answer(200, { id: "contact-1" }))
      .mockResolvedValueOnce(answer(200));
    expect(await addReader(EMAIL)).toBe(true);
    expect(calls().slice(1)).toEqual([
      ["PATCH", "https://api.resend.com/contacts/reader%40example.com", { unsubscribed: false }],
      ["POST", "https://api.resend.com/contacts/contact-1/segments/list-1", undefined],
    ]);
  });

  it("says no when Resend does, so the page never claims they're in", async () => {
    fetchMock.mockResolvedValue(answer(500, { name: "application_error", message: EMAIL }));
    expect(await addReader(EMAIL)).toBe(false);
    fetchMock.mockRejectedValue(new Error(EMAIL));
    expect(await addReader(EMAIL)).toBe(false);
    vi.stubEnv("PLC_NEWSLETTER_RESEND_KEY", "");
    fetchMock.mockClear();
    expect(await addReader(EMAIL)).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
