# syntax=docker/dockerfile:1.7

FROM node:22-bookworm-slim AS base
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@10.34.5 --activate

# Stage 1: Build Vue frontend with image source baked in (local | github | avicommons)
FROM base AS web-build
ARG VITE_IMAGE_SOURCE=local
ENV VITE_IMAGE_SOURCE=${VITE_IMAGE_SOURCE}
COPY web/package.json web/pnpm-lock.yaml ./web/
RUN pnpm --dir web install --frozen-lockfile
COPY package.json ./
COPY src ./src
COPY data/taxonomy_glossary.json ./data/taxonomy_glossary.json
COPY web ./web
RUN pnpm --dir web build

# Stage 2: Install root backend production dependencies
FROM base AS prod-deps
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --prod --frozen-lockfile --ignore-scripts

# Stage 3 (default / Option A): Runtime image expecting bind-mounted birdImages
FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production \
    MODE=server \
    PORT=8888 \
    DISABLE_HTTPS_UPGRADE=true

COPY --from=prod-deps /app/node_modules ./node_modules
COPY package.json index.js ./
COPY src ./src
COPY data/taxonomy_glossary.json ./data/taxonomy_glossary.json
COPY --from=web-build /app/web/dist ./web/dist
RUN mkdir -p /app/public/images/birds /app/public/images/thumbs

EXPOSE 8888
HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8888) + '/_health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "index.js"]

# Stage 4 (optional / Option B): Self-contained portable image with JPEGs baked in
# Build with:
#   docker build --target portable --build-context birdimages=../birdImages -t featherbase:offline .
FROM runtime AS portable
COPY --from=birdimages assets/images/optimised_birds ./public/images/birds
COPY --from=birdimages assets/images/thumbs ./public/images/thumbs
COPY --from=birdimages data ./public/data
