export function sendSuccess(res, statusCode, data, extraMeta = {}) {
  return res.status(statusCode).json({
    success: true,
    data,
    meta: {
      requestId: res.locals.requestId,
      timestamp: new Date().toISOString(),
      ...extraMeta,
    },
  });
}

export default sendSuccess;
