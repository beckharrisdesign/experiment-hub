# Archive — google-ads-automation

**Archived:** 2026-11-30 · **Created:** 2026-08-31 · **Tasks:** 22/25
**Outcome:** SHIPPED

`lib/google-ads` controls the live Google Ads account from code. It created two paused campaigns and produced reports that match the Ads UI to the cent, used through `google-ads-campaign-service`.

**Evidence:**
- campaigns 24574836624 and 24579769133 in 671-160-6591
- `docs/ads/readouts/2026-11-01_2026-11-30.md`
- the live switch recorded in `docs/GOOGLE_ADS_SETUP.md` §5

**Left open:**
- `pauseCampaign`, `enableCampaign` and `setBudget` have never run against the account (tasks 1.4, 1.5). The first `start` of a campaign-service run exercises `enableCampaign`.
- The planned test-account walkthrough (4.1) was replaced, because BHD Test Manager has no accounts under it.
