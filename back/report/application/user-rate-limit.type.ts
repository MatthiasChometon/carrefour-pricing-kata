/** A throttler bucket: `limit` calls per `ttl` milliseconds. */
export type UserRateLimit = { readonly name: string; readonly limit: number; readonly ttl: number };
