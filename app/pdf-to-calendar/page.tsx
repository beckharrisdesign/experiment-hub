"use client";

/**
 * Dropzone — Landing Zone's test page at
 * /pdf-to-calendar (openspec/changes/landing-zone-screenshot-upload; Figma 02.2:
 * page `12:96`, states `12:157`–`12:264`; results and offer from 02.1 `5:124`).
 *
 * One read holds one PDF, up to 5 images, or pasted text (design D5): a PDF or
 * a text paste starts reading at once; images collect in a list under the
 * upload area and wait for "Find dates". Paste works anywhere on the page
 * outside a text field (D4). One page, no hub navigation. Copy and price are
 * placeholders until Katy's pass (tasks 4.5).
 *
 * Outside production, `?preview=` reaches each state by hand without a file:
 * reading · refused · none · rate · results · bademail · joined · chosen ·
 * sixth · pdfmix · heic · toolong (task 2.3).
 */
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Callout, Card, Checkbox, Dropzone, Field, Input, Stack } from "@beckharrisdesign/mvds";
import {
  ACCEPT,
  checkFileBeforeUpload,
  checkPageCount,
  checkText,
  classifyFile,
  COUNT_MESSAGE,
  HEIC_MESSAGE,
  MAX_IMAGES,
  MAX_MB,
  MIX_MESSAGE,
  type LimitName,
  type UploadKind,
} from "@/lib/landing-zone/limits";
import { prepareImages } from "@/lib/landing-zone/shrink";
import { buildIcs } from "@/lib/landing-zone/ics";
import { googleCalendarUrl } from "@/lib/landing-zone/google";
import { formatTime, parseTime, tickedCount, toRows } from "@/lib/landing-zone/rows";
import { track } from "@/lib/landing-zone/analytics";
import { joinWaitlist, OFFER_PRICE_USD } from "@/lib/landing-zone/waitlist";
import type { CalendarEvent, EventRow } from "@/lib/landing-zone/types";

type Phase =
  | { kind: "idle" }
  | { kind: "reading" }
  | { kind: "refused"; message: string }
  | { kind: "none" }
  | { kind: "rate"; retryAt: number }
  | { kind: "failed"; message: string }
  | { kind: "results" };

interface Chosen {
  id: number;
  file: File;
  pasted: boolean;
  /** Object URL for the thumbnail; revoked when the image leaves the list. */
  url: string;
}

function release(images: Chosen[]) {
  for (const image of images) URL.revokeObjectURL(image.url);
}

const LABEL = "Drop or paste a screenshot, photo or PDF, or browse";
const HINT = `Up to ${MAX_IMAGES} screenshots, or one PDF (10 pages, ${MAX_MB} MB). Or paste with ⌘V.`;

const FIXTURE_EVENTS: CalendarEvent[] = [
  { title: "No school — MLK Day", date: "2027-01-18", start: null, end: null, allDay: true },
  { title: "Early release", date: "2027-01-29", start: "08:15", end: null, allDay: false },
  { title: "PTA meeting", date: "2027-02-09", start: "18:00", end: null, allDay: false },
  { title: "Kona Ice Truck", date: "2027-02-12", start: "14:30", end: null, allDay: false },
  { title: "Presidents' Day (staff only)", date: "2027-02-15", start: null, end: null, allDay: true },
];

const FIXTURE_NAMES: Array<[string, number]> = [
  ["Screenshot 2026-12-04 at 8.12.png", 1.8],
  ["Screenshot 2026-12-04 at 8.13.png", 2.1],
  ["Screenshot 2026-12-04 at 8.13 (2).png", 1.6],
  ["IMG_4471.jpg", 3.4],
  ["Screenshot 2026-12-04 at 8.14.png", 1.2],
];

/** Preview-only stand-ins: a light grey PNG with the reported size of a real screenshot. */
function fixtureImages(n: number): Chosen[] {
  const png = Uint8Array.from(
    atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADElEQVR4nGN4+vQpAAViArCRv9DsAAAAAElFTkSuQmCC"),
    (c) => c.charCodeAt(0),
  );
  return FIXTURE_NAMES.slice(0, n).map(([name, mb], i) => {
    const file = new File([png], name, { type: name.endsWith(".jpg") ? "image/jpeg" : "image/png" });
    Object.defineProperty(file, "size", { value: Math.round(mb * 1024 * 1024) });
    return { id: i + 1, file, pasted: false, url: URL.createObjectURL(file) };
  });
}

