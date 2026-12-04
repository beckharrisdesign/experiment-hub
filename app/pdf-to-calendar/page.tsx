"use client";

/**
 * PDF to calendar — Landing Zone's test page
 * (openspec/changes/archive/2026-12-04-landing-zone-pdf-to-calendar; Figma 02.1: Desktop 1024
 * `5:41`, Mobile 480 `5:124`, states `5:245`–`5:303`).
 *
 * One page, no hub navigation (design: User flow). Copy and price are
 * placeholders until Katy's pass (tasks 4.5).
 *
 * Outside production, `?preview=` reaches each state by hand without a file:
 * reading · refused · none · rate · results · bademail · joined (task 2.4).
 */
import { useCallback, useEffect, useState } from "react";
import { Badge, Button, Callout, Card, Checkbox, Dropzone, Field, Input, Stack } from "@beckharrisdesign/mvds";
import { checkFileBeforeUpload, checkPageCount, MAX_MB } from "@/lib/landing-zone/limits";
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

const FIXTURE_EVENTS: CalendarEvent[] = [
  { title: "No school — MLK Day", date: "2027-01-18", start: null, end: null, allDay: true },
  { title: "Early release", date: "2027-01-29", start: "08:15", end: null, allDay: false },
  { title: "PTA meeting", date: "2027-02-09", start: "18:00", end: null, allDay: false },
  { title: "Kona Ice Truck", date: "2027-02-12", start: "14:30", end: null, allDay: false },
  { title: "Presidents' Day (staff only)", date: "2027-02-15", start: null, end: null, allDay: true },
];

/** Page count in the browser, before anything is sent (task 3.1). */
async function countPages(file: File): Promise<number> {
  const { PDFDocument } = await import("pdf-lib");
  const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true, updateMetadata: false });
  return doc.getPageCount();
}

function clockTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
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

export default function PdfToCalendarPage() {
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const [rows, setRows] = useState<EventRow[]>([]);
  const [zoneKey, setZoneKey] = useState(0);
  const [preview, setPreview] = useState<string | null>(null);

  // Hand-reachable states for review, never in production (task 2.4).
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
  }, []);

  const handleFiles = useCallback(async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const resetZone = () => setZoneKey((k) => k + 1);

    const early = checkFileBeforeUpload(file);
    if (early) {
      track("upload_rejected", { limit: early.limit });
      setPhase({ kind: "refused", message: early.message });
      resetZone();
      return;
    }
    let pages: number;
    try {
      pages = await countPages(file);
    } catch {
      track("upload_rejected", { limit: "type" });
      setPhase({ kind: "refused", message: "That PDF couldn't be opened. Try another file." });
      resetZone();
      return;
    }
    const tooLong = checkPageCount(pages);
    if (tooLong) {
      track("upload_rejected", { limit: "pages", pages });
      setPhase({ kind: "refused", message: tooLong.message });
      resetZone();
      return;
    }

    track("upload_started", { pages });
    setPhase({ kind: "reading" });
    resetZone();

    let response: Response;
    try {
      // The raw bytes only: the filename never leaves the browser.
      response = await fetch("/pdf-to-calendar/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/pdf" },
        body: file,
      });
    } catch {
      track("extract_failed", { pages });
      setPhase({ kind: "failed", message: "That didn't go through. Check your connection and try again." });
      return;
    }

    const json = await response.json().catch(() => ({}));
    if (response.status === 429) {
      track("upload_rejected", { limit: "rate" });
      setPhase({ kind: "rate", retryAt: Number(json.retryAt) || Date.now() + 60 * 60 * 1000 });
      return;
    }
    if (response.status === 413 || response.status === 415 || response.status === 422) {
      track("upload_rejected", { limit: json.limit ?? (response.status === 413 ? "size" : "type") });
      // A bare 413 (no JSON) is the host's own request-size cap, not ours.
      const fallback =
        response.status === 413 ? "That PDF is too large to upload. Try a smaller one." : "That file can't be read here. Try another PDF.";
      setPhase({ kind: "refused", message: json.message ?? fallback });
      return;
    }
    if (!response.ok || !Array.isArray(json.events)) {
      track("extract_failed", { pages, status: response.status });
      setPhase({ kind: "failed", message: json.error ?? "We couldn't read that PDF just now. Try again in a minute." });
      return;
    }

    const events = json.events as CalendarEvent[];
    track("events_extracted", { pages, event_count: events.length });
    if (events.length === 0) {
      setPhase({ kind: "none" });
      return;
    }
    setRows(toRows(events));
    setPhase({ kind: "results" });
  }, []);

  const reading = phase.kind === "reading";
  const rateLimited = phase.kind === "rate";

  return (
    <main className="mvds-theme mvds-light min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-[64rem] px-6 py-12 lg:px-24 lg:py-16">
        <Stack gap={32}>
          <Stack gap={8}>
            <h1 className="text-3xl font-semibold tracking-tight lg:text-4xl">PDF to calendar</h1>
            <p className="text-lg text-muted-foreground">
              Drop in a school calendar, sports schedule or newsletter. Check the dates we find, then add them to your
              calendar.
            </p>
          </Stack>

          <Stack gap={16}>
            <Dropzone
              key={zoneKey}
              accept="application/pdf,.pdf"
              disabled={reading || rateLimited}
              label={reading ? "Reading your PDF…" : "Drop a PDF here, or browse"}
              hint={reading ? "This takes about 10 seconds" : `Up to 10 pages, ${MAX_MB} MB`}
              onFilesSelected={handleFiles}
              aria-busy={reading}
            />
            {phase.kind === "refused" && <Callout role="alert">{phase.message}</Callout>}
            {phase.kind === "none" && <Callout role="status">We couldn&apos;t find any dates in that PDF. Try another file.</Callout>}
            {phase.kind === "failed" && <Callout role="alert">{phase.message}</Callout>}
            {phase.kind === "rate" && (
              <Callout role="status">You&apos;ve read 5 PDFs this hour. Try again after {clockTime(phase.retryAt)}.</Callout>
            )}
            {/* 1.7 — copy on OpenAI's 30-day safety retention is Katy's call (tasks 3.8). */}
            <p className="text-sm text-muted-foreground">We read your file to find the dates, then forget it. Nothing is stored.</p>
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
          Forward school emails to one address and the dates land in your calendar on their own. ${OFFER_PRICE_USD}/yr.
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
