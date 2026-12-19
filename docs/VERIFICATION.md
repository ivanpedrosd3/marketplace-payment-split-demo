# Acceptance status — 19 Dec 2026
Candidate. Local npm installation/audit zero vulnerabilities; ESLint, TS typecheck, Vite build and 5 Node unit/HTTP tests passed. Docker socket inaccessible on Codex Mac (prior audit). Actual MySQL concurrency, payment/ledger/partial refund, persistent restart and Playwright admin/seller flows prepared for CI; results pending. No real payment.
- B1 checkout and cents: local domain pass; real SQL pending.
- B2–B5 HTTP role and signed webhook tests pass, SQL transaction/reconciliation pending.
- B6 dashboard actual browser and screenshot pending.
- B7 clean npm ci, CI runtime pending.
- B8 docs EN/PT, MIT, final screenshot/security release gate pending.
