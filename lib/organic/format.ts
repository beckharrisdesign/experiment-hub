/**
 * Markdown for the organic readout and its checkpoint row (design Decision 9).
 * A value that wasn't read prints "—", never 0.
 */
import type { ColumnKey } from "./registry";
import type { Readout } from "./readout";
import type { SearchRow } from "./search-console";

const DASH = "—";

/** One decimal place, as the Search Console UI shows average position. */
export function formatPosition(position: number | null): string {
  return position === null ? DASH : position.toFixed(1);
}

const pct = (ctr: number) => `${(ctr * 100).toFixed(1)}%`;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** README header for a column, as it appears in the experiment's checkpoint table. */
export function columnHeader(key: ColumnKey): string {
  const headers: Record<string, string> = {
    "sc.impressions": "Impressions",
    "sc.clicks": "Clicks",
    "sc.position": "Avg position",
    "index.verdict": "Indexed",
    "ga4.sessions": "Sessions",
    "vercel.pageviews": "Page views (excl. /downloaded)",
  };
  return headers[key] ?? key.replace(/^vercel\.download:/, "");
}

function cell(readout: Readout, key: ColumnKey): string {
  const { search, index, ga4, vercel } = readout;
  if (key === "sc.impressions" || key === "sc.clicks") {
    if (!search?.ok) return DASH;
    const field = key === "sc.impressions" ? "impressions" : "clicks";
    const total = search.value.totals[field];
    const stored = search.value.stored ?? [];
    if (stored.length === 0) return String(total);
    // Part of the range is a stored reading: say how much, as the Vercel/GA4 cells do.
    const storedSum = stored.reduce((n, p) => n + p[field], 0);
    const through = stored[stored.length - 1].to;
    const live = total - storedSum;
    return live === 0 && search.value.from === stored[0].from && search.value.to === through
      ? `${total} (stored)`
      : `${total} (stored ${storedSum} through ${through}, live ${live} after)`;
  }
  if (key === "sc.position") return search?.ok ? formatPosition(search.value.totals.position) : DASH;
  if (key === "index.verdict") {
    if (!index?.ok || index.value.length === 0) return DASH;
    const on = index.value.filter((r) => r.onGoogle).length;
    if (on === index.value.length) return "yes";
    return on === 0 ? "no" : `${on} of ${index.value.length}`;
  }
  if (key === "ga4.sessions") return ga4?.ok ? String(ga4.value.sessions) : DASH;

  // Vercel's column, which GA4 carries on once the hub serves the site
  // (bde-dither-on-hub D6). A row that spans the move adds the two and says so.
  const kind = key === "vercel.pageviews" ? null : key.replace(/^vercel\.download:/, "");
  const v = vercelPart(vercel, kind);
  const h = hubPart(readout.hub, kind);
  if (v === null || h === null) return DASH;
  if (h === undefined) return v === undefined ? DASH : String(v);
  if (v === undefined) return `${h} (GA4)`;
  const hubFrom = readout.hub?.ok ? readout.hub.value.from : "";
  return `${v + h} (Vercel ${v} through ${readout.exp.vercel?.through}, GA4 ${h} from ${hubFrom})`;
}

/** undefined: Vercel isn't part of this range. null: it is, and wasn't read. */
function vercelPart(vercel: Readout["vercel"], kind: string | null): number | null | undefined {
  if (!vercel) return undefined;
  if (!vercel.ok) return null;
  if (kind === null) return vercel.pageViews;
  return kind in vercel.downloads ? vercel.downloads[kind] : null;
}

/** undefined: the hub didn't serve the site in this range. null: it did, and GA4 wasn't read. */
function hubPart(hub: Readout["hub"], kind: string | null): number | null | undefined {
  if (!hub) return undefined;
  if (!hub.ok) return null;
  if (kind === null) return hub.value.pageViews;
  if (hub.value.downloads) return hub.value.downloads[kind] ?? 0;
  // Labs can't split downloads by kind, but none at all means none of each.
  return hub.value.downloadTotal === 0 ? 0 : null;
}

