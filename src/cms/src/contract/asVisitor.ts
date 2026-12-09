import type { PayloadRequest } from 'payload'

/** Local API options that read as the request's user, never with overrideAccess. */
export const asVisitor = (req: PayloadRequest) => ({ req, user: req.user, overrideAccess: false }) as const
