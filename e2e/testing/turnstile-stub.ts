import type { BrowserContext } from '@playwright/test';

/** Script URL the Turnstile widget loads (@marsidev/react-turnstile). */
const TURNSTILE_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js*';

export const STUB_TURNSTILE_TOKEN = 'e2e-turnstile-token';

/**
 * A stand-in for Cloudflare's `api.js`: the same global API (`render`, `reset`, `remove`,
 * `getResponse`, `isExpired`), solved at once with a fixed token in the hidden field the form
 * posts. It calls the `onload` callback named in its own URL, as the real script does.
 */
const STUB_SCRIPT = `(() => {
  const TOKEN = ${JSON.stringify(STUB_TURNSTILE_TOKEN)};
  const script = document.currentScript;
  const onload = script ? new URL(script.src).searchParams.get('onload') : null;
  const widgets = new Map();
  let count = 0;
  window.turnstile = {
    render(container, options = {}) {
      const host = typeof container === 'string' ? document.querySelector(container) : container;
      const id = 'e2e-turnstile-' + (count += 1);
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = options['response-field-name'] || 'cf-turnstile-response';
      input.value = TOKEN;
      host.append(input);
      widgets.set(id, { input, options });
      queueMicrotask(() => options.callback && options.callback(TOKEN));
      return id;
    },
    reset(id) {
      const widget = widgets.get(id);
      if (widget) queueMicrotask(() => widget.options.callback && widget.options.callback(TOKEN));
    },
    remove(id) {
      const widget = widgets.get(id);
      if (widget) widget.input.remove();
      widgets.delete(id);
    },
    getResponse() { return TOKEN; },
    isExpired() { return false; },
    execute() {},
    ready(callback) { callback(); },
  };
  if (onload && typeof window[onload] === 'function') window[onload]();
})();`;

/** Serves the stub instead of Cloudflare's script, so sign-in never depends on a third party. */
export const stubTurnstile = async (context: BrowserContext): Promise<void> => {
  await context.route(TURNSTILE_SCRIPT, (route) =>
    route.fulfill({ status: 200, contentType: 'text/javascript', body: STUB_SCRIPT }),
  );
};
