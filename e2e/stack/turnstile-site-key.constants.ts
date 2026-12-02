/**
 * Site key baked into the front built for the end-to-end stack. Cloudflare's test keys are refused
 * by a production build, and the widget script is replaced by a local stub in every test
 * (testing/turnstile-stub.ts), so this value never reaches Cloudflare.
 */
export const E2E_TURNSTILE_SITE_KEY = '0x4AAAAAAAE2EStubbedSiteKey';
