/** What Express knows about where a request comes from, read once per request. */
export type ClientAddress = {
  /** `req.ip`: the socket address, or the X-Forwarded-For hop chosen by `trust proxy`. */
  readonly ip: string | undefined;
  /** The TCP peer (`req.socket.remoteAddress`): the one address a client cannot forge. */
  readonly peer: string | undefined;
  readonly cfConnectingIp: string | string[] | undefined;
};
