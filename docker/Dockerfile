# ==========================================
# IronGrindr PWA - static files + Nginx
# Build from the project root:
#   docker build -f docker/Dockerfile .
# ==========================================
FROM node:20-alpine AS build

WORKDIR /app

ARG VITE_APP_ENV=production
ARG VITE_API_BASE_URL=
ARG VITE_ENABLE_COMPANION_SYNC=false
ARG VITE_DEFAULT_UNIT=lbs

ENV VITE_APP_ENV=$VITE_APP_ENV \
    VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_ENABLE_COMPANION_SYNC=$VITE_ENABLE_COMPANION_SYNC \
    VITE_DEFAULT_UNIT=$VITE_DEFAULT_UNIT

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html tsconfig.json vite.config.ts ./
COPY public ./public
COPY src ./src
COPY conf ./conf
COPY scripts ./scripts

RUN apk add --no-cache python3 \
    && npm run lint && npm run build \
    && test -f dist/sql-wasm.wasm \
    && test -f dist/sql-wasm-browser.wasm \
    && test -f dist/sw.js \
    && test -f dist/manifest.json

FROM nginx:1.27-alpine

COPY conf/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
    CMD wget --quiet --tries=1 --spider http://localhost/ || exit 1
