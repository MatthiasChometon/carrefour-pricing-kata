import type { NextFunction, Request, Response } from 'express';
import { CF_CONNECTING_IP_HEADER } from './cf-connecting-ip.constants.ts';
import { attachClientIp } from './client-ip.store.ts';
import type { IsTrustedPeer } from './is-trusted-peer.type.ts';
import { resolveClientIp } from './resolve-client-ip.ts';

/**
 * Resolves the client IP once per request, before any guard: the throttler key and the captcha
 * `remoteip` read it from the client IP store.
 */
export const clientIpMiddleware =
  (isCloudflarePeer: IsTrustedPeer | undefined) =>
  (request: Request, _response: Response, next: NextFunction): void => {
    const ip = resolveClientIp(
      {
        ip: request.ip,
        peer: request.socket.remoteAddress,
        cfConnectingIp: request.headers[CF_CONNECTING_IP_HEADER],
      },
      isCloudflarePeer,
    );
    if (ip !== undefined) {
      attachClientIp(request, ip);
    }
    next();
  };
