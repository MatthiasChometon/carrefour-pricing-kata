# syntax=docker/dockerfile:1
# OnePrice API. Build from the repository root: docker build -f back/Dockerfile .
# The same image runs the API, the one-shot migration and the optional demo seed (see the
# root docker-compose.yml). No secret is baked in: everything comes from the environment.

ARG NODE_IMAGE=node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43

FROM ${NODE_IMAGE} AS build
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /repo
# Manifests first: the dependency layer is reused until the lockfile changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY back/package.json back/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter @oneprice/back
COPY back/ back/
# --legacy: the API depends on no workspace package, so there is nothing to inject.
# db:reset drops the schema: a development tool, removed from the runtime image.
RUN pnpm --filter @oneprice/back build \
 && pnpm --filter @oneprice/back deploy --legacy --prod /out \
 && rm -rf /out/dist && cp -r back/dist /out/dist \
 && cp -r back/db/migrations back/db/seed /out/dist/db/ \
 && rm -f /out/dist/db/reset.js /out/dist/db/reset.js.map

FROM ${NODE_IMAGE} AS runtime
# npm, npx and corepack are not needed to run the app: fewer binaries, fewer CVEs.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
      /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn* \
      /usr/local/bin/yarn /usr/local/bin/yarnpkg
ENV NODE_ENV=production \
    PORT=4010
WORKDIR /app
# Owned by root, run as `node`: the process cannot rewrite its own code.
COPY --from=build /out/package.json ./package.json
COPY --from=build /out/node_modules ./node_modules
COPY --from=build /out/dist ./dist
USER node
EXPOSE 4010
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/health/ready').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
# Sentry is preloaded like `pnpm start` does; without SENTRY_DSN it does nothing.
CMD ["node", "--enable-source-maps", "--import", "./dist/instrument.js", "dist/main.js"]
