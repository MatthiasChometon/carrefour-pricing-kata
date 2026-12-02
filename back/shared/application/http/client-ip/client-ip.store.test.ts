import { describe, expect, it } from 'vitest';
import { attachClientIp, findClientIp, readClientIp } from './client-ip.store.ts';

describe('client IP store', () => {
  it('prefers the address resolved by the middleware over req.ip', () => {
    const request = { ip: '172.70.1.1' };
    attachClientIp(request, '198.51.100.7');

    expect(findClientIp(request)).toBe('198.51.100.7');
    expect(readClientIp(request)).toBe('198.51.100.7');
  });

  it('falls back to req.ip on a request the middleware did not see', () => {
    expect(findClientIp({ ip: '203.0.113.5' })).toBe('203.0.113.5');
  });

  it('knows no address when the socket is gone, and buckets it as unknown for throttling', () => {
    const request = { ip: undefined };

    expect(findClientIp(request)).toBeUndefined();
    expect(readClientIp(request)).toBe('unknown');
  });
});
