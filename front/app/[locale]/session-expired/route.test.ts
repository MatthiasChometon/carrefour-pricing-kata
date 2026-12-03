import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET } from './route';

const { clearSession } = vi.hoisted(() => ({ clearSession: vi.fn<() => Promise<void>>() }));

vi.mock('@/shared/session/session', () => ({ clearSession }));

const expire = (locale: string): ReturnType<typeof GET> =>
  GET(new Request(`http://0.0.0.0:3000/${locale}/session-expired`), {
    params: Promise.resolve({ locale }),
  });

describe('session-expired handler', () => {
  beforeEach(() => {
    clearSession.mockReset().mockResolvedValue();
  });

  it('forgets the session and sends the person to sign-in on the host the browser used', async () => {
    const response = await expire('fr');

    expect(clearSession).toHaveBeenCalledOnce();
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('/fr/sign-in?expired=1');
  });

  it('falls back to the default locale for an unknown one', async () => {
    const response = await expire('xx');

    expect(response.headers.get('location')).toBe('/en/sign-in?expired=1');
  });
});
