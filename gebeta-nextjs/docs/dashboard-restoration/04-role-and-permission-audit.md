# 04 — Role and Permission Audit

Verified in `src/services/dashboard/policy.ts` and covered by automated unit tests in `src/components/dashboard/__tests__/route-integrity.test.ts`:

- `super_admin`: full platform access (`roles`, `health`, `integrations`, `businesses`, `orders`, etc.).
- `manager`: operational access; denied `roles`, `health`, and `integrations`.
- `seller`: scoped to own business (`products`, `orders`); denied `roles`, `team`, and platform `delivery` board.
- `delivery`: scoped strictly to personal delivery views (`deliveries`, `earnings`, `history`, `performance`); denied `roles`, `finance`, and `businesses`.
- `staffRole(roles)` precedence: `super_admin` > `manager` > `seller` > `delivery` > `null`.
