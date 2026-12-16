# Backend status (verified by build + run against MySQL 8.0)

- Builds with warnings-as-errors; 5 EF migrations apply cleanly; 24 tables + __EFMigrationsHistory.
- ~190 operations / 126 routes. smoke-tests/: 33 auth/security, 72 CRUD/validation/relationship, 11 enforcement checks pass.
- Auth: strict login, signed e-mail verification tokens for sign-up/reset, random OTPs (SMTP via `Email:*`; logged when no host),
  bearer-token middleware (`Auth:RequireAuthentication`, on by default outside Development; /api/admin/* needs superadmin),
  rate limit on auth endpoints, `Jwt__Key` required outside Development.
- Subscriptions: GET /me and /plan are real; purchase/voucher endpoints return 501 (no payment provider).

## Known gaps
- No multi-tenancy: business tables have no company id; any authenticated user sees all data.
- Only vehicle tables have database foreign keys; other cross-entity ids are validated in handlers only where noted.
- Frontend still uses mock/localStorage for most modules (only clients call this API).
- Payment/voucher flow, e-mail templates, automated unit tests: not implemented.
