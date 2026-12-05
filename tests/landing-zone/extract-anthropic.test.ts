// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { extractEvents, extractModel, extractProvider } from "@/lib/landing-zone/extract";
import { anthropicContent, ANTHROPIC_SCHEMA } from "@/lib/landing-zone/extract-anthropic";

// Dropzone can read with Anthropic instead of OpenAI; OpenRouter joins the same way later.

function anthropicReply(body: Record<string, unknown>) {
  return new Response(
    JSON.stringify({
      id: "msg_1",
      type: "message",
      role: "assistant",
      model: "claude-opus-5-5",
      stop_reason: "end_turn",
      usage: { input_tokens: 3100, output_tokens: 240 },
      ...body,
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}
const EVENTS = { events: [{ title: "Picture day", date: "2027-02-03", start: "08:15", end: null, allDay: false }] };

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  delete process.env.DROPZONE_PROVIDER;
  delete process.env.DROPZONE_ANTHROPIC_MODEL;
  process.env.OPENAI_API_KEY = "sk-test";
  process.env.ANTHROPIC_API_KEY = "sk-ant-test";
  fetchMock = vi.fn(async () => anthropicReply({ content: [{ type: "text", text: JSON.stringify(EVENTS) }] }));
});
afterEach(() => {
  delete process.env.ANTHROPIC_API_KEY;
});

describe("choosing a provider", () => {
  it("uses Anthropic when its key is set, OpenAI otherwise, and DROPZONE_PROVIDER wins", () => {
    expect(extractProvider()).toBe("anthropic");
    delete process.env.ANTHROPIC_API_KEY;
    expect(extractProvider()).toBe("openai");
    process.env.ANTHROPIC_API_KEY = "sk-ant-test";
    process.env.DROPZONE_PROVIDER = "openai";
    expect(extractProvider()).toBe("openai");
  });

  it("defaults to Claude Opus 5.5, overridable with DROPZONE_ANTHROPIC_MODEL", () => {
    expect(extractModel("anthropic")).toBe("claude-opus-5-5");
    process.env.DROPZONE_ANTHROPIC_MODEL = "claude-sonnet-5-5";
    expect(extractModel("anthropic")).toBe("claude-sonnet-5-5");
  });
});

describe("reading with Anthropic", () => {
  it("sends the instructions, the events schema and a server-side fallback, and returns the events", async () => {
    const { events, usage } = await extractEvents({ kind: "text", text: "Picture day Feb 3 at 8:15" }, "2026-12-04", fetchMock);
    expect(events).toEqual([{ title: "Picture day", date: "2027-02-03", start: "08:15", end: null, allDay: false }]);
    expect(usage).toEqual({ inputTokens: 3100, outputTokens: 240 });

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/^https:\/\/api\.anthropic\.com\/v1\/messages/);
    const headers = new Headers(init.headers);
    expect(headers.get("x-api-key")).toBe("sk-ant-test");
    expect(headers.get("anthropic-beta")).toContain("server-side-fallback-2026-07-01");
    const body = JSON.parse(init.body);
    expect(body.model).toBe("claude-opus-5-5");
    expect(body.system).toMatch(/list every dated event/);
    expect(body.output_config.format).toEqual({ type: "json_schema", schema: ANTHROPIC_SCHEMA });
    expect(body.fallbacks).toBe("default");
  });

  it("names Dropzone's workspace on every request, as the org-scoped key needs", async () => {
    process.env.ANTHROPIC_WORKSPACE_DROPZONE = "wrkspc_dropzone";
    try {
      await extractEvents({ kind: "text", text: "Picture day Feb 3 at 8:15" }, "2026-12-04", fetchMock);
      const headers = new Headers(fetchMock.mock.calls[0][1].headers);
      expect(headers.get("anthropic-workspace-id")).toBe("wrkspc_dropzone");
    } finally {
      delete process.env.ANTHROPIC_WORKSPACE_DROPZONE;
    }
  });

  it("sends a PDF as a document and images as image blocks in order, then the ask", () => {
    const pdf = anthropicContent({ kind: "pdf", bytes: new Uint8Array([37, 80, 68, 70]) }, "2026-12-04");
    expect(pdf[0]).toMatchObject({ type: "document", source: { type: "base64", media_type: "application/pdf" } });
    expect(pdf[1]).toMatchObject({ type: "text", text: expect.stringMatching(/in this PDF/) });

    const shots = anthropicContent(
      {
        kind: "images",
        images: [
          { bytes: new Uint8Array([1]), mime: "image/png" },
          { bytes: new Uint8Array([2]), mime: "image/jpeg" },
        ],
      },
      "2026-12-04",
    );
    expect(shots.map((b) => (b.type === "image" && b.source.type === "base64" ? b.source.media_type : b.type))).toEqual([
      "image/png",
      "image/jpeg",
      "text",
    ]);
    expect(shots[2]).toMatchObject({ text: expect.stringMatching(/list each event once/) });
  });

  it("makes nullable times anyOf string or null", () => {
    const item = ANTHROPIC_SCHEMA.properties.events.items.properties;
    expect(item.start).toMatchObject({ anyOf: [{ type: "string" }, { type: "null" }] });
    expect(item.end).toMatchObject({ anyOf: [{ type: "string" }, { type: "null" }] });
  });

  it("treats a refusal as a failed read, not an empty list", async () => {
    fetchMock = vi.fn(async () => anthropicReply({ stop_reason: "refusal", content: [] }));
    await expect(extractEvents({ kind: "text", text: "x" }, "2026-12-04", fetchMock)).rejects.toThrow(/declined/);
  });

  it("says only the status when Anthropic errors, never the body", async () => {
    fetchMock = vi.fn(
      async () => new Response(JSON.stringify({ type: "error", error: { type: "invalid_request_error", message: "quoted input" } }), { status: 400 }),
    );
    const error = await extractEvents({ kind: "text", text: "x" }, "2026-12-04", fetchMock).catch((e: Error) => e);
    expect(String(error)).toMatch(/\(400\)/);
    expect(String(error)).not.toMatch(/quoted input/);
  });
});
