import crypto from 'crypto';
import { runWithRequestContext } from '../utils/requestContext.js';

export function requestIdMiddleware(req, res, next) {
  const incomingId = req.headers['x-request-id'];
  const requestId = incomingId && typeof incomingId === 'string' ? incomingId : crypto.randomUUID();

  req.requestId = requestId;
  res.locals.requestId = requestId;
  res.setHeader('X-Request-Id', requestId);

  // Sprint 10: establishes the async context every downstream logger.*
  // call automatically reads from — see utils/requestContext.js.
  // req.requestId/res.locals.requestId above are preserved unchanged
  // for every existing consumer of those.
  runWithRequestContext({ requestId }, next);
}

export default requestIdMiddleware;
