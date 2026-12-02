#!/usr/bin/env bash
# Runs the end-to-end suite inside the pinned Playwright Linux image, the only place visual
# baselines are rendered (fonts and anti-aliasing differ between systems). See docs/testing.md.
#
#   pnpm --filter @oneprice/e2e e2e:docker                       # behaviour + visual specs
#   pnpm --filter @oneprice/e2e e2e:docker --update-snapshots    # rewrite the visual baselines
#
# The repository is mounted at /src and copied into the container (/work) without node_modules,
# builds or Git data: dependencies and Linux builds never touch the host's checkout, so a local
# run keeps working afterwards. node_modules live in Docker volumes (fast reinstalls). Only the
# baselines, the reports and the test results (traces, diffs) are copied back.
# Postgres is the host's dev container (127.0.0.1:5440), reached through host.docker.internal.
set -euo pipefail

# Keep in step with @playwright/test in e2e/package.json.
IMAGE="mcr.microsoft.com/playwright:v1.65.1-noble"
REPOSITORY_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && (pwd -W 2>/dev/null || pwd))"
DATABASE_URL="${E2E_DATABASE_URL:-postgres://oneprice:oneprice@host.docker.internal:5440/oneprice_e2e}"
# Prefix of the node_modules volumes: give each checkout its own to run two suites side by side.
VOLUMES="${E2E_DOCKER_VOLUME_PREFIX:-oneprice-e2e}"

# Runs inside the container; "$@" are the Playwright arguments.
CONTAINER_SCRIPT='
set -uo pipefail
tar -C /src --exclude=node_modules --exclude=.git --exclude=.next --exclude=./back/dist \
  --exclude=./e2e/.auth --exclude=./e2e/test-results --exclude=./e2e/playwright-report -cf - . \
  | tar -C /work -xf -
cd /work
npm install --global --silent pnpm@11.9.0 \
  && pnpm install --frozen-lockfile --store-dir /tmp/pnpm-store \
  && pnpm e2e:build \
  && pnpm --filter @oneprice/e2e exec playwright test --project=chromium --project=visual "$@"
status=$?
mkdir -p /src/e2e/specs/__screenshots__
cp -r e2e/specs/__screenshots__/. /src/e2e/specs/__screenshots__/ 2>/dev/null
rm -rf /src/e2e/playwright-report && cp -r e2e/playwright-report /src/e2e/ 2>/dev/null
rm -rf /src/e2e/test-results && cp -r e2e/test-results /src/e2e/ 2>/dev/null
exit "$status"
'

# Git Bash on Windows rewrites /paths given to docker.exe: disable it for this call.
MSYS_NO_PATHCONV=1 docker run --rm --init --ipc=host \
  --add-host=host.docker.internal:host-gateway \
  --volume "${REPOSITORY_ROOT}:/src" \
  --volume "${VOLUMES}"-node-modules:/work/node_modules \
  --volume "${VOLUMES}"-back-node-modules:/work/back/node_modules \
  --volume "${VOLUMES}"-front-node-modules:/work/front/node_modules \
  --volume "${VOLUMES}"-e2e-node-modules:/work/e2e/node_modules \
  --workdir /work \
  --env CI=1 \
  --env E2E_DATABASE_URL="${DATABASE_URL}" \
  "${IMAGE}" \
  bash -c "${CONTAINER_SCRIPT}" bash "$@"
