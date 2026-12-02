import type { Request } from 'express';

/** What the JWT guard leaves on the request; only the subject matters outside the auth slice. */
export type RequestWithSubject = Request & { user?: { id: string } };
