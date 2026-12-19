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
docker compose up -d --build api
docker compose run --rm --no-deps api node --test tests/mysql.integration.js
node --env-file=.env scripts/smoke.js
npx playwright install --with-deps chromium
node --env-file=.env scripts/browser.js
