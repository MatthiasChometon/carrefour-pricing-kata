import { describe, expect, it } from 'vitest';
import { EmailAddress } from './email-address.ts';

describe('EmailAddress', () => {
  it('ignores the case and the surrounding spaces of what was typed', () => {
    expect(EmailAddress.of('  Analyst@OnePrice.TEST ').value).toBe('analyst@oneprice.test');
  });

  it('equals another address typed differently but naming the same account', () => {
    const typed = EmailAddress.of('Analyst@OnePrice.test');

    expect(typed.equals(EmailAddress.of('analyst@oneprice.test'))).toBe(true);
    expect(typed.equals(EmailAddress.of('manager@oneprice.test'))).toBe(false);
  });
});
