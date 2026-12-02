/** The phase Next.js sets while `next build` prerenders pages. */
export const BUILD_PHASE = 'phase-production-build';

/**
 * Production-only rules apply when the app serves real traffic, not while `next build` runs:
 * the build has no runtime secrets, and the server checks everything again when it starts.
 */
export const isProductionRuntime = (source: Record<string, string | undefined>): boolean =>
  source['NODE_ENV'] === 'production' && source['NEXT_PHASE'] !== BUILD_PHASE;