/** Page count in the browser, before anything is sent. */
async function countPages(file: File): Promise<number> {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true, updateMetadata: false });
  return doc.getPageCount();
}

function clockTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function fileSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function download(ics: string) {
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = "events.ics";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Paste inside a field is the field's own; the page only takes paste elsewhere (D4). */
function inTextField(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT";
}

let nextId = 100;

export default function PdfToCalendarPage() {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [images, setImages] = useState<Chosen[]>([]);
  const [rows, setRows] = useState<EventRow[]>([]);
  const [zoneKey, setZoneKey] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);

  // Hand-reachable states for review, never in production (task 2.3).
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const p = new URLSearchParams(window.location.search).get("preview");
    if (!p) return;
    setPreview(p);
    if (["results", "bademail", "joined"].includes(p)) {
      const r = toRows(FIXTURE_EVENTS);
      r[4].ticked = false;
      setRows(r);
      setPhase({ kind: "results" });
    } else if (p === "reading") setPhase({ kind: "reading" });
    else if (p === "refused") setPhase({ kind: "refused", message: `That PDF is 6.2 MB. The limit is ${MAX_MB} MB.` });
    else if (p === "none") setPhase({ kind: "none" });
    else if (p === "rate") setPhase({ kind: "rate", retryAt: Date.now() + 40 * 60 * 1000 });
    else if (p === "chosen") setImages(fixtureImages(3));
    else if (p === "sixth") {
      setImages(fixtureImages(5));
      setPhase({ kind: "refused", message: COUNT_MESSAGE });
    } else if (p === "pdfmix") {
      setImages(fixtureImages(2));
      setPhase({ kind: "refused", message: MIX_MESSAGE });
    } else if (p === "heic") setPhase({ kind: "refused", message: HEIC_MESSAGE });
    else if (p === "toolong") setPhase({ kind: "refused", message: checkText("x".repeat(31_200))!.message });
  }, []);

  const refuse = useCallback((limit: LimitName, message: string, props: { kind?: UploadKind; pages?: number; image_count?: number } = {}) => {
    track("upload_rejected", { limit, ...props });
    setPhase({ kind: "refused", message });
  }, []);

  /** Send one read and show what comes back. */
  const send = useCallback(async (form: FormData, props: { kind: UploadKind; pages?: number; image_count?: number }) => {
    track("upload_started", props);
    setPhase({ kind: "reading" });

    let response: Response;
    try {
      response = await fetch("/pdf-to-calendar/api/extract", { method: "POST", body: form });
    } catch {
      track("extract_failed", props);
      setPhase({ kind: "failed", message: "That didn't go through. Check your connection and try again." });
      return;
    }

    const json = await response.json().catch(() => ({}));
    if (response.status === 429) {
      track("upload_rejected", { limit: "rate", ...props });
      setPhase({ kind: "rate", retryAt: Number(json.retryAt) || Date.now() + 60 * 60 * 1000 });
      return;
    }
    if (response.status === 413 || response.status === 415 || response.status === 422) {
      // A bare 413 (no JSON) is the host's own request-size cap, not ours.
      const fallback =
        response.status === 413 ? "That's too large to upload. Try a smaller file." : "That can't be read here. Try another file.";
      refuse(json.limit ?? (response.status === 413 ? "size" : "type"), json.message ?? fallback, props);
      return;
    }
    if (!response.ok || !Array.isArray(json.events)) {
      track("extract_failed", { ...props, status: response.status });
      setPhase({ kind: "failed", message: json.error ?? "We couldn't read that just now. Try again in a minute." });
      return;
    }

    const events = json.events as CalendarEvent[];
    track("events_extracted", { ...props, event_count: events.length });
    setImages((current) => {
      release(current);
      return [];
    });
    if (events.length === 0) {
      setPhase({ kind: "none" });
      return;
    }
    setRows(toRows(events));
    setPhase({ kind: "results" });
  }, [refuse]);

  const readPdf = useCallback(async (file: File) => {
    let pages: number;
    try {
      pages = await countPages(file);
    } catch {
      refuse("type", "That PDF couldn't be opened. Try another file.", { kind: "pdf" });
      return;
    }
    const tooLong = checkPageCount(pages);
    if (tooLong) {
      refuse("pages", tooLong.message, { kind: "pdf", pages });
      return;
    }
    const form = new FormData();
    // A fixed name: the visitor's filename never leaves the browser.
    form.append("pdf", file, "upload.pdf");
    await send(form, { kind: "pdf", pages });
  }, [refuse, send]);

  const readText = useCallback(async (text: string) => {
    const bad = checkText(text);
    if (bad) {
      refuse(bad.limit, bad.message, { kind: "paste_text" });
      return;
    }
    const form = new FormData();
    form.append("text", text);
    await send(form, { kind: "paste_text" });
  }, [refuse, send]);

  /** Dropped, picked or pasted files: a PDF reads at once, images join the list. */
  const addFiles = useCallback((files: File[], pasted: boolean) => {
    setZoneKey((k) => k + 1); // clear the Dropzone's own list; ours is below it
    if (files.length === 0) return;
    const pdfs = files.filter((f) => classifyFile(f) === "pdf");
    const pasteKind: UploadKind = pasted ? "paste_image" : "image";

    if (pdfs.length > 0) {
      if (images.length > 0 || files.length > 1) {
        const message = images.length > 0 ? MIX_MESSAGE : "A PDF goes on its own. Drop it by itself, or just the images.";
        refuse("mix", message, { kind: "pdf" });
        return;
      }
      const early = checkFileBeforeUpload(pdfs[0]);
      if (early) {
        refuse(early.limit, early.message, { kind: "pdf" });
        return;
      }
      void readPdf(pdfs[0]);
      return;
    }

    let refusal: { limit: LimitName; message: string } | null = null;
    const accepted: Chosen[] = [];
    for (const file of files) {
      const bad = checkFileBeforeUpload(file);
      if (bad) {
        refusal ??= bad;
        continue;
      }
      if (images.length + accepted.length >= MAX_IMAGES) {
        refusal ??= { limit: "count", message: COUNT_MESSAGE };
        continue;
      }
      accepted.push({ id: ++nextId, file, pasted, url: URL.createObjectURL(file) });
    }
    if (accepted.length > 0) setImages((current) => [...current, ...accepted]);
    if (refusal) refuse(refusal.limit, refusal.message, { kind: pasteKind });
    else setPhase({ kind: "idle" });
  }, [images.length, readPdf, refuse]);

  const findDates = useCallback(async () => {
    if (images.length === 0) return;
    const kind: UploadKind = images.every((i) => i.pasted) ? "paste_image" : "image";
    setPhase({ kind: "reading" });
    let prepared: File[];
    try {
      prepared = await prepareImages(images.map((i) => i.file));
    } catch (error) {
      refuse("size", error instanceof Error ? error.message : "That image couldn't be prepared.", { kind, image_count: images.length });
      return;
    }
    const form = new FormData();
    prepared.forEach((file, i) => form.append("image", file, `image-${i + 1}`));
    await send(form, { kind, image_count: prepared.length });
  }, [images, refuse, send]);

  // Page-wide paste (D4): images join the list, text starts a read.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (inTextField(e.target)) return;
      if (phase.kind === "reading" || phase.kind === "results" || phase.kind === "rate") return;
      const data = e.clipboardData;
      if (!data) return;
      const files = Array.from(data.files);
      if (files.length > 0) {
        e.preventDefault();
        addFiles(files, true);
        return;
      }
      const text = data.getData("text/plain");
      if (!text) return;
      e.preventDefault();
      if (images.length > 0) {
        refuse("mix", "Pasted text goes on its own. Find the dates in these images first, or remove them.", { kind: "paste_text" });
        return;
      }
      void readText(text);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [phase.kind, images.length, addFiles, readText, refuse]);

  const reading = phase.kind === "reading";
  const rateLimited = phase.kind === "rate";
  const full = images.length >= MAX_IMAGES;
  const hint = reading
    ? "This takes about 10 seconds"
    : images.length === 0
      ? HINT
      : full
        ? `${MAX_IMAGES} of ${MAX_IMAGES} images. Remove one to add another.`
        : `${images.length} of ${MAX_IMAGES} images. Add more, or find the dates.`;

  return (
    <main className="mvds-theme mvds-light min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-[64rem] px-6 py-12 lg:px-24 lg:py-16">
        <Stack gap={32}>
          <Stack gap={8}>
            <h1 className="text-3xl font-semibold tracking-tight lg:text-4xl">Dropzone</h1>
            <p className="text-lg text-muted-foreground">
              Drop in a screenshot of a school email, a photo of a flyer or a calendar PDF, or paste it. Check the dates we
              find, then add them to your calendar.
            </p>
          </Stack>

          <Stack gap={16}>
            <Dropzone
              key={zoneKey}
              accept={ACCEPT}
              multiple
              disabled={reading || rateLimited}
              label={reading ? "Reading…" : LABEL}
              hint={hint}
              onFilesSelected={(files) => addFiles(files, false)}
              aria-busy={reading}
            />
            {images.length > 0 && !reading && (
                <ul className="flex flex-col gap-2" aria-label="Chosen images">
                  {images.map((image) => (
                    <ChosenImage
                      key={image.id}
                      image={image}
                      onRemove={() => {
                        release([image]);
                        setImages((current) => current.filter((i) => i.id !== image.id));
                        setPhase({ kind: "idle" });
                      }}
                    />
                  ))}
                </ul>
            )}
            {phase.kind === "refused" && <Callout role="alert">{phase.message}</Callout>}
            {images.length > 0 && !reading && (
              <Button size="lg" className="w-full" onClick={findDates} disabled={rateLimited}>
                Find dates in {images.length} {images.length === 1 ? "image" : "images"}
              </Button>
            )}
            {phase.kind === "none" && <Callout role="status">We couldn&apos;t find any dates in that. Try another file or screenshot.</Callout>}
            {phase.kind === "failed" && <Callout role="alert">{phase.message}</Callout>}
            {phase.kind === "rate" && (
              <Callout role="status">You&apos;ve done 5 reads this hour. Try again after {clockTime(phase.retryAt)}.</Callout>
            )}
            {/* 1.12 — copy on OpenAI's 30-day safety retention is Katy's call (tasks 4.5). */}
            <p className="text-sm text-muted-foreground">
              We read what you upload or paste to find the dates, then forget it. Nothing is stored.
            </p>
          </Stack>

          {phase.kind === "results" && rows.length > 0 && (
            <>
              <EventList rows={rows} setRows={setRows} />
              <Offer preview={preview} />
            </>
          )}
        </Stack>
      </div>
    </main>
  );
}

