# ==========================================
# Stage 1: Build React frontend
# ==========================================
FROM node:24-bookworm-slim AS build

WORKDIR /app

COPY client/package.json client/package-lock.json ./
RUN npm ci

COPY client/ ./
RUN npm run build


# ==========================================
# Stage 2: Nginx production server
# ==========================================
FROM nginx:1.28-alpine AS production

# Replace default Nginx configuration
COPY docker/nginx/default.conf /etc/nginx/conf.d/default.conf

# Copy frontend production files
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
