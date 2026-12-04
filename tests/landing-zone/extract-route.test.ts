import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { PDFDocument } from "pdf-lib";

// 1.8 No copy is kept: fail loudly if the route touches the database or disk.
const { dbTouched } = vi.hoisted(() => ({ dbTouched: vi.fn() }));
vi.mock("@/lib/supabase", () => new Proxy({}, { get: () => dbTouched }));
vi.mock("node:fs", async (orig) => {
  const real = await orig<typeof import("node:fs")>();
  return { ...real, writeFile: dbTouched, writeFileSync: dbTouched, createWriteStream: dbTouched, promises: { ...real.promises, writeFile: dbTouched } };
});
vi.mock("node:fs/promises", async (orig) => {
  const real = await orig<typeof import("node:fs/promises")>();
  return { ...real, writeFile: dbTouched, appendFile: dbTouched };
});

import { POST } from "@/app/pdf-to-calendar/api/extract/route";
import { extractRequest } from "@/lib/landing-zone/extract";

async function pdfBytes(pages: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) doc.addPage();
  return doc.save();
}

let ipSeq = 0;
function req(body: Uint8Array, ip?: string) {
  return {
    arrayBuffer: async () => body.slice().buffer,
    headers: new Headers({
      "x-forwarded-for": ip ?? `10.1.0.${++ipSeq}`,
      "content-type": "application/pdf",
      "content-length": String(body.byteLength),
    }),
  } as never;
}

function openAiReply(events: unknown[]) {
  return new Response(
    JSON.stringify({
      output: [{ content: [{ type: "output_text", text: JSON.stringify({ events }) }] }],
      usage: { input_tokens: 4200, output_tokens: 310 },
    }),
    { status: 200, headers: { "content-type": "application/json" } },
  );
}

const SCHOOL_EVENTS = [
  { title: "No school, teacher in-service", date: "2027-01-18", start: null, end: null, allDay: true },
  { title: "Picture day", date: "2027-02-03", start: "08:15", end: null, allDay: false },
];

let fetchMock: ReturnType<typeof vi.fn>;
let logSpy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  process.env.OPENAI_API_KEY = "sk-test";
  delete process.env.PDF_TO_CALENDAR_MODEL;
  fetchMock = vi.fn(async () => openAiReply(SCHOOL_EVENTS));
  vi.stubGlobal("fetch", fetchMock);
  logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  dbTouched.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /pdf-to-calendar/api/extract", () => {
  it("returns one event per date the model found (1.1)", async () => {
    const res = await POST(req(await pdfBytes(2)));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.events).toEqual(SCHOOL_EVENTS);
  });

  it("sends the PDF as input_file with store off, a strict schema, today's date and the default model (D2)", async () => {
    await POST(req(await pdfBytes(1)));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.openai.com/v1/responses");
    const body = JSON.parse(init.body);
    expect(body.model).toBe("gpt-6.2-sol");
    expect(body.store).toBe(false);
    expect(body.text.format.type).toBe("json_schema");
    expect(body.text.format.strict).toBe(true);
    const content = body.input[0].content;
    expect(content[0].type).toBe("input_file");
    expect(content[0].file_data).toMatch(/^data:application\/pdf;base64,JVBERi0/);
    expect(content[0].filename).toBe("upload.pdf");
    const prompt = content.find((c: { type: string }) => c.type === "input_text").text;
    expect(prompt).toMatch(/Today is \d{4}-\d{2}-\d{2}/);
  });

  it("uses PDF_TO_CALENDAR_MODEL when set", () => {
    process.env.PDF_TO_CALENDAR_MODEL = "gpt-test";
    expect(extractRequest(new Uint8Array([1]), "2026-12-04").model).toBe("gpt-test");
  });

  it("returns an empty list when the PDF has no dates (1.3)", async () => {
    fetchMock.mockResolvedValueOnce(openAiReply([]));
    const res = await POST(req(await pdfBytes(1)));
    expect(res.status).toBe(200);
    expect((await res.json()).events).toEqual([]);
  });

  it("drops rows the model got malformed rather than passing them on", async () => {
    fetchMock.mockResolvedValueOnce(
      openAiReply([...SCHOOL_EVENTS, { title: "Bad", date: "Jan 5", start: null, end: null, allDay: true }, { title: "", date: "2027-01-01", start: null, end: null, allDay: true }]),
    );
    const json = await (await POST(req(await pdfBytes(1)))).json();
    expect(json.events).toHaveLength(2);
  });

  it("re-checks the limits on the server: not a PDF (1.2)", async () => {
    const res = await POST(req(new TextEncoder().encode("hello, not a pdf")));
    expect(res.status).toBe(415);
    expect((await res.json()).limit).toBe("type");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("re-checks the limits on the server: over 10 pages (1.2)", async () => {
    const res = await POST(req(await pdfBytes(11)));
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.limit).toBe("pages");
    expect(json.message).toMatch(/11 pages/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("re-checks the limits on the server: over 10 MB (1.2)", async () => {
    const big = new Uint8Array(10 * 1024 * 1024 + 1);
    big.set(new TextEncoder().encode("%PDF-1.7"));
    const res = await POST(req(big));
    expect(res.status).toBe(413);
    expect((await res.json()).limit).toBe("size");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses the sixth upload in an hour before calling the model, with a retry time (1.4)", async () => {
    const ip = "203.0.113.7";
    const pdf = await pdfBytes(1);
    for (let i = 0; i < 5; i++) expect((await POST(req(pdf, ip))).status).toBe(200);
    const sixth = await POST(req(pdf, ip));
    expect(sixth.status).toBe(429);
    const json = await sixth.json();
    expect(typeof json.retryAt).toBe("number");
    expect(json.retryAt).toBeGreaterThan(Date.now());
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it("says extraction failed, without detail, when OpenAI refuses", async () => {
    fetchMock.mockResolvedValueOnce(new Response("nope", { status: 500 }));
    const res = await POST(req(await pdfBytes(1)));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBeTruthy();
  });

  it("keeps nothing: no database or disk writes, and logs carry counts only (1.8, D3)", async () => {
    const pdf = await pdfBytes(3);
    await POST(req(pdf));
    expect(dbTouched).not.toHaveBeenCalled();
    const logged = logSpy.mock.calls.map((c) => c.join(" ")).join("\n");
    expect(logged).toMatch(/pages=3/);
    expect(logged).toMatch(/events=2/);
    expect(logged).toMatch(/tokens_in=4200/);
    expect(logged).not.toMatch(/Picture day|teacher|JVBERi0/);
  });
});
