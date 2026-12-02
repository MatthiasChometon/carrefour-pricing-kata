# syntax=docker/dockerfile:1
# OnePrice back-office (Next.js standalone output). Build from the repository root:
#   docker build -f front/Dockerfile --build-arg NEXT_PUBLIC_TURNSTILE_SITE_KEY=... .
# Only public values (NEXT_PUBLIC_*) are build arguments: Next.js inlines them into the bundles at
# build time. The runtime stage sets the same values in its environment, for the server's start-up
# check (shared/env/startup-check.ts), so the check always sees what was built.
# Server secrets (JWT_SECRET...) are read from the environment when the container starts.

ARG NODE_IMAGE=node:24.11.1-alpine3.22@sha256:2867d550cf9d8bb50059a0fff528741f11a84d985c732e60e19e8e75c7239c43

FROM ${NODE_IMAGE} AS build
ENV PNPM_HOME=/pnpm \
    PATH=/pnpm:$PATH \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    NEXT_TELEMETRY_DISABLED=1
RUN corepack enable
WORKDIR /repo
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY front/package.json front/
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
    pnpm install --frozen-lockfile --filter @oneprice/front
COPY front/ front/
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY=""
ARG NEXT_PUBLIC_SENTRY_DSN=""
# `true` only for the local demo image (docker-compose.demo.yml): accepts Cloudflare's test keys.
ARG NEXT_PUBLIC_ALLOW_TURNSTILE_TEST_KEYS=""
ENV NEXT_PUBLIC_TURNSTILE_SITE_KEY=${NEXT_PUBLIC_TURNSTILE_SITE_KEY} \
    NEXT_PUBLIC_ALLOW_TURNSTILE_TEST_KEYS=${NEXT_PUBLIC_ALLOW_TURNSTILE_TEST_KEYS} \
    NEXT_PUBLIC_SENTRY_DSN=${NEXT_PUBLIC_SENTRY_DSN} \
    NEXT_STANDALONE=true
RUN pnpm --filter @oneprice/front build

FROM ${NODE_IMAGE} AS runtime
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY=""
ARG NEXT_PUBLIC_SENTRY_DSN=""
ARG NEXT_PUBLIC_ALLOW_TURNSTILE_TEST_KEYS=""
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
      /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /opt/yarn* \
      /usr/local/bin/yarn /usr/local/bin/yarnpkg
ENV NODE_ENV=production \
    NEXT_PUBLIC_TURNSTILE_SITE_KEY=${NEXT_PUBLIC_TURNSTILE_SITE_KEY} \
    NEXT_PUBLIC_ALLOW_TURNSTILE_TEST_KEYS=${NEXT_PUBLIC_ALLOW_TURNSTILE_TEST_KEYS} \
    NEXT_PUBLIC_SENTRY_DSN=${NEXT_PUBLIC_SENTRY_DSN} \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
WORKDIR /app
# The standalone server traces only the files it needs; static assets are copied next to it.
COPY --from=build /repo/front/.next/standalone ./
COPY --from=build /repo/front/.next/static ./front/.next/static
USER node
EXPOSE 3000
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/en/sign-in').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "front/server.js"]
