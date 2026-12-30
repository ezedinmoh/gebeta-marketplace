# 18 — Security, Offline Behavior, and Resilience

## 1. API security

- Validate every request server-side.
- Enforce authentication, role, permission, and ownership.
- Apply rate limits to auth, OTP, reviews, support, and sensitive actions.
- Prevent IDOR and cross-business access.
- Use safe error messages.
- Redact secrets and personal data from logs.
- Protect uploads and verify file types/sizes.
- Audit financial, moderation, permission, and status-changing operations.

## 2. Mobile security

- Secure token storage.
- HTTPS in production.
- No embedded provider secrets.
- No debug token logs.
- Clear credentials on logout/revocation.
- Restrict deep links and validate referenced resource ownership.
- Protect sensitive screens where existing security requirements call for it.

## 3. Offline behavior

Define explicitly:
- Which public catalog data can be cached.
- How stale data is labelled.
- Which actions require connectivity.
- Whether cart changes can be queued locally.
- How queued writes are reconciled.
- What happens if stock/price/promotion changes before checkout.

Do not queue or locally confirm payment, order placement, refund, delivery completion, or other irreversible operations without server confirmation. Offline UI must never imply a successful server mutation.

## 4. Local adapters

Use explicit local adapters for SQLite, local file storage, email capture, notification simulation, GPS simulation, and test payment/receipt workflow as applicable. Clearly label simulated behavior. Do not treat simulation as a real external provider confirmation.

## 5. Privacy

Collect only data required for the workflow. Apply retention and access limits to delivery location, payment receipts, support attachments, and customer details.