/** One row of the experiment's checkpoint table, in the registry's column order. */
export function checkpointRow(readout: Readout): string {
  if (!readout.checkpoint) throw new Error("A checkpoint row needs --checkpoint.");
  const cells = (readout.exp.columns ?? []).map((key) => cell(readout, key));
  return `| ${[readout.checkpoint.name, readout.checkpoint.date, ...cells].join(" | ")} |`;
}

function rowsTable(label: string, rows: SearchRow[]): string[] {
  if (rows.length === 0) return [`None in this range.`];
  return [
    `| ${label} | Impressions | Clicks | Avg position |`,
    "| --- | --- | --- | --- |",
    ...rows.map((r) => `| ${r.key} | ${r.impressions} | ${r.clicks} | ${formatPosition(r.position)} |`),
  ];
}

export function formatReadout(readout: Readout): string {
  const { exp, search, index, ga4, vercel, hub } = readout;
  const through = exp.vercel?.through;
  const storedParts = search?.ok ? (search.value.stored ?? []) : [];
  const previous = exp.searchConsole?.previous;
  const sources = [
    exp.searchConsole
      ? `Search Console property ${exp.searchConsole.site}` +
        (previous && readout.from <= previous.through
          ? ` (days through ${previous.through} from ${previous.site}` +
            (storedParts.length > 0 ? `, as read on ${storedParts[0].readOn} and stored in Notion` : "") +
            ")"
          : "")
      : "no Search Console property registered",
    ...(exp.ga4 ? [`GA4 property ${exp.ga4.propertyId}`] : []),
    ...(exp.vercel && vercel
      ? [`Vercel project ${exp.vercel.projectName}${through && hub ? ` (through ${through})` : ""}`]
      : []),
    ...(hub && through
      ? [`GA4 Labs, experiment_slug = ${readout.slug}, visitors only (from the day after ${through}, when the hub took the site over)`]
      : []),
  ];
  const out: string[] = [
    `## Organic readout: ${readout.slug}, ${readout.from} to ${readout.to}`,
    "",
    ...(readout.checkpoint ? [`Checkpoint: ${readout.checkpoint.name} (${readout.checkpoint.date}).`, ""] : []),
    `Read ${readout.readOn}. Sources: ${sources.join("; ")}.`,
    "",
  ];

  if (search) {
    out.push("### Search Console", "");
    if (!search.ok) {
      out.push(search.error, "");
    } else {
      const sc = search.value;
      out.push(
        "| Impressions | Clicks | CTR | Avg position |",
        "| --- | --- | --- | --- |",
        `| ${sc.totals.impressions} | ${sc.totals.clicks} | ${pct(sc.totals.ctr)} | ${formatPosition(sc.totals.position)} |`,
        "",
        `Days are Pacific Time, as Search Console counts them. Data through ${sc.to}${sc.cut ? ` (the range asked for ${sc.requestedTo}; later days have no data yet)` : ""}.`,
      );
      for (const part of sc.stored ?? []) {
        out.push(
          `${part.from} to ${part.to}: ${plural(part.impressions, "impression")} and ${plural(part.clicks, "click")} from ${part.site}, as read on ${part.readOn} and stored in Notion. ` +
            "Only its totals were kept, so the keyword family, top queries and top pages below leave those days out.",
        );
      }
      if (sc.freshFrom) out.push(`Days from ${sc.freshFrom} on are still being processed and may change.`);
      out.push(
        sc.lastImpressionDay
          ? `Last day with any impressions: ${sc.lastImpressionDay}.`
          : "No impressions in this range.",
        "",
      );
      if ((exp.keywordFamily?.length ?? 0) > 0) {
        out.push(
          "#### Keyword family",
          "",
          "| Term | Impressions | Clicks | Avg position |",
          "| --- | --- | --- | --- |",
          ...sc.family.map(({ term, row }) =>
            row
              ? `| ${term} | ${row.impressions} | ${row.clicks} | ${formatPosition(row.position)} |`
              : `| ${term} | not seen | ${DASH} | ${DASH} |`,
          ),
          "",
        );
      }
      out.push("#### Top queries", "", ...rowsTable("Query", sc.topQueries), "");
      if (sc.rareSearchesLeftOut) {
        out.push(
          "The queries add up to fewer impressions than the total: Google leaves out rare searches to protect searchers' privacy.",
          "",
        );
      }
      out.push("#### Top pages", "", ...rowsTable("Page", sc.topPages), "");
    }
  }

  if (index) {
    out.push("### Index status", "");
    if (!index.ok) {
      out.push(index.error, "");
    } else {
      out.push(
        "| URL | Verdict | Coverage | Last crawl |",
        "| --- | --- | --- | --- |",
        ...index.value.map((r) => `| ${r.url} | ${r.verdict} | ${r.coverageState} | ${r.lastCrawl} |`),
        "",
      );
    }
  }

  if (!ga4 && !vercel && !hub) {
    out.push("No site analytics registered for this experiment: search numbers only.", "");
  }

  if (ga4) {
    out.push(`### GA4`, "");
    if (!ga4.ok) {
      out.push(ga4.error, "");
    } else {
      const g = ga4.value;
      out.push(
        `Property ${g.propertyId}${g.timeZone ? `, dates in ${g.timeZone}` : ""}. Sessions: ${g.sessions}.`,
        "",
        ...(g.keyEvents.length === 0
          ? ["No key events recorded."]
          : ["| Key event | Count |", "| --- | --- |", ...g.keyEvents.map((e) => `| ${e.name} | ${e.count} |`)]),
        "",
      );
    }
  }

  if (vercel && exp.vercel) {
    const vercelTo = hub && through ? through : readout.to;
    out.push(`### Vercel Web Analytics`, "");
    if (hub && through) out.push(`${readout.from} through ${through}: the hub served the site after that (see below).`, "");
    if (!vercel.ok) {
      out.push(
        `Read from the Vercel dashboard (${vercel.reason}): ${exp.vercel.dashboard}, set to ${readout.from} through ${vercelTo}, Production.`,
        "",
      );
    } else {
      const prefix = exp.vercel.excludePathPrefix;
      out.push(`Page views${prefix ? ` (excluding ${prefix})` : ""}: ${vercel.pageViews}. Production only.`, "");
      const kinds = Object.keys(vercel.downloads);
      if (kinds.length > 0) {
        out.push(
          "| Download | Count |",
          "| --- | --- |",
          ...kinds.map((k) => `| ${k} | ${vercel.downloads[k]} |`),
          "",
        );
      }
      if (exp.vercel.customEvent) {
        out.push(
          vercel.customEvents === null
            ? `Custom event \`${exp.vercel.customEvent}\`: couldn't be read (a cross-check only).`
            : `Custom event \`${exp.vercel.customEvent}\`: ${vercel.customEvents} (cross-check; includes any test runs).`,
          "",
        );
      }
    }
  }

  if (hub) {
    out.push("### GA4, since the hub took the site over", "");
    if (!hub.ok) {
      out.push(hub.error, "");
    } else {
      const g = hub.value;
      out.push(
        `${g.from} through ${g.to}, from GA4 Labs (property ${g.propertyId}${g.timeZone ? `, dates in ${g.timeZone}` : ""}), ` +
          `events with experiment_slug = ${g.slug} and traffic_type = visitor. The hub serves the site from ${g.from}, so Vercel stopped counting.`,
        "",
        `Page views: ${g.pageViews}. Sessions: ${g.sessions}.`,
        "",
      );
      if (g.downloads) {
        const kinds = Object.keys(g.downloads);
        out.push("| Download | Count |", "| --- | --- |", ...kinds.map((k) => `| ${k} | ${g.downloads![k]} |`), "");
      } else if (exp.vercel?.customEvent) {
        out.push(
          `Downloads (\`${exp.vercel.customEvent}\`): ${g.downloadTotal} in all. Labs has no export_for / mode dimensions, so they aren't split by kind.`,
          "",
        );
      }
    }
  }

  if (readout.checkpoint) {
    const headers = ["Checkpoint", "Date", ...(exp.columns ?? []).map(columnHeader)];
    out.push(
      "### Checkpoint row",
      "",
      "Paste into the README's checkpoint table:",
      "",
      "```text",
      `| ${headers.join(" | ")} |`,
      checkpointRow(readout),
      "```",
      "",
    );
  }

  return `${out.join("\n").trimEnd()}\n`;
}
