const clientIps = new WeakMap<object, string>();

const UNKNOWN_CLIENT = 'unknown';

export const attachClientIp = (request: object, ip: string): void => {
  clientIps.set(request, ip);
};

/** The address resolved by the client IP middleware, or `req.ip` on a request it did not see. */
export const readClientIp = (request: object): string => {
  const attached = clientIps.get(request);
  if (attached !== undefined) {
    return attached;
  }
  const ip = 'ip' in request ? request.ip : undefined;
  return typeof ip === 'string' ? ip : UNKNOWN_CLIENT;
};
