/**
 * Keyword research for an ad burst. Read-only: it creates nothing in Google Ads.
 *
 *   op run --env-file=.env.local -- pnpm tsx scripts/ads/keyword-research.ts [--search-terms]
 *
 * Prints, for the US in English:
 *  1. Keyword Planner ideas for each seed group: monthly searches, competition,
 *     and the top-of-page bid range (what a max CPC has to reach to show).
 *  2. The search terms that actually triggered the kit's past campaigns.
 *
 * Seeds live below; edit them to research another burst.
 */
import { enums } from "google-ads-api";
import { getGoogleAdsCustomer, resolveCustomerId } from "../../lib/google-ads/client";
import { describeAdsError } from "../../lib/google-ads/errors";

const SEEDS: Record<string, string[]> = {
  "wall-art": [
    "wall art mockup",
    "frame mockup",
    "printable mockup",
    "poster mockup",
    "art print mockup",
    "wall art mockup generator",
    "frame mockup generator",
    "printable wall art mockup",
  ],
  embroidery: [
    "embroidery mockup",
    "embroidery hoop mockup",
    "hoop mockup",
    "embroidery pattern mockup",
    "embroidery mockup generator",
    "embroidery mockup template",
  ],
};
const IDEAS_PER_GROUP = 30;
const SEARCH_TERMS_SINCE = "2026-08-01";

const usd = (micros: unknown) =>
  micros == null ? "    -" : `$${(Number(micros) / 1e6).toFixed(2)}`.padStart(6);

async function main(): Promise<void> {
  const customer = getGoogleAdsCustomer();
  const customerId = resolveCustomerId();

  const onlyTerms = process.argv.includes("--search-terms");
  for (const [group, keywords] of onlyTerms ? [] : Object.entries(SEEDS)) {
    const res: unknown = await customer.keywordPlanIdeas.generateKeywordIdeas({
      customer_id: customerId,
      language: "languageConstants/1000",
      geo_target_constants: ["geoTargetConstants/2840"],
      keyword_plan_network: enums.KeywordPlanNetwork.GOOGLE_SEARCH,
      include_adult_keywords: false,
      keyword_seed: { keywords },
    } as never);
    const rows = (Array.isArray(res) ? res : ((res as { results?: unknown[] })?.results ?? [])) as {
      text?: string;
      keyword_idea_metrics?: {
        avg_monthly_searches?: number | string;
        competition?: number | string;
        low_top_of_page_bid_micros?: number | string;
        high_top_of_page_bid_micros?: number | string;
      };
    }[];
    const seeds = new Set(keywords);
    const sorted = rows
      .map((r) => ({ text: r.text ?? "", m: r.keyword_idea_metrics ?? {} }))
      .sort((a, b) => Number(b.m.avg_monthly_searches ?? 0) - Number(a.m.avg_monthly_searches ?? 0));
    const shown = [...sorted.filter((r) => seeds.has(r.text)), ...sorted.filter((r) => !seeds.has(r.text)).slice(0, IDEAS_PER_GROUP)];

    console.log(`\n## ${group} (${rows.length} ideas; seeds marked *)\n`);
    console.log("searches/mo | competition | top-of-page low | high | keyword");
    for (const { text, m } of shown) {
      const comp = typeof m.competition === "number" ? enums.KeywordPlanCompetitionLevel[m.competition] : m.competition;
      console.log(
        `${String(m.avg_monthly_searches ?? "-").padStart(11)} | ${String(comp ?? "-").padEnd(11)} | ${usd(m.low_top_of_page_bid_micros).padStart(15)} | ${usd(m.high_top_of_page_bid_micros)} | ${seeds.has(text) ? "*" : " "}${text}`,
      );
    }
  }

  const terms = await customer.query(`
    SELECT campaign.name, search_term_view.search_term, metrics.impressions, metrics.clicks, metrics.cost_micros
    FROM search_term_view
    WHERE segments.date BETWEEN '${SEARCH_TERMS_SINCE}' AND '${new Date().toISOString().slice(0, 10)}' AND campaign.name LIKE 'etsy-listing-kit%'
    ORDER BY metrics.impressions DESC
    LIMIT 100`);
  console.log(`\n## Search terms that triggered etsy-listing-kit campaigns since ${SEARCH_TERMS_SINCE}\n`);
  console.log("impr | clicks | cost | campaign | search term");
  for (const t of terms) {
    console.log(
      `${String(t.metrics?.impressions ?? 0).padStart(4)} | ${String(t.metrics?.clicks ?? 0).padStart(6)} | ${usd(t.metrics?.cost_micros)} | ${t.campaign?.name} | ${t.search_term_view?.search_term}`,
    );
  }
  if (terms.length === 0) console.log("(none)");
}

main().catch((err: unknown) => {
  for (const line of describeAdsError(err)) console.error(line);
  process.exit(1);
});
