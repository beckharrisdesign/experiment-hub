-- How many newsletter confirm emails went out each day
-- (openspec/changes/plc-newsletter-resend, design decision 5).
--
-- Peace Love & Compost's signup stops at 50 a day, so it can never use up the
-- 100 a day Resend allows all of Katy's apps. Days are UTC because Resend's
-- are. A date and a number: no addresses are kept here or anywhere in Supabase.
--
-- RLS on, no client policies: service-role only, like openrouter_calls (039).

create table if not exists public.plc_newsletter_daily (
  day   date primary key,
  sent  integer not null default 0 check (sent >= 0)
);

alter table public.plc_newsletter_daily enable row level security;
revoke all on public.plc_newsletter_daily from public, anon, authenticated;
grant all on public.plc_newsletter_daily to service_role;

-- Take one of today's slots. True if there was one. One statement, so two
-- readers at the same moment can't both be the 50th.
create or replace function public.plc_newsletter_take_slot(p_limit integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  taken integer;
begin
  if p_limit < 1 then
    return false;
  end if;
  insert into public.plc_newsletter_daily as d (day, sent)
  values ((now() at time zone 'utc')::date, 1)
  on conflict (day) do update set sent = d.sent + 1 where d.sent < p_limit
  returning d.sent into taken;
  return taken is not null;
end;
$$;

-- Give one back when nothing was sent: a refused repeat, or a failed send.
create or replace function public.plc_newsletter_give_slot_back()
returns void
language sql
set search_path = ''
as $$
  update public.plc_newsletter_daily
  set sent = sent - 1
  where day = (now() at time zone 'utc')::date and sent > 0;
$$;

revoke all on function public.plc_newsletter_take_slot(integer) from public, anon, authenticated;
revoke all on function public.plc_newsletter_give_slot_back() from public, anon, authenticated;
grant execute on function public.plc_newsletter_take_slot(integer) to service_role;
grant execute on function public.plc_newsletter_give_slot_back() to service_role;
