import { describe, expect, it } from 'vitest';
import { ScryptPasswordHasher } from './scrypt-password-hasher.ts';

const SALT = Buffer.alloc(16, 1).toString('base64');
const KEY = Buffer.alloc(64, 2).toString('base64');
const SHORT_KEY = Buffer.alloc(4, 2).toString('base64');

describe('ScryptPasswordHasher', () => {
  const hasher = new ScryptPasswordHasher();

  it('verifies a password against its own hash', async () => {
    const hash = await hasher.hash('correct horse battery staple');

    await expect(hasher.verify('correct horse battery staple', hash)).resolves.toBe(true);
  });

  it('rejects another password', async () => {
    const hash = await hasher.hash('correct horse battery staple');

    await expect(hasher.verify('Correct horse battery staple', hash)).resolves.toBe(false);
  });

  it('salts every hash so equal passwords never share a hash', async () => {
    const [first, second] = await Promise.all([hasher.hash('same'), hasher.hash('same')]);

    expect(first).not.toBe(second);
    expect(first).toMatch(/^scrypt\$16384\$8\$1\$/);
  });

  it.each([
    ['not a hash', 'not-a-hash'],
    ['a cost that is not a power of two', `scrypt$1000$8$1$${SALT}$${KEY}`],
    ['a cost above the bound', `scrypt$${2 ** 30}$8$1$${SALT}$${KEY}`],
    ['a zero block size', `scrypt$16384$0$1$${SALT}$${KEY}`],
    ['a parallelisation above the bound', `scrypt$16384$8$99$${SALT}$${KEY}`],
    ['a memory cost above the bound', `scrypt$131072$32$1$${SALT}$${KEY}`],
    ['a key that is too short', `scrypt$16384$8$1$${SALT}$${SHORT_KEY}`],
    ['an empty salt', `scrypt$16384$8$1$$${KEY}`],
  ])('treats %s as a mismatch without throwing', async (_label, hash) => {
    await expect(hasher.verify('anything', hash)).resolves.toBe(false);
  });

  it('offers a well-formed decoy hash that no password matches', async () => {
    await expect(hasher.verify('', hasher.decoyHash)).resolves.toBe(false);
    expect(hasher.decoyHash).toMatch(/^scrypt\$16384\$8\$1\$/);
  });
});
