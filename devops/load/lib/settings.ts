import { DEMO_MANAGER } from '../seed/demo-manager.constants.ts';

/** Run settings, from `-e NAME=value` or the k6 service environment (devops/load/compose.load.yml). */
const read = (name: string, fallback: string): string => {
  const value = __ENV[name];
  return value === undefined || value === '' ? fallback : value;
};

export const BASE_URL = read('BASE_URL', 'http://localhost:4010');

/** The account k6 signs in with: the seed's demo pricing manager unless told otherwise. */
export const MANAGER_EMAIL = read('MANAGER_EMAIL', DEMO_MANAGER.email);
export const MANAGER_PASSWORD = read('MANAGER_PASSWORD', DEMO_MANAGER.password);

/**
 * Sent as `captchaToken` on sign-in. The load overlay runs the API with Turnstile off, which accepts
 * any non-empty token; against a stack using Cloudflare's always-pass test secret it passes too.
 */
export const CAPTCHA_TOKEN = read('CAPTCHA_TOKEN', 'k6-load-test');

/**
 * Divides every duration of a profile: `TIME_SCALE=5` turns a 10-minute soak into 2 minutes, for
 * a quick check of the scenario itself. Published results always use 1 unless stated otherwise.
 */
export const TIME_SCALE = Number(read('TIME_SCALE', '1'));

/** Multiplies every arrival rate of a profile, to adapt it to a bigger or smaller machine. */
export const RATE_SCALE = Number(read('RATE_SCALE', '1'));
