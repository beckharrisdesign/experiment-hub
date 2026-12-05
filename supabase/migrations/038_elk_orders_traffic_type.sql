-- instrument-from-day-one 3.18: who placed an Etsy Listing Kit order.
--
-- The browser's traffic class (lib/analytics/traffic.ts) rides with checkout
-- and is stored here, so the server-side GA4 purchase and generation_completed
-- events carry `traffic_type` and readouts can tell Katy's test purchases from
-- real ones. Orders from before this column stay null and count as
-- unlabelled, never as visitor.

alter table elk_orders add column if not exists traffic_type text;

alter table elk_orders drop constraint if exists elk_orders_traffic_type_check;
alter table elk_orders add constraint elk_orders_traffic_type_check
  check (traffic_type is null or traffic_type in ('visitor', 'internal', 'dev'));

comment on column elk_orders.traffic_type is
  'Traffic class of the browser that started checkout: visitor, internal (Katy) or dev. Null for orders placed before labelling.';
