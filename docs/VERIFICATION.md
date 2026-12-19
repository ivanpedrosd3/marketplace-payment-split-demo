# Acceptance status — 19 Dec 2026

All B1–B8 accepted on source commit b374f61, [CI run 50488663033](https://github.com/ivanpedrosd3/marketplace-payment-split-demo/actions/runs/50488663033).
- B1 checkout, integer cents and commission snapshots: unit and MySQL integration passed.
- B2–B5 signed events, replay, concurrent idempotency, cancellation, partial/full refund, seller isolation and ledger reconciliation: actual MySQL integration passed.
- B6 Playwright admin checkout/refund, seller isolation and mobile reflow passed; real screenshot visually reviewed.
- B7 clean npm ci, zero npm audit vulnerabilities, lint, typecheck, build, 5 Node tests, Docker smoke and database restart passed.
- B8 bilingual docs, original MIT code, screenshot and release. No real gateway, no real money; local Docker socket was unavailable, integration executed in GitHub Actions.
