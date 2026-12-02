import type { NextFunction, Request, Response } from 'express';

/**
 * Default `Cache-Control: no-store` on every API response: they carry pricing data for an
 * authenticated user and must not stay in a browser or proxy cache (OWASP API8, security
 * misconfiguration). Routes that cache on purpose (the reports, with ETags) override it with
 * their own @Header, which Nest applies after this middleware.
 */
export const noStore = (_request: Request, response: Response, next: NextFunction): void => {
  response.setHeader('Cache-Control', 'no-store');
  next();
};
