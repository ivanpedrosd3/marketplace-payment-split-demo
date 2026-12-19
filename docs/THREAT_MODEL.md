# Security and risk boundaries

| Threat | Control |
|---|---|
| Amount tampering | server price snapshots; quantity/amount bounds; exact integer cents |
| Duplicate purchase/refund/webhook | unique keys + canonical request hash, transaction/row lock |
| Forged provider input | raw-body HMAC, constant time, bounded JSON, mock only |
| Vendor data leakage | server finds seller via fixed token; administrator-only global reports |
| Double reversal | order row lock, refund remaining bound, cumulative commission reversal |
| SQL injection | strict schemas, parameterized SQL |
| Credential disclosure | generated local .env ignored, login token held in React memory, no secrets in logs/screenshots |
| XSS | React escapes rendered data; no dynamic HTML insertion |
| Deployment | only loopback port; not externally exposed or production IAM |

No real money, real payment gateway, bank details, client data, external services or paid account. Production requires independent security review, proper identity/auth and provisioning, webhook secret rotation and genuine sandbox validation. npm audit covers project dependencies only, not container OS.
