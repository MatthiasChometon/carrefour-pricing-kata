import { ScryptPasswordHasher } from '../auth/infrastructure/password/scrypt-password-hasher.ts';

const password = process.argv[2];
if (password === undefined || password === '') {
  console.error('Usage: pnpm --filter @oneprice/back db:hash-password <password>');
  process.exitCode = 1;
} else {
  console.log(await new ScryptPasswordHasher().hash(password));
}
