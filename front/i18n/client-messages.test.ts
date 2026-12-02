import { describe, expect, it } from 'vitest';
import { CLIENT_NAMESPACES, pickClientMessages } from './client-messages';
import { messages } from './messages';

describe('pickClientMessages', () => {
  it('ships only the client namespaces to the browser', () => {
    expect(Object.keys(pickClientMessages(messages.en)).sort()).toEqual(
      [...CLIENT_NAMESPACES].sort(),
    );
  });

  it('keeps each namespace whole', () => {
    expect(pickClientMessages(messages.fr).SignIn).toEqual(messages.fr.SignIn);
  });
});
