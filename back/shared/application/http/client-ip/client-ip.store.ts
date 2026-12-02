const clientIps = new WeakMap<object, string>();

const UNKNOWN_CLIENT = 'unknown';

export const attachClientIp = (request: object, ip: string): void => {
  clientIps.set(request, ip);
};

/** The address resolved by the client IP middleware, else `req.ip`, else `undefined`. */
export const findClientIp = (request: object): string | undefined => {
  const attached = clientIps.get(request);
  if (attached !== undefined) {
    return attached;
  }
  const ip = 'ip' in request ? request.ip : undefined;
  return typeof ip === 'string' ? ip : undefined;
};

/** The client IP as a throttling key: requests of unknown origin share one bucket. */
export const readClientIp = (request: object): string => findClientIp(request) ?? UNKNOWN_CLIENT;
