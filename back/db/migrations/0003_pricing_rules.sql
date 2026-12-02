create type pricing_rule_kind as enum ('percentage', 'fixed_amount', 'buy_x_get_y');
create type pricing_rule_status as enum ('draft', 'active', 'archived');

create table pricing_rule (
  id bigint generated always as identity primary key,
  name text not null,
  description text,
  kind pricing_rule_kind not null,
  percentage_off numeric(5, 2),
  amount_off_cents integer,
  buy_quantity smallint,
  get_quantity smallint,
  product_id bigint,
  category_id smallint,
  segment_code text,
  valid_from timestamptz not null,
  valid_until timestamptz,
  priority smallint not null default 0,
  stackable boolean not null default false,
  status pricing_rule_status not null default 'draft',
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pricing_rule_name_ck check (char_length(name) between 1 and 120),
  constraint pricing_rule_description_ck check (char_length(description) <= 1000),
  constraint pricing_rule_percentage_range_ck check (percentage_off > 0 and percentage_off <= 100),
  constraint pricing_rule_amount_positive_ck check (amount_off_cents > 0),
  constraint pricing_rule_buy_quantity_ck check (buy_quantity >= 1),
  constraint pricing_rule_get_quantity_ck check (get_quantity >= 1),
  constraint pricing_rule_period_ck check (valid_until > valid_from),
  constraint pricing_rule_priority_ck check (priority between 0 and 1000),
  constraint pricing_rule_version_ck check (version >= 1),
  constraint pricing_rule_single_target_ck check (num_nonnulls(product_id, category_id) = 1),
  constraint pricing_rule_percentage_columns_ck check (
    kind <> 'percentage'
    or (percentage_off is not null
      and num_nonnulls(amount_off_cents, buy_quantity, get_quantity) = 0)
  ),
  constraint pricing_rule_fixed_amount_columns_ck check (
    kind <> 'fixed_amount'
    or (amount_off_cents is not null
      and percentage_off is null and num_nonnulls(buy_quantity, get_quantity) = 0)
  ),
  constraint pricing_rule_buy_x_get_y_columns_ck check (
    kind <> 'buy_x_get_y'
    or (buy_quantity is not null and get_quantity is not null
      and num_nonnulls(percentage_off, amount_off_cents) = 0)
  ),
  constraint pricing_rule_product_fk foreign key (product_id) references product (id),
  constraint pricing_rule_category_fk foreign key (category_id) references category (id),
  constraint pricing_rule_segment_fk foreign key (segment_code) references customer_segment (code)
);

create table pricing_rule_time_window (
  pricing_rule_id bigint not null,
  iso_weekday smallint not null,
  starts_at time not null,
  ends_at time not null,
  constraint pricing_rule_time_window_pk primary key (pricing_rule_id, iso_weekday, starts_at),
  constraint pricing_rule_time_window_rule_fk foreign key (pricing_rule_id)
    references pricing_rule (id) on delete cascade,
  constraint pricing_rule_time_window_weekday_ck check (iso_weekday between 1 and 7),
  constraint pricing_rule_time_window_order_ck check (ends_at > starts_at)
);

-- Serves: the quote engine looking for active rules targeting one product.
create index pricing_rule_active_product_idx on pricing_rule (product_id) where status = 'active';

-- Serves: the quote engine looking for active rules targeting one category.
create index pricing_rule_active_category_idx on pricing_rule (category_id) where status = 'active';

-- Serves: the paginated rule list, filtered by status, ordered by priority then id.
create index pricing_rule_list_idx on pricing_rule (status, priority desc, id);
