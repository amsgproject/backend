# syntax=docker/dockerfile:1

FROM node:24-alpine AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci --legacy-peer-deps

COPY tsconfig*.json nest-cli.json ./
COPY src ./src
RUN npm run build

FROM node:24-alpine AS deps
WORKDIR /app

COPY package*.json ./
RUN npm ci --omit=dev --legacy-peer-deps

FROM node:24-alpine AS runner
WORKDIR /app

LABEL org.opencontainers.image.title="time-tracker-api" \
      org.opencontainers.image.source="https://github.com/ossamve/time-tracker-api"

ENV NODE_ENV=production
ENV PORT=3000

# Coolify teste la santé avec curl : l'image alpine n'en a pas par défaut.
RUN apk add --no-cache curl

COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --chown=node:node package.json ./

USER node
EXPOSE 3000

# Les migrations tournent au démarrage : laisser le temps de créer le schéma.
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/health" >/dev/null || exit 1

CMD ["node", "dist/main"]
