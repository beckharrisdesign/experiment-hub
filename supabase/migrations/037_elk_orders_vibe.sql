-- elk-wall-art-pack 3.9a (design decision 11): the room style a wall-art order
-- was previewed and bought in. Wall-art preview and checkout always send it;
-- fulfillment renders that vibe's scenes. Embroidery and evaluation-path
-- orders leave it null.

alter table elk_orders add column if not exists vibe text;

alter table elk_orders drop constraint if exists elk_orders_vibe_check;
alter table elk_orders add constraint elk_orders_vibe_check
  check (vibe is null or vibe in ('japandi', 'dark-academia', 'woodsy-apothecary'));

comment on column elk_orders.vibe is
  'Wall-art room style: japandi, dark-academia or woodsy-apothecary. Null for other orders.';
