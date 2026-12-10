/**
 * One live OpenRouter call through the hub's shared module (lib/openrouter.ts),
 * recorded in the hub's openrouter_calls ledger like any experiment's call
 * (openrouter-shared-service design D7). Prints the model, answer, cost and
 * time; never the key.
 *
 *   bash scripts/run-openrouter-probe.sh [experiment] [model]
 *
 * Run through the wrapper from Katy's terminal (vault keys). Costs a small
 * fraction of a cent.
 */
import { PROBE_EXPERIMENT, PROBE_MODEL, probeSummary, runOpenRouterProbe } from "@/lib/openrouter-probe";

async function main() {
  const experiment = process.argv[2] || PROBE_EXPERIMENT;
  const model = process.argv[3] || PROBE_MODEL;
  console.log(`OpenRouter probe as "${experiment}" on ${model}…`);
  const summary = probeSummary(await runOpenRouterProbe({ experiment, model }));
  console.log(JSON.stringify(summary, null, 2));
  if (!summary.ok) process.exit(1);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
