import { getLivenessStatus, getReadinessStatus } from './health.service.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

/**
 * health.controller.js
 *
 * /health (kept for full backward compatibility with anything already
 * polling it — any existing monitoring pointed at this exact path
 * keeps working unchanged) and /health/live report the SAME liveness
 * check. /health/ready reports readiness and responds 503 (not 200)
 * when not ready — an orchestrator's readiness probe needs a real
 * non-2xx status to act on, not just a JSON flag inside a 200.
 */

export function getHealth(req, res) {
  const status = getLivenessStatus();
  res.status(HTTP_STATUS.OK).json({
    success: true,
    message: 'Server running',
    ...status,
  });
}

export function getLiveness(req, res) {
  const status = getLivenessStatus();
  res.status(HTTP_STATUS.OK).json({ success: true, ...status });
}

export function getReadiness(req, res) {
  const status = getReadinessStatus();
  const statusCode = status.ready ? HTTP_STATUS.OK : HTTP_STATUS.SERVICE_UNAVAILABLE;
  res.status(statusCode).json({ success: status.ready, ...status });
}

export default { getHealth, getLiveness, getReadiness };
