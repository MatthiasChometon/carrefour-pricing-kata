create function ean13_is_valid(candidate text) returns boolean
language sql immutable strict parallel safe
as $$
  select case
    when candidate ~ '^[0-9]{13}$' then
      (10 - (
        select sum(substr(candidate, pos, 1)::int * case when pos % 2 = 0 then 3 else 1 end)
        from generate_series(1, 12) as pos
      ) % 10) % 10 = substr(candidate, 13, 1)::int
    else false
  end
$$;

create table product (
  id bigint generated always as identity primary key,
  ean char(13) not null,
  label text not null,
  category_id smallint not null,
  base_price_cents integer not null,
  created_at timestamptz not null default now(),
  constraint product_ean_uq unique (ean),
  constraint product_ean_ck check (ean13_is_valid(ean)),
  constraint product_label_ck check (char_length(label) between 1 and 200),
  constraint product_base_price_ck check (base_price_cents > 0),
  constraint product_category_fk foreign key (category_id) references category (id)
);

-- Serves: product listings and joins by category.
create index product_category_idx on product (category_id);