/** One chosen image (Figma 02.2 `Chosen image row`, `12:89`). */
interface ChosenImageProps {
  image: Chosen;
  onRemove: () => void;
}

function ChosenImage({ image, onRemove }: ChosenImageProps) {
  return (
    <li className="flex items-center gap-3 rounded-lg border border-input p-2">
      {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL, not a remote asset */}
      <img src={image.url} alt="" className="size-10 shrink-0 rounded bg-muted object-cover" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{image.file.name || "Pasted image"}</p>
        <p className="text-xs text-muted-foreground">{fileSize(image.file.size)}</p>
      </div>
      <Button size="sm" variant="outline" onClick={onRemove} aria-label={`Remove ${image.file.name || "pasted image"}`}>
        Remove
      </Button>
    </li>
  );
}

interface EventListProps {
  rows: EventRow[];
  setRows: (rows: EventRow[]) => void;
}

function EventList({ rows, setRows }: EventListProps) {
  const selected = tickedCount(rows);
  const update = (id: string, patch: Partial<EventRow>) =>
    setRows(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));

  return (
    <Stack gap={16}>
      <Stack gap={8}>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-xl font-semibold">Events found</h2>
          <Badge variant="muted">
            {rows.length} found · {selected} selected
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">Fix anything we got wrong, and untick what you don&apos;t want.</p>
      </Stack>

      <ul className="flex flex-col gap-4 sm:gap-2" aria-label="Events found">
        {rows.map((row, i) => (
          <EventRowItem key={row.id} row={row} index={i} update={(patch) => update(row.id, patch)} />
        ))}
      </ul>

      <div>
        <Button
          size="lg"
          className="w-full sm:w-auto"
          disabled={selected === 0}
          onClick={() => {
            download(buildIcs(rows));
            track("events_exported", { method: "ics", event_count: selected });
          }}
        >
          Download .ics ({selected} {selected === 1 ? "event" : "events"})
        </Button>
      </div>
    </Stack>
  );
}

