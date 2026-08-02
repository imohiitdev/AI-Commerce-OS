/**
 * appState.js
 *
 * A single, minimal piece of shared process state: whether the app is
 * currently shutting down. Deliberately built now, as part of the
 * readiness endpoint (Feature 3), even though nothing calls
 * markShuttingDown() yet — that wiring belongs to graceful shutdown
 * hardening (Reliability, a later feature this same sprint). This is
 * intentional dependency-first sequencing: the READER of this flag
 * (readiness) is built first; the WRITER (the real shutdown sequence)
 * follows once reliability work begins. Readiness already correctly
 * reports not-ready once shutdown starts, the moment that flag exists.
 */

let shuttingDown = false;

export function markShuttingDown() {
  shuttingDown = true;
}

export function isShuttingDown() {
  return shuttingDown;
}

export default {
  markShuttingDown,
  isShuttingDown,
};
