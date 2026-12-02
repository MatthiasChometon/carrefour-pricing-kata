#!/usr/bin/env bash
# Runs the end-to-end suite inside the pinned Playwright Linux image, the only place visual
# baselines are rendered (fonts and anti-aliasing differ between systems). See docs/testing.md.
#
#   pnpm --filter @oneprice/e2e e2e:docker                       # behaviour + visual specs
#   pnpm --filter @oneprice/e2e e2e:docker --update-snapshots    # rewrite the visual baselines
#
# The repository is mounted read-write (baselines land in e2e/specs/__screenshots__); node_modules
# and build outputs stay in container volumes so the host's Windows/macOS binaries are untouched.
# Postgres is the host's dev container (127.0.0.1:5440), reached through host.docker.internal.
set -euo pipefail

# Keep in step with @playwright/test in e2e/package.json.
IMAGE="mcr.microsoft.com/playwright:v1.65.1-noble"
REPOSITORY_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && (pwd -W 2>/dev/null || pwd))"
DATABASE_URL="${E2E_DATABASE_URL:-postgres://oneprice:oneprice@host.docker.internal:5440/oneprice_e2e}"

# Git Bash on Windows rewrites /paths given to docker.exe: disable it for this call.
MSYS_NO_PATHCONV=1 docker run --rm --init --ipc=host \
  --add-host=host.docker.internal:host-gateway \
  --volume "${REPOSITORY_ROOT}:/work" \
  --volume oneprice-e2e-node-modules:/work/node_modules \
  --volume oneprice-e2e-back-node-modules:/work/back/node_modules \
  --volume oneprice-e2e-front-node-modules:/work/front/node_modules \
  --volume oneprice-e2e-e2e-node-modules:/work/e2e/node_modules \
  --volume oneprice-e2e-back-dist:/work/back/dist \
  --volume oneprice-e2e-front-next:/work/front/.next \
  --workdir /work \
  --env CI=1 \
  --env E2E_DATABASE_URL="${DATABASE_URL}" \
  "${IMAGE}" \
  bash -c 'npm install --global --silent pnpm@11.9.0 && pnpm install --frozen-lockfile && pnpm e2e:build \
    && pnpm --filter @oneprice/e2e exec playwright test --project=chromium --project=visual "$@"' \
  bash "$@"
