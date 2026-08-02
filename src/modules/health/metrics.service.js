import client from 'prom-client';

/**
 * metrics.service.js
 *
 * A single, dedicated Prometheus Registry for this application,
 * combining two things this sprint groups together under
 * Observability: the metrics endpoint itself, and request timing
 * metrics (the httpRequestDuration histogram below serves both).
 *
 * CARDINALITY, deliberately bounded: the `route` label uses
 * `req.baseUrl + req.route.path` (Express's MATCHED ROUTE PATTERN,
 * e.g. "/api/v1/orders/:id"), never the raw resolved URL. Using the
 * raw URL would create a new, permanent metric time series for every
 * unique ID ever requested — an unbounded, ever-growing cardinality
 * explosion in any real production system, which is one of the most
 * common real mistakes in hand-rolled HTTP metrics. Requests that
 * never match a route (404s, scanning/probing traffic) are labeled
 * "unmatched" as a single bounded bucket, not by their raw path.
 */

export const registry = new client.Registry();
client.collectDefaultMetrics({ register: registry });

export const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5],
  registers: [registry],
});

export const httpRequestTotal = new client.Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [registry],
});

/**
 * Records timing for every request. Reads req.route AFTER the
 * response finishes (in the 'finish' event), by which point Express
 * has already matched the route (if any) — reading it any earlier,
 * in this same middleware's own synchronous body, would always be
 * undefined, since routing happens later in the middleware chain.
 */
export function metricsMiddleware(req, res, next) {
  const startTime = process.hrtime.bigint();

  res.on('finish', () => {
    const durationSeconds = Number(process.hrtime.bigint() - startTime) / 1e9;
    const route = req.route ? `${req.baseUrl}${req.route.path}` : 'unmatched';
    const labels = { method: req.method, route, status_code: res.statusCode };

    httpRequestDuration.observe(labels, durationSeconds);
    httpRequestTotal.inc(labels);
  });

  next();
}

export default {
  registry,
  httpRequestDuration,
  httpRequestTotal,
  metricsMiddleware,
};
