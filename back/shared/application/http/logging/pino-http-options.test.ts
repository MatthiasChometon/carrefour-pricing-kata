import type { IncomingMessage, ServerResponse } from 'node:http';
import { describe, expect, it } from 'vitest';
import { pinoHttpOptions } from './pino-http-options.ts';

type Serializer = (value: unknown) => unknown;

describe('pinoHttpOptions', () => {
  const options = pinoHttpOptions('info');

  it('logs a request as its id, method and path only: no header, token, query or body', () => {
    const serializeRequest = options.serializers?.['req'] as Serializer;

    const logged = serializeRequest({
      id: 'req-1',
      method: 'POST',
      url: '/auth/token?email=manager@oneprice.example',
      headers: { authorization: 'Bearer eyJ.secret.token', cookie: 'session=1' },
      raw: { body: { password: 'demo-manager-password' } },
    });

    expect(logged).toEqual({ id: 'req-1', method: 'POST', path: '/auth/token' });
  });

  it('logs a response as its status code only', () => {
    const serializeResponse = options.serializers?.['res'] as Serializer;

    const logged = serializeResponse({ statusCode: 201, headers: { 'set-cookie': 'x' } });

    expect(logged).toEqual({ statusCode: 201 });
  });

  it('keeps a safe incoming request id and echoes it in the response', () => {
    const headers: Record<string, string> = {};
    const response = {
      setHeader: (name: string, value: string) => (headers[name] = value),
    } as unknown as ServerResponse;
    const request = { headers: { 'x-request-id': 'abc-123' } } as unknown as IncomingMessage;

    const id = options.genReqId?.(request, response);

    expect(id).toBe('abc-123');
    expect(headers).toEqual({ 'x-request-id': 'abc-123' });
  });

  it('replaces an unsafe incoming request id', () => {
    const response = { setHeader: () => undefined } as unknown as ServerResponse;
    const request = {
      headers: { 'x-request-id': 'line\nbreak injected' },
    } as unknown as IncomingMessage;

    expect(options.genReqId?.(request, response)).toMatch(/^[0-9a-f-]{36}$/);
  });
});
