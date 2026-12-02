-- API accounts. Passwords are stored as scrypt hashes, never in clear (see auth/infrastructure).
create type app_user_role as enum ('pricing_manager', 'data_analyst');

create table app_user (
  id bigint generated always as identity primary key,
  email text not null,
  password_hash text not null,
  role app_user_role not null,
  created_at timestamptz not null default now(),
  constraint app_user_email_uq unique (email),
  constraint app_user_email_ck check (
    email = lower(email) and char_length(email) between 3 and 254 and email like '%_@_%'
  ),
  constraint app_user_password_hash_ck check (password_hash ~ '^scrypt\$[0-9]+\$[0-9]+\$[0-9]+\$')
);