interface EventRowItemProps {
  row: EventRow;
  index: number;
  update: (patch: Partial<EventRow>) => void;
}

function EventRowItem({ row, index, update }: EventRowItemProps) {
  const [timeText, setTimeText] = useState(formatTime(row.start));
  const [timeError, setTimeError] = useState(false);
  const n = index + 1;

  const commitTime = () => {
    const parsed = parseTime(timeText);
    if (!parsed.ok) {
      setTimeError(true);
      return;
    }
    setTimeError(false);
    update({ start: parsed.value, end: parsed.value ? row.end : null, allDay: parsed.value === null });
    setTimeText(formatTime(parsed.value));
  };

  return (
    <li
      className={`grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 sm:grid-cols-[auto_10rem_7rem_1fr_auto] ${
        row.ticked ? "" : "opacity-50"
      }`}
    >
      <Checkbox
        checked={row.ticked}
        onCheckedChange={(v) => update({ ticked: v === true })}
        aria-label={`Include event ${n}`}
        className="row-span-2 self-start mt-2 sm:row-span-1 sm:mt-0 sm:self-center"
      />
      <Input
        size="sm"
        className="sm:order-4"
        value={row.title}
        onChange={(e) => update({ title: e.target.value })}
        aria-label={`Event ${n} title`}
      />
      <div className="col-start-2 flex gap-2 sm:contents">
        <Input
          size="sm"
          type="date"
          className="sm:order-2"
          value={row.date}
          onChange={(e) => e.target.value && update({ date: e.target.value })}
          aria-label={`Event ${n} date`}
        />
        <Input
          size="sm"
          className="w-28 sm:order-3 sm:w-auto"
          value={timeText}
          onChange={(e) => setTimeText(e.target.value)}
          onBlur={commitTime}
          aria-label={`Event ${n} time`}
          aria-invalid={timeError || undefined}
          title={timeError ? "Write a time like 8:15 AM, or All day" : undefined}
        />
        <Button size="sm" variant="outline" className="sm:order-5" asChild>
          <a
            href={googleCalendarUrl(row)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => track("events_exported", { method: "google", event_count: 1 })}
          >
            Add to Google
          </a>
        </Button>
      </div>
    </li>
  );
}

