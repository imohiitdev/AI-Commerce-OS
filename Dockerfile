# ---- Base image ----
# Sprint 10 finding: previously pinned to node:18-alpine. Node 18
# reached end-of-life in April 2025 — no further security patches are
# released for that runtime line at all. Bumped to Node 22 (LTS,
# supported into 2027), consistent with package.json's engines field
# (">=18.0.0", a floor, not a pin, so this does not violate it).
FROM node:22-alpine AS base

WORKDIR /app

COPY package*.json ./


# ---- Dev stage ----
FROM base AS dev
RUN npm ci
COPY . .
EXPOSE 5000
USER node
CMD ["npm", "run", "dev"]


# ---- Production stage ----
FROM base AS production
RUN npm ci --omit=dev
COPY . .

EXPOSE 5000

USER node

# Sprint 10 addition: uses the real /health/live endpoint built in this
# same sprint. wget is used (not curl) since it ships with Alpine's
# BusyBox by default — adding curl would mean an extra apk install for
# no real benefit here.
#
# No tini/dumb-init wrapper: this app spawns no child processes (no
# zombie-reaping concern, the problem those tools solve), and
# server.js already explicitly registers SIGTERM/SIGINT handlers
# (Sprint 10's graceful shutdown hardening), so Node correctly receives
# and handles them even running as PID 1 in the container.
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:5000/health/live || exit 1

CMD ["node", "server.js"]
