-- DEMO ACCOUNTS ONLY, never to be created on a real environment (passwords in README, "Demo users").
--   manager@oneprice.example / demo-manager-password  -> pricing_manager
--   analyst@oneprice.example / demo-analyst-password  -> data_analyst
-- Hashes produced by `pnpm --filter @oneprice/back auth:hash-password <password>`.
-- 0001_clear.sql leaves app_user alone and the upsert keeps one row per email: re-seeding is idempotent.
insert into app_user (email, password_hash, role) values
  (
    'manager@oneprice.example',
    'scrypt$16384$8$1$0hmkJOXJLYN5mc8KUHAONg==$9QOm7My23abi0iR9+7JrvxLAqTaw875im9Bf7unVgSesgEV+fZyB+6hcS6QYlGXUGx1WDzfcZx4bIR+luIBGTQ==',
    'pricing_manager'
  ),
  (
    'analyst@oneprice.example',
    'scrypt$16384$8$1$ek7bSiFmU7AEOZerFxMTKg==$QON9TF33tdrH487oCi4tLCrJdCMvkebltqx2OPWhz1N7VoPGaC56bnFus99yqf3/Ep/C9B7e1Op7MQxrC1kPIQ==',
    'data_analyst'
  )
on conflict (email) do update
  set password_hash = excluded.password_hash, role = excluded.role;
