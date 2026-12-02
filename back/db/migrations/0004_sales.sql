create table sale (
  id bigint generated always as identity primary key,
  sold_at timestamptz not null,
  segment_code text not null,
  store_code text not null,
  constraint sale_segment_fk foreign key (segment_code) references customer_segment (code),
  constraint sale_store_code_ck check (char_length(store_code) between 1 and 20)
);

create table sale_line (
  id bigint generated always as identity primary key,
  sale_id bigint not null,
  product_id bigint not null,
  quantity integer not null,
  unit_base_price_cents integer not null,
  discount_cents integer not null default 0,
  pricing_rule_id bigint,
  line_total_cents integer generated always as (quantity * unit_base_price_cents - discount_cents) stored,
  constraint sale_line_sale_fk foreign key (sale_id) references sale (id) on delete cascade,
  constraint sale_line_product_fk foreign key (product_id) references product (id),
  constraint sale_line_rule_fk foreign key (pricing_rule_id) references pricing_rule (id),
  constraint sale_line_quantity_ck check (quantity > 0),
  constraint sale_line_unit_price_ck check (unit_base_price_cents > 0),
  constraint sale_line_discount_ck check (discount_cents >= 0),
  constraint sale_line_total_ck check (quantity * unit_base_price_cents - discount_cents >= 0)
);

-- Serves: period reports (sales between two instants); a BRIN index would be smaller on append-only data.
create index sale_sold_at_idx on sale (sold_at);

-- Serves: loading the lines of a receipt and joining sale to sale_line.
create index sale_line_sale_idx on sale_line (sale_id);

-- Serves: per-product revenue and units in reports.
create index sale_line_product_idx on sale_line (product_id);

-- Serves: per-rule effectiveness reports; only discounted lines are indexed.
create index sale_line_rule_idx on sale_line (pricing_rule_id) where pricing_rule_id is not null;
