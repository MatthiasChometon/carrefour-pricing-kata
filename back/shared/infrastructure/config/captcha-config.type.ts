/** Cloudflare Turnstile check on POST /auth/token. */
export type CaptchaConfig =
  | {
      readonly enabled: true;
      readonly secretKey: string;
      /** Host names the widget may be solved on; empty skips the check. */
      readonly expectedHostnames: readonly string[];
    }
  | { readonly enabled: false };
