-- The hub's OpenRouter ledger (openspec/changes/openrouter-shared-service, design D4).
--
-- OpenRouter splits spend only by API key, and the hub uses one key for every
-- experiment. So lib/openrouter.ts writes one row per call here, failures
-- included, with the cost OpenRouter reported for it, and spend per experiment
-- is a GROUP BY: the openrouter_spend view below.
--
-- RLS on, no client policies: service-role only, like esp_costs (019).
-- Writes come from server code only.

create table if not exists public.openrouter_calls (
  id               uuid primary key default gen_random_uuid(),
  created_at       timestamptz not null default now(),
  experiment       text not null,                  -- the experiment's repo slug
  requested_model  text not null,                  -- the model the caller asked for
  model            text,                           -- the model that answered
  generation_id    text,                           -- OpenRouter's id; /api/v1/generation?id= looks it up
  ok               boolean not null,
  reason           text,                           -- why it failed: bad-key, out-of-credit, rate-limited, bad-output, error
  status           integer,                        -- HTTP status of the call
  input_tokens     integer,
  output_tokens    integer,
  cost_usd         numeric(14, 8),                 -- as OpenRouter reported it; null = unpriced, not free
  ms               integer not null default 0
);

create index if not exists openrouter_calls_experiment_created_idx
  on public.openrouter_calls (experiment, created_at desc);

alter table public.openrouter_calls enable row level security;

-- Spend per experiment. security_invoker so the view never reads with more
-- rights than whoever queries it (service role, or Katy in the dashboard).
create or replace view public.openrouter_spend
with (security_invoker = true) as
select
  experiment,
  count(*)                                    as calls,
  count(*) filter (where not ok)              as failures,
  count(*) filter (where cost_usd is null)    as unpriced,
  coalesce(sum(cost_usd), 0)                  as total_usd,
  min(created_at)                             as first_call,
  max(created_at)                             as last_call
from public.openrouter_calls
group by experiment;

revoke all on public.openrouter_calls from public, anon, authenticated;
revoke all on public.openrouter_spend from public, anon, authenticated;
