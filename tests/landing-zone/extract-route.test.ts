// @vitest-environment node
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

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 16]);

let ipSeq = 0;
/** A form upload, as the page sends it (design D2). */
function send(fields: Array<[string, Uint8Array | string]>, ip?: string) {
  const form = new FormData();
  fields.forEach(([name, value], i) =>
    typeof value === "string" ? form.append(name, value) : form.append(name, new Blob([value.slice()]), `${name}-${i + 1}`),
  );
  return new Request("http://localhost/pdf-to-calendar/api/extract", {
    method: "POST",
    body: form,
    headers: { "x-forwarded-for": ip ?? `10.1.0.${++ipSeq}` },
  }) as never;
}
const req = (pdf: Uint8Array, ip?: string) => send([["pdf", pdf]], ip);
const images = (n: number, ip?: string) => send(Array.from({ length: n }, (_, i) => ["image", i % 2 ? JPEG : PNG]), ip);

function sentContent(): Array<Record<string, string>> {
  return JSON.parse(fetchMock.mock.calls[0][1].body).input[0].content;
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
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.DROPZONE_PROVIDER;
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
  it("returns one event per date the model found in a PDF (1.1)", async () => {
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
    const prompt = content.find((c: { type: string; text: string }) => c.type === "input_text").text;
    expect(prompt).toMatch(/Today is \d{4}-\d{2}-\d{2}/);
  });

  it("uses PDF_TO_CALENDAR_MODEL when set", () => {
    process.env.PDF_TO_CALENDAR_MODEL = "gpt-test";
    expect(extractRequest({ kind: "text", text: "x" }, "2026-12-04").model).toBe("gpt-test");
  });

  it("returns an empty list when the PDF has no dates (1.8)", async () => {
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

  it("re-checks the limits on the server: not a PDF (1.7)", async () => {
    const res = await POST(req(new TextEncoder().encode("hello, not a pdf")));
    expect(res.status).toBe(415);
    expect((await res.json()).limit).toBe("type");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("re-checks the limits on the server: over 10 pages (1.7)", async () => {
    const res = await POST(req(await pdfBytes(11)));
    expect(res.status).toBe(422);
    const json = await res.json();
    expect(json.limit).toBe("pages");
    expect(json.message).toMatch(/11 pages/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("re-checks the limits on the server: over 4 MB (1.7)", async () => {
    const big = new Uint8Array(4 * 1024 * 1024 + 1);
    big.set(new TextEncoder().encode("%PDF-1.7"));
    const res = await POST(req(big));
    expect(res.status).toBe(413);
    expect((await res.json()).limit).toBe("size");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("takes a PDF of exactly 4 MB, though the form envelope around it is larger (1.7)", async () => {
    const pdf = await pdfBytes(1);
    const exact = new Uint8Array(4 * 1024 * 1024);
    exact.fill(0x20);
    exact.set(pdf);
    const form = new FormData();
    form.append("pdf", new Blob([exact]), "upload.pdf");
    const body = new Uint8Array(await new Response(form).arrayBuffer());
    expect(body.byteLength).toBeGreaterThan(4 * 1024 * 1024);
    const res = await POST(
      new Request("http://localhost/pdf-to-calendar/api/extract", {
        method: "POST",
        body: form,
        headers: { "x-real-ip": "10.9.9.9", "content-length": String(body.byteLength) },
      }) as never,
    );
    expect(res.status).toBe(200);
  });

  it("refuses the sixth upload in an hour before calling the model, with a retry time (1.10)", async () => {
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

  it("reads a screenshot: one input_image, high detail, with the PDF's schema (1.2)", async () => {
    const res = await POST(images(1));
    expect(res.status).toBe(200);
    expect((await res.json()).events).toEqual(SCHOOL_EVENTS);
    const content = sentContent();
    expect(content[0]).toMatchObject({ type: "input_image", detail: "high" });
    expect(content[0].image_url).toMatch(/^data:image\/png;base64,/);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).store).toBe(false);
  });

  it("sends several screenshots in one call, in order, telling the model they may overlap (1.4, D1)", async () => {
    await POST(images(3));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const content = sentContent();
    const imgs = content.filter((c) => c.type === "input_image");
    expect(imgs.map((c) => c.image_url.slice(0, 15))).toEqual(["data:image/png;", "data:image/jpeg", "data:image/png;"]);
    const prompt = content.find((c) => c.type === "input_text")!.text;
    expect(prompt).toMatch(/3 images/);
    expect(prompt).toMatch(/overlapping/);
    expect(prompt).toMatch(/once/);
  });

  it("reads pasted text as input_text (1.3)", async () => {
    const res = await POST(send([["text", "Picture day is Feb 3 at 8:15."]]));
    expect(res.status).toBe(200);
    const content = sentContent();
    expect(content.every((c) => c.type === "input_text")).toBe(true);
    expect(content[0].text).toMatch(/Picture day is Feb 3/);
  });

  it("returns an empty list when a screenshot or paste has no dates (1.9)", async () => {
    fetchMock.mockResolvedValueOnce(openAiReply([]));
    expect((await (await POST(images(2))).json()).events).toEqual([]);
    fetchMock.mockResolvedValueOnce(openAiReply([]));
    expect((await (await POST(send([["text", "See you soon!"]]))).json()).events).toEqual([]);
  });

  it("refuses a sixth image (1.5)", async () => {
    const res = await POST(images(6));
    expect(res.status).toBe(422);
    expect((await res.json()).limit).toBe("count");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses a PDF mixed with images (1.5)", async () => {
    const res = await POST(send([["image", PNG], ["pdf", await pdfBytes(1)]]));
    expect(res.status).toBe(422);
    expect((await res.json()).limit).toBe("mix");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses an image that isn't a PNG, JPEG or WebP, whatever it's called (1.7)", async () => {
    const res = await POST(send([["image", new TextEncoder().encode("GIF89a....")]]));
    expect(res.status).toBe(415);
    expect((await res.json()).limit).toBe("type");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses images over 4 MB together (1.7)", async () => {
    const big = new Uint8Array(2.5 * 1024 * 1024);
    big.set(PNG);
    const res = await POST(send([["image", big], ["image", big]]));
    expect(res.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses pasted text over 20,000 characters (1.7)", async () => {
    const res = await POST(send([["text", "x".repeat(20_001)]]));
    expect(res.status).toBe(422);
    expect((await res.json()).limit).toBe("length");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("counts a 5-image read once against the hourly limit (1.10, D7)", async () => {
    const ip = "203.0.113.42";
    for (let i = 0; i < 5; i++) expect((await POST(images(5, ip))).status).toBe(200);
    const sixth = await POST(images(1, ip));
    expect(sixth.status).toBe(429);
    expect(fetchMock).toHaveBeenCalledTimes(5);
  });

  it("keeps nothing from an image or text read either (1.13)", async () => {
    await POST(images(2));
    await POST(send([["text", "Picture day is Feb 3 at 8:15."]]));
    expect(dbTouched).not.toHaveBeenCalled();
    const logged = logSpy.mock.calls.map((c) => c.join(" ")).join("\n");
    expect(logged).toMatch(/kind=images images=2/);
    expect(logged).toMatch(/kind=text chars=29/);
    expect(logged).not.toMatch(/Picture day|teacher|iVBOR/);
  });

  it("keeps nothing: no database or disk writes, and logs carry counts only (1.13)", async () => {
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
