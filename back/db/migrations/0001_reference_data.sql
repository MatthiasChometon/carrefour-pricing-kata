create table customer_segment (
  code text primary key,
  label text not null,
  constraint customer_segment_code_ck check (code ~ '^[a-z_]{1,30}$'),
  constraint customer_segment_label_ck check (char_length(label) between 1 and 80)
);

insert into customer_segment (code, label) values
  ('standard', 'Standard customer'),
  ('loyalty', 'Carrefour loyalty card holder'),
  ('pass', 'Carrefour Pass holder');

create table category (
  id smallint generated always as identity primary key,
  code text not null,
  label text not null,
  constraint category_code_uq unique (code),
  constraint category_code_ck check (code ~ '^[a-z0-9-]{1,40}$'),
  constraint category_label_ck check (char_length(label) between 1 and 80)
);
