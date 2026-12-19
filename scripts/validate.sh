#!/bin/sh
set -eu
npm ci --ignore-scripts
npm audit --audit-level=low
npm run lint
npm run typecheck
npm run build
npm test
npm run setup
docker compose config --quiet
if ! docker compose up -d --build api; then docker compose logs --tail=80 init; exit 1; fi
docker compose run --rm --no-deps api node --test tests/mysql.integration.js
node --env-file=.env scripts/smoke.js
npx playwright install --with-deps chromium
node --env-file=.env scripts/browser.js
