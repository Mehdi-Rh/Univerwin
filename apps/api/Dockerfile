# Build context: repo root. One image, two commands: dist/main.js (API) and dist/worker.js (worker).
FROM node:24-bookworm-slim AS build
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile \
  && pnpm --filter @univerwin/api build \
  && pnpm --filter @univerwin/api deploy --prod --legacy /app

FROM node:24-bookworm-slim
# ffprobe reads the duration of uploaded videos (worker).
RUN apt-get update \
  && apt-get install -y --no-install-recommends ffmpeg \
  && rm -rf /var/lib/apt/lists/*
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app ./
COPY --from=build /repo/apps/api/dist ./dist
# Demo videos the seed uploads to MinIO.
COPY seed/media ./seed/media
USER node
CMD ["node", "dist/main.js"]
