# Security

- No bank passwords, UPI PINs, OTPs, or CVVs are collected.
- User ownership is applied on every query via `user_id`.
- Household members do not see another member's private ledger unless `share_private_data` is true.
- Demo auth is local-only. Clerk JWT verification is the production path once keys exist.
- SQL used by intelligence tools is parameterized SQLAlchemy, never model-generated SQL.
