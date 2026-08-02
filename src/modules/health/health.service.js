import mongoose from 'mongoose';
import { isShuttingDown } from '../../utils/appState.js';

/**
 * health.service.js
 *
 * Liveness and readiness are deliberately different checks with
 * different consequences for an orchestrator (Kubernetes or similar):
 *
 * - Liveness answers "is this process alive and responsive at all?"
 *   It does NOT check external dependencies. If it fails, the correct
 *   response is to RESTART the process — appropriate only when the
 *   process itself is broken, not when a downstream dependency (the
 *   database) is temporarily unavailable, which restarting would do
 *   nothing to fix.
 * - Readiness answers "should traffic be routed to this instance right
 *   now?" It DOES check dependencies (the database connection) and
 *   whether a graceful shutdown is already in progress. If it fails,
 *   the correct response is to STOP ROUTING traffic here without
 *   restarting — the process may recover its dependency shortly, or
 *   may simply be finishing an in-flight shutdown.
 */

const MONGOOSE_READY_STATE = 1; // mongoose's own numeric code for "connected"

export function getLivenessStatus() {
  return {
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  };
}

export function getReadinessStatus() {
  const databaseConnected = mongoose.connection.readyState === MONGOOSE_READY_STATE;
  const shuttingDown = isShuttingDown();
  const ready = databaseConnected && !shuttingDown;

  return {
    ready,
    checks: {
      database: databaseConnected ? 'connected' : 'disconnected',
      shutdown: shuttingDown ? 'in_progress' : 'not_started',
    },
    timestamp: new Date().toISOString(),
  };
}

export default {
  getLivenessStatus,
  getReadinessStatus,
};
