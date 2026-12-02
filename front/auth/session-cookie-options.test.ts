import { describe, expect, it } from 'vitest';
import { sessionCookieOptions } from './session-cookie-options';

describe('sessionCookieOptions', () => {
  it('keeps the token away from JavaScript and cross-site sub-requests, for its lifetime', () => {
    expect(sessionCookieOptions({ maxAgeSeconds: 900, secure: true })).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 900,
    });
  });

  it('drops Secure only when asked, for http://localhost', () => {
    expect(sessionCookieOptions({ maxAgeSeconds: 900, secure: false }).secure).toBe(false);
  });
});
