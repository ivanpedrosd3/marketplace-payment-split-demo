# Marketplace Payment Split Demo
**Validated v0.1.0 · MOCK only · no real transactions.**

A fictional digital marketplace handles multi-seller checkout, fixed commission snapshots, simulated payment events, partial/full refunds, ledger movements and reconciliation. The admin can create sellers/products, approve/fail/cancel mock orders and inspect their split. The two seeded seller accounts show independent seller-scoped reports. No card, bank, CPF or real payment data.

```mermaid
flowchart LR
 UI[React dashboard] --> API[Node API]
 API --> M[Mock provider]
 M --> H[Signed webhook handler]
 API --> DB[(MySQL)]
 H --> DB
 DB --> L[Ledger and seller reports]
```

## Run local
Node 26.5.0, npm, Docker Compose v2.
```sh
npm ci --ignore-scripts
npm run setup
docker compose up -d --build api
```
Open http://127.0.0.1:3006 and choose administrator or seller. Read the generated local `.env` privately: ADMIN_TOKEN, SELLER_A_TOKEN, SELLER_B_TOKEN. Never share them. Seeded sellers: Studio North and Paper & Pixel. Create an order containing both sellers, simulate approval, then refund an amount in cents. Reconciliation checks captured minus refunded against immutable ledger movements per order. Seller report identifies the seller from its private demo token, not a query parameter.

## Implementation decisions
Cent-based integer arithmetic with BigInt for multiplication, floor basis-point commissions per line, snapshot prices and fees; proportional largest-remainder partial refunds over remaining line gross; cumulative fee reversal ensures exact total reversal. Checkout and refund idempotency key conflicts, signed mock provider events, transaction locks and immutable ledger. No actual payment processor; simulation endpoint invokes the same verified event handler. Provider interface is injectable, real sandbox not implemented or validated. Seller login tokens exist only for seeded sellers; newly registered sellers are available for catalog/orders but not provisioned accounts. Local demo auth is not production IAM.

## Validate
`npm run lint && npm run typecheck && npm run build && npm test`. On isolated disposable stack run `./scripts/validate.sh` (clean install, audit, Docker MySQL, concurrency and state tests, smoke, restart and browser). Stop with `docker compose down`; deleting demo data via `docker compose down -v` is irreversible and only for its own disposable stack.

[Specification](docs/SPEC.md) · [API](docs/API.md) · [Security](docs/THREAT_MODEL.md) · [Verification](docs/VERIFICATION.md) · [Português](README.pt-BR.md). Original MIT source. See the verified dashboard below.

![Verified marketplace dashboard](docs/screenshots/dashboard.png)
