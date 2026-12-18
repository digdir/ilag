# Build from the repo root: docker build -f src/web/Dockerfile .
FROM node:24.23.0-alpine@sha256:c20202e30389495313c0525dea9595a486ff2b09dda6bdf40bf95706e2498a54 AS build
RUN npm install --global pnpm@12.25.1
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY src/cms/package.json src/cms/
COPY src/shared/package.json src/shared/
COPY src/web/package.json src/web/
RUN pnpm install --frozen-lockfile --filter web...
COPY src/shared src/shared
COPY src/web src/web
RUN pnpm --filter web build \
 && pnpm install --frozen-lockfile --prod --filter web... --config.confirmModulesPurge=false

FROM node:24.23.0-alpine@sha256:c20202e30389495313c0525dea9595a486ff2b09dda6bdf40bf95706e2498a54
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=4321
WORKDIR /app
COPY --from=build /repo/node_modules ./node_modules
COPY --from=build /repo/src/shared ./src/shared
COPY --from=build /repo/src/web/node_modules ./src/web/node_modules
COPY --from=build /repo/src/web/dist ./src/web/dist
COPY --from=build /repo/src/web/telemetry.ts ./src/web/telemetry.ts
USER 10001:10001
WORKDIR /app/src/web
EXPOSE 4321
CMD ["node", "--import", "./telemetry.ts", "dist/server/entry.mjs"]
