/** What the Turnstile verifier needs; `fetch` and `timeoutMs` are replaced in tests. */
export type TurnstileOptions = {
  readonly secretKey: string;
  /** Host names the widget may be solved on; empty accepts any. */
  readonly expectedHostnames: readonly string[];
  readonly fetch?: typeof fetch;
  readonly timeoutMs?: number;
};