interface OfferProps {
  preview: string | null;
}

function Offer({ preview }: OfferProps) {
  const [email, setEmail] = useState(preview === "bademail" ? "katy@example" : "");
  const [fieldError, setFieldError] = useState<string | undefined>(
    preview === "bademail" ? "Enter a valid email address." : undefined,
  );
  const [formError, setFormError] = useState<string | undefined>();
  const [joined, setJoined] = useState(preview === "joined");
  const [sending, setSending] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (sending) return;
    setSending(true);
    setFormError(undefined);
    const result = await joinWaitlist(email);
    setSending(false);
    if (result.ok) {
      setJoined(true);
      return;
    }
    setFieldError(result.fieldError);
    setFormError(result.formError);
  };

  return (
    <Card className="p-6">
      <Stack gap={16}>
        <h2 className="text-xl font-semibold">Never upload another PDF</h2>
        <p className="text-sm text-muted-foreground">
          Forward school emails to one address and the dates land in your calendar on their own. Early-bird price: ${OFFER_PRICE_USD}/yr.
          Join early access and we&apos;ll email you when it opens.
        </p>
        {joined ? (
          <Callout role="status">You&apos;re on the list. We&apos;ll email you when automatic forwarding opens.</Callout>
        ) : (
          <form onSubmit={submit} noValidate>
            <Stack gap={16}>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                <Field
                  label="Your email"
                  help="Only used to tell you when it opens."
                  error={fieldError}
                  className="sm:w-[20rem]"
                >
                  <Input
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldError) setFieldError(undefined);
                    }}
                  />
                </Field>
                <Button type="submit" className="self-start sm:mt-6" disabled={sending}>
                  {sending ? "Joining…" : "Join early access"}
                </Button>
              </div>
              {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
            </Stack>
          </form>
        )}
      </Stack>
    </Card>
  );
}
