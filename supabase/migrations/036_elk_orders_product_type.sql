-- elk-wall-art-pack 3.2 (design decision 3): the product type an upload-path
-- order was built as. Preview and checkout always send it; the order row is
-- the source of truth for fulfillment, /api/order and /api/download.
-- Evaluation-path orders (listing_id set) leave it null and keep today's
-- behaviour.

alter table elk_orders add column if not exists product_type text;

alter table elk_orders drop constraint if exists elk_orders_product_type_check;
alter table elk_orders add constraint elk_orders_product_type_check
  check (product_type is null or product_type in ('embroidery', 'wall-art'));

comment on column elk_orders.product_type is
  'Pack type chosen before upload: embroidery or wall-art. Null for evaluation-path orders.';
