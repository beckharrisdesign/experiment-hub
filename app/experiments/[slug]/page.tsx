import { notFound } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ChangeArtifacts from "@/components/change-visualizer/ChangeArtifacts";
import { listChangeArtifacts } from "@/lib/change-visualizer/artifacts";
import { resolveOpenSpecChangeId } from "@/lib/openspec-shared";
import { getExperimentBySlug } from "@/lib/data";
import ImpactScoresDisplay from "@/components/ImpactScores";
import EtsySyncPanel from "@/components/EtsySyncPanel";
import PropertyLinksPanel from "@/components/PropertyLinksPanel";
import { linkSources, readAdsRuns, resolvePropertyLinks, type PropertyLinkGroup } from "@/lib/property-links";
import { loadRegistry } from "@/lib/registry/load";
import {
  getExperimentFieldsFromNotion,
  getImpactRationaleFromNotion,
  hasNotionExperiments,
  PUBLIC_FIELD_ALLOWLIST,
  type ExperimentField,
} from "@/lib/notion-experiments";
import { requireAdminCookie } from "@/lib/admin-auth";

// Mark this route as dynamic to ensure it's always rendered on-demand
export const dynamic = "force-dynamic";
export const dynamicParams = true; // Allow any slug, not just pre-generated ones

/** One narrative statement: uppercase label over reading-size prose. */
function Statement({ label, value }: ExperimentField) {
  return (
    <div className="max-w-[720px]">
      <div className="text-xs font-medium uppercase tracking-[0.08em] text-text-dark-secondary">
        {label}
      </div>
      <p className="mt-2 text-lg leading-[1.7] text-text-dark whitespace-pre-wrap">
        {value}
      </p>
    </div>
  );
}

/** Admin-only empty slot prompting Katy to fill a missing statement. */
function GhostPrompt({ label }: { label: string }) {
  return (
    <div className="max-w-[720px] rounded-lg border border-dashed border-border-dark/30 px-4 py-3 text-sm text-text-dark-secondary/70">
      Add {label.toLowerCase()} →
    </div>
  );
}

export default async function ExperimentDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const experiment = await getExperimentBySlug(slug);
  if (!experiment) {
    notFound();
  }

  // Admin edit mode (the `hub-edit` cookie) may view private rows and sees
  // ghost prompts; anonymous visitors get neither.
  const editMode = await requireAdminCookie();

  // Links to the experiment's live site, Search Console, analytics, Ads and
  // admin (experiment-property-links), from the registry in Notion
  // (notion-only-registry). Resolved only in edit mode, so no property ID or
  // admin URL reaches a visitor's HTML. When the registry can't be read, the
  // card isn't drawn and the server log says why; the page still loads.
  let propertyLinks: PropertyLinkGroup[] = [];
  if (editMode) {
    try {
      propertyLinks = resolvePropertyLinks(experiment.id, {
        ...linkSources(await loadRegistry()),
        notionUrl: experiment.url,
        adsRuns: await readAdsRuns(experiment.id),
      });
    } catch (err) {
      console.error(
        `[property-links] No Links card for ${experiment.id}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  // Private-by-default: a Notion row with Public unchecked (public === false)
  // never renders on a public route. Non-Notion rows (public === undefined)
  // are unaffected. Admin edit mode bypasses the gate so Katy can fill it in.
  if (experiment.public === false && !editMode) {
    notFound();
  }

  const statements = hasNotionExperiments()
    ? ((await getExperimentFieldsFromNotion(slug).catch((error) => {
        console.error(
          `[ExperimentDetailPage] Notion field fetch failed for "${slug}":`,
          error,
        );
        return null;
      })) ?? [])
    : [];

  // Justification `Why:` pages only exist for v3-scored Notion rows.
  const impactRationale =
    experiment.impactScores && hasNotionExperiments()
      ? await getImpactRationaleFromNotion(slug).catch((error) => {
          console.error(
            `[ExperimentDetailPage] Notion rationale fetch failed for "${slug}":`,
            error,
          );
          return {};
        })
      : {};

  const present = new Set(statements.map((field) => field.label));
  const missing = PUBLIC_FIELD_ALLOWLIST.filter((label) => !present.has(label));
  // The content band renders when there is something to show — real
  // statements, (in edit mode) ghost prompts for what's missing, impact
  // scores, or artifacts. When a public page has none of these, the band is
  // dropped entirely and the dark hero stays flush to the footer.
  // Artifacts for a linked OpenSpec change. Most experiments have none, and the
  // section drops itself rather than rendering an empty heading.
  const artifactLinks = await listChangeArtifacts(
    resolveOpenSpecChangeId(experiment),
  );

  const showNarrative =
    statements.length > 0 ||
    experiment.impactScores !== undefined ||
    artifactLinks.length > 0 ||
    (editMode && missing.length > 0);

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      {/* Hero */}
      <section className="bg-background-primary px-4 md:px-8 lg:px-16 pt-8 pb-10">
        <div className="max-w-screen-xl mx-auto">
          <nav className="mb-4 text-sm">
            <ol className="flex items-center gap-2 text-text-secondary">
              <li>
                <Link
                  href="/"
                  data-analytics-event="navigation_click"
                  data-analytics-surface="hub"
                  data-analytics-label="breadcrumb_experiments"
                  className="hover:text-text-primary transition-colors"
                >
                  Experiments
                </Link>
              </li>
              <li>/</li>
              <li className="text-text-primary">{experiment.name}</li>
            </ol>
          </nav>

          <h1 className="font-heading text-4xl md:text-5xl lg:text-[60px] font-semibold text-text-primary leading-tight">
            {experiment.name}
          </h1>
          {experiment.statement && (
            <p className="mt-2 text-sm text-text-secondary">
              {experiment.statement}
            </p>
          )}
          {/* Operational readout for the etsy-notion-sync experiment
              (etsy-notion-sync-build 3.5). Admin only: "Sync now" dispatches
              a live run, and the public page stays free of it (issue #291). */}
          {editMode && experiment.id === "etsy-notion-sync" && (
            <div className="pt-8">
              <EtsySyncPanel />
            </div>
          )}
          {editMode && propertyLinks.length > 0 && (
            <div className="pt-8">
              <PropertyLinksPanel groups={propertyLinks} />
            </div>
          )}
        </div>
      </section>

      {/* Narrative statements (curated allowlist only) */}
      {showNarrative && (
        <main className="flex-1 bg-background-light px-4 md:px-8 lg:px-16 py-12">
          <div className="max-w-screen-xl mx-auto flex flex-col gap-8">
            {statements.map((field) => (
              <Statement key={field.label} {...field} />
            ))}
            {editMode &&
              missing.map((label) => <GhostPrompt key={label} label={label} />)}
            {experiment.impactScores && (
              <ImpactScoresDisplay
                scores={experiment.impactScores}
                rationale={impactRationale}
              />
            )}
            <ChangeArtifacts links={artifactLinks} />
          </div>
        </main>
      )}
      {/* All statements empty on a public page: no content band — keep the
          dark hero flush to the footer instead of a bare gap. */}
      {!showNarrative && <div className="flex-1 bg-background-primary" />}

      <Footer />
    </div>
  );
}
