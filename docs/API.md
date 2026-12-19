# API (MOCK local)
Authorization: Bearer token from generated .env. Admin required for catalog, checkout, order and ledger. Seller token grants only GET /api/seller/report (seller derived from credential, ignores query parameter). Read or write requests without proper role return 401/403. POST /api/webhooks/mock instead requires x-signature (HMAC-SHA256 of exact JSON raw bytes, secret generated).
- GET /health (liveness), GET /api/dashboard (catalog/orders/ledger/audit/reports/reconciliation).
- GET/POST /api/sellers: {id,name,bps}. GET/POST /api/products: {id,name,seller_id,price} (cents).
- POST /api/orders with Idempotency-Key: {items:[{id:"p1",qty:1},{id:"p2",qty:2}]} → id, replay. GET /api/orders and GET /api/orders/:id include state and line allocation.
- POST /api/orders/:id/simulate {kind:"approved"|"failed"|"pending"} mock only; POST /api/orders/:id/cancel pending only.
- POST /api/orders/:id/refunds with Idempotency-Key {amountCents:123}. GET /api/ledger, GET /api/reconciliation.
- POST /api/webhooks/mock {id,reference,kind} signed. Event ID conflict returns 409, same event returns replay, stale events ignored. No real provider callback.
- 400 invalid, 404 missing, 409 state/duplicate/conflict, 503 transient.
