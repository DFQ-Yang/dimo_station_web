# ==========================================
# Stage 1: Build
# ==========================================
FROM node:24-bookworm-slim AS build

WORKDIR /app

# Install dependencies
COPY server/package.json server/package-lock.json ./
RUN npm ci

# Copy source code and compile TypeScript
COPY server/ ./
RUN npm run build


# ==========================================
# Stage 2: Production
# ==========================================
FROM node:24-bookworm-slim AS production

ENV NODE_ENV=production

WORKDIR /app

# Install production dependencies only
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev \
    && npm cache clean --force

# Copy compiled application
COPY --from=build --chown=node:node /app/dist ./dist

# Run as non-root user
USER node

EXPOSE 3301

CMD ["node", "dist/index.js"]
