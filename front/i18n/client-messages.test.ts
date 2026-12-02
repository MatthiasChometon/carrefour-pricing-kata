import { describe, expect, it } from 'vitest';
import { SERVER_ONLY_NAMESPACES, pickClientMessages } from './client-messages';
import { messages } from './messages';

describe('pickClientMessages', () => {
  it('keeps the server-only namespaces out of the browser', () => {
    const shipped = Object.keys(pickClientMessages(messages.en));

    expect(shipped.sort()).toEqual(
      Object.keys(messages.en)
        .filter((namespace) => !(SERVER_ONLY_NAMESPACES as readonly string[]).includes(namespace))
        .sort(),
    );
  });

  it('keeps each client namespace whole', () => {
    expect(pickClientMessages(messages.fr).Rules).toEqual(messages.fr.Rules);
  });
});
