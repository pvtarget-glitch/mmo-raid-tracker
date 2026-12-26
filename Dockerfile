# ── Stage 1: build frontend ──────────────────────────────
FROM node:22-alpine AS frontend-builder

WORKDIR /app/frontend

COPY frontend/package.json frontend/package-lock.json* ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# ── Stage 2: build backend ───────────────────────────────
FROM node:22-alpine AS backend-builder

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

COPY tsconfig.json nest-cli.json ./
COPY src ./src

RUN npm run build

# ── Stage 3: production ──────────────────────────────────
FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --chown=node:node --from=backend-builder /app/dist ./dist
COPY --chown=node:node --from=frontend-builder /app/web-dist ./web-dist

COPY scripts/ready.cjs scripts/prepare-volumes.cjs ./scripts/
RUN mkdir -p logs uploads state && chown node:node logs uploads state && chmod 700 state
USER node
ENV NODE_ENV=production

CMD ["node", "dist/main.js"]
