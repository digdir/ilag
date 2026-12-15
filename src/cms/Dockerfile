# Build from the repo root: docker build -f src/cms/Dockerfile .
FROM node:24.23.0-alpine@sha256:da569d43a16b0fb87cfd57abdbf55e8bf7175a19683ebca4328bbddb68061a4c AS build
RUN npm install --global pnpm@12.25.1
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY src/cms/package.json src/cms/
COPY src/shared/package.json src/shared/
COPY src/web/package.json src/web/
RUN pnpm install --frozen-lockfile --filter cms
COPY src/cms src/cms
# NEXT_PUBLIC_SERVER_URL must not be set here: Next would bake it into the
# build, and the URL differs per environment.
ENV NEXT_TELEMETRY_DISABLED=1 \
    NEXT_PRIVATE_STANDALONE=true
RUN pnpm --filter cms build

FROM node:24.23.0-alpine@sha256:da569d43a16b0fb87cfd57abdbf55e8bf7175a19683ebca4328bbddb68061a4c
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
WORKDIR /app
COPY --from=build /app/src/cms/.next/standalone ./
COPY --from=build /app/src/cms/.next/static ./src/cms/.next/static
# The test data's units and people, read when an administrator adds the test
# data in a test environment (src/seed/).
COPY --from=build /app/src/cms/scripts/seed-files ./src/cms/scripts/seed-files
RUN mkdir -p src/cms/.next/cache src/cms/media && chown 10001:10001 src/cms/.next/cache src/cms/media
USER 10001:10001
WORKDIR /app/src/cms
EXPOSE 3000
CMD ["node", "server.js"]
