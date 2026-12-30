# 20 — Testing, Acceptance, and Release Gates

## 1. Test layers

For every domain:
- Unit tests for business rules.
- Repository/database integration tests.
- API tests for validation and authorization.
- Flutter model/serialization/repository/state tests.
- Widget tests for loading, empty, error, and success states.
- E2E tests across customer and Admin roles.
- Regression checks for existing UI/UX.

## 2. Mandatory E2E scenarios

1. Web registration → verification → Flutter login.
2. Flutter registration → verification → web login.
3. Customer profile/address update from Flutter → visible on web.
4. Business approval → customer discovery.
5. Business Owner product update → both customer clients.
6. Product stock unavailable → checkout rejected safely.
7. Business promotion request/approval/publication → customer discovery and valid redemption.
8. Platform campaign/banner publication → customer home content.
9. Customer product review → Admin moderation → customer public review/aggregate update.
10. Customer shop review → Admin moderation → shop page aggregate update.
11. Customer multi-seller checkout → one parent order, seller child orders, one payment.
12. Business Owner processes own child order → customer timeline updates.
13. Payment receipt submitted → Admin verifies/rejects → customer status changes.
14. Seller cannot modify payment state.
15. Delivery Partner updates delivery → customer tracking updates.
16. Customer opens support ticket → authorized staff responds → customer sees response.
17. Manager permission scope prevents unauthorized access.
18. Business Owner A cannot read/update Business Owner B data.
19. Customer cannot access another customer's order/payment/address/review.
20. Duplicate checkout, receipt submission, promotion redemption, or delivery assignment is handled safely.
21. Suspended/unapproved businesses are not purchasable.
22. Offline state does not falsely confirm an order/payment/refund/delivery.

## 3. Commands

Use actual project scripts. Do not assume command names. Record:
- Dependency install status.
- Formatting/lint.
- TypeScript typecheck.
- Next.js tests/build.
- Flutter `flutter analyze`.
- Flutter unit/widget tests.
- Android debug/release build as appropriate.
- Device E2E evidence.

## 4. Acceptance criteria

A feature is complete only when:
- Customer UI is connected to the correct API.
- API is backed by authoritative persistence.
- Server validates business rules and permissions.
- Relevant Admin role can manage the same record.
- Customer sees correct public state.
- Both Next.js and Flutter show consistent results.
- Loading, empty, error, offline, and retry behavior is handled.
- Tests pass and evidence is recorded.
- Existing UI/UX and unrelated functionality remain intact.

## 5. Final evidence report

For every feature provide:
- Status.
- Source files changed.
- API endpoint/method.
- Backend service/repository.
- Database entities/migrations.
- Role permissions.
- Flutter screen/repository.
- Next.js customer screen/service.
- Tests executed and results.
- Remaining issue or `NEEDS_DECISION`.
Never claim a test was run unless its output is available.
