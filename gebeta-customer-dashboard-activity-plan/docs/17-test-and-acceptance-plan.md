# 17 — Test and Acceptance Plan

## Dashboard and metrics
- New customer with no orders sees zero counts and empty states, not sample orders.
- Multi-seller checkout counts as one customer order.
- Seller child orders are not double-counted.
- Total spent matches approved paid/refund definition.
- Partial refund reduces net spend according to approved rule.
- Cancelled/unpaid/rejected payments are excluded as defined.
- Current-month boundaries use agreed timezone.
- Rating metric matches its label.

## Transaction history
- Real payment submission appears.
- Pending verification appears with correct status.
- Approved/rejected receipt updates.
- Refund requested/approved/completed appears.
- Partial/full refund amount is accurate.
- Customer cannot see another customer's transaction or internal review notes.

## Profile
- Name update persists across clients.
- Phone update requires server OTP.
- Avatar/cover upload persists across clients.
- Preferences persist across clients.
- Password change works through auth service.
- Delete/export are secure and policy-compliant.
- Protected fields cannot be changed.

## Orders and status
- Parent checkout list/detail displays all seller sub-orders.
- Payment, fulfillment, delivery and refund states remain distinct.
- Customer cannot advance seller/delivery state.
- Seller/rider/Admin updates appear in customer timeline.
- Tracking by public code returns progress-only data.

## Flutter and Next.js
- Both clients read the same backend records.
- API empty response is not replaced with demo data.
- API error shows retry/error state, not fabricated activity.
- Offline mode does not claim a mutation succeeded.
- Cache is cleared on logout/account switch.

## Release gate
Record exact commands and results for Next.js tests/typecheck/build and Flutter format/analyze/tests/build. Run physical-device E2E. A passing API unit test alone is not evidence that the UI is connected.
