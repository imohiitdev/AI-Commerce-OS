# ---- Base image ----
FROM node:18-alpine AS base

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

CMD ["node", "server.js"]
