-- The Etsy Listing Kit copilot's intake records
-- (openspec/changes/elk-listing-copilot, design decisions 8 and 9).
--
-- One elk_intakes row per photo set read (or refused) by the copilot, and
-- seven elk_intake_fields rows once the seller presses Looks right or saves
-- the details by hand. The model's value sits next to the seller's, so "how
-- often do sellers change materials" is one query.
--
-- RLS on, no client policies: service-role only, like openrouter_calls (039).

create table if not exists public.elk_intakes (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  source            text not null default 'web' check (source in ('web', 'honesty_run')),
  ip_hash           text,                                -- HMAC of the visitor's IP; the throttle counts by it
  model             text,                                -- set only when a model call was made
  prompt_version    text,                                -- short hash of the founder's prompt
  status            text not null check (status in ('ok', 'needs_new_photo', 'failed', 'manual')),
  failure_code      text,                                -- design decision 6; null on an ok reading
  summary_sentence  text,
  unclear           jsonb not null default '[]'::jsonb,
  photo_issues      jsonb not null default '[]'::jsonb,
  reading           jsonb,                               -- the model's parsed reply, kept for the rule check
  photo_count       integer not null default 0,
  photo_paths       text[] not null default '{}',        -- emptied by the 30-day cleanup
  confirmed_at      timestamptz,
  entry             text check (entry in ('reading', 'manual'))
);

create index if not exists elk_intakes_ip_created_idx on public.elk_intakes (ip_hash, created_at desc);
create index if not exists elk_intakes_created_idx on public.elk_intakes (created_at);

create table if not exists public.elk_intake_fields (
  intake_id    uuid not null references public.elk_intakes (id) on delete cascade,
  key          text not null check (key in (
                 'product_type', 'materials', 'color', 'approx_size',
                 'style', 'visible_text', 'quantity_in_photo')),
  model_value  text,                                     -- null on manual entry, or when the model couldn't tell
  confidence   text check (confidence in ('high', 'medium', 'low')),
  evidence     text,
  final_value  text,
  changed      boolean not null,
  primary key (intake_id, key)
);

alter table public.elk_intakes enable row level security;
alter table public.elk_intake_fields enable row level security;
revoke all on public.elk_intakes from public, anon, authenticated;
revoke all on public.elk_intake_fields from public, anon, authenticated;

-- Downscaled copies only (1024px JPEG), at <intake_id>/<n>.jpg. Never public;
-- a reopened reading gets short-lived signed URLs. Deleted after 30 days.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('elk-copilot-photos', 'elk-copilot-photos', false, 2097152, array['image/jpeg'])
on conflict (id) do nothing;
