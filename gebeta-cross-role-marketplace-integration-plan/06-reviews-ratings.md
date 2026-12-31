# 06 — Reviews, Ratings and Moderation

## Customer flow
View approved reviews → authenticated submission → validate target and eligibility → persist pending review → expose own submission state → report/edit flow only if approved policy supports it.

## Admin flow
Pending queue; filters; approve/hide/reject/restore/remove; internal notes; public response if permitted; reports; immutable moderation history with actor/reason.

## Business Owner flow
Determine allowed scoped visibility and response capabilities. Owners must not rewrite or suppress customer reviews unless explicit policy permits it.

## Data integrity
Verify author, target type/id, rating/text, status, timestamps, moderation history, reports, response and verified-purchase linkage. Aggregates must use approved reviews only and must not drift. If cached/stored, update transactionally or invalidate correctly.

## Initial source observations to reverify
Prisma-backed `submitReview`, `moderateReview`, `listApprovedReviews` exist in `src/server/growth/review-promo-service.ts`. `/api/v1/reviews` GET returns approved reviews and POST creates pending reviews for authenticated users. However `src/services/dashboard/review-actions.ts` mutates local AppData; `src/services/review-service.ts` contains local storage/sample reviews plus API helpers. Trace actual customer and Admin UI call sites to prove which path is active.

## E2E tests
Customer submit → Admin queue; approve → visible on Next.js and Flutter; hide/remove → removed from public list and aggregates; owner sees only scoped reviews; original review retained in audit history; eligibility and duplicate policy enforced.
