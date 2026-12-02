/** Run settings, from `-e NAME=value` or the k6 service environment (devops/load/compose.load.yml). */
const read = (name: string, fallback: string): string => {
  const value = __ENV[name];
  return value === undefined || value === '' ? fallback : value;
};

export const BASE_URL = read('BASE_URL', 'http://localhost:4010');

/** The demo pricing manager created by the seed (public demo credentials, see README). */
export const MANAGER_EMAIL = read('MANAGER_EMAIL', 'manager@oneprice.example');
export const MANAGER_PASSWORD = read('MANAGER_PASSWORD', 'demo-manager-password');

/**
 * Divides every duration of a profile: `TIME_SCALE=5` turns a 10-minute soak into 2 minutes, for
 * a quick check of the scenario itself. Published results always use 1 unless stated otherwise.
 */
export const TIME_SCALE = Number(read('TIME_SCALE', '1'));

/** Multiplies every arrival rate of a profile, to adapt it to a bigger or smaller machine. */
export const RATE_SCALE = Number(read('RATE_SCALE', '1'));

/** Where handleSummary writes the JSON summary, inside the k6 container. */
export const RESULTS_DIRECTORY = read('RESULTS_DIRECTORY', '/results');
