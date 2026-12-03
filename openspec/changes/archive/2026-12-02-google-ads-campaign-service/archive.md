# Archive — google-ads-campaign-service

**Archived:** 2026-12-02 · **Created:** 2026-11-30 · **Tasks:** 26/27
**Outcome:** SHIPPED

The hub's Google Ads service turns a checked-in plan into a paused, capped campaign, refuses plans that break the convention, and reads out every campaign in the account to the cent. Burst 2 for the Etsy Listing Kit exists in the account, paused.

**Evidence:**
- `scripts/ads/create.ts`, `start.ts`, `readout.ts`, `check-dates.ts` and `lib/google-ads/` (#674). Since #691 they read each experiment's conversion action from Notion.
- Burst 2, campaign 24579769133, created paused 2026-11-30 and checked in the Ads UI (task 4.3)
- An all-time readout equal to the Ads UI for all nine campaigns, to the cent and click for click (task 4.2). Saved copy: `docs/ads/readouts/2026-11-01_2026-11-30.md`
- Promoted specs `openspec/specs/ad-plan-campaigns/spec.md` and `openspec/specs/ad-campaign-readout/spec.md`

**Left open:**
- Task 1.6: `start` has never run live, because no run has been started. Enabling a campaign is unit-tested only. The first real start, probably burst 2, is the live check.
- The promoted specs differ from the deltas in two places. The plan spec's pass condition names the plan's locations (the US, for burst 2), not "US and Canada". The readout spec has a third label, "unattributed", and decides "legacy" from the fixed list of pre-convention campaign names, as the code does.
- `notion-only-registry` §5.1 still adds a delta to both specs saying the registry is Notion, and that legacy campaigns are still decided by name in code.
