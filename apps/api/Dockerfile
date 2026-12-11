FROM node:22-bookworm-slim AS build
WORKDIR /opt/crest
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/package.json
RUN npm ci --workspace @himalayan-crest/api --include-workspace-root=false
COPY apps/api ./apps/api
RUN npm exec -w @himalayan-crest/api -- prisma generate --config prisma7.config.ts && npm run build -w @himalayan-crest/api

FROM node:22-bookworm-slim AS runtime
WORKDIR /opt/crest
COPY package.json package-lock.json ./
COPY apps/api/package.json ./apps/api/package.json
RUN npm ci --workspace @himalayan-crest/api --include-workspace-root=false --omit=dev \
    && install -d -o node -g node -m 0700 /var/lib/himalayan-crest/media
COPY --from=build /opt/crest/apps/api/dist ./apps/api/dist
WORKDIR /opt/crest/apps/api
ENV NODE_ENV=production PORT=4000 MEDIA_DIRECTORY=/var/lib/himalayan-crest/media
USER node
EXPOSE 4000
VOLUME ["/var/lib/himalayan-crest/media"]
CMD ["node", "dist/src/main.js"]
