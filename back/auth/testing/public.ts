/** The test helpers of the auth slice that the tests of other slices may use. */
export { issueTestToken } from './issue-test-token.ts';
export { TEST_CAPTCHA_TOKEN, UNAVAILABLE_CAPTCHA_TOKEN } from './captcha/fake-captcha-verifier.ts';
export { withFakeCaptcha } from './captcha/with-fake-captcha.ts';
export { testAuthConfig } from './test-auth-config.ts';
