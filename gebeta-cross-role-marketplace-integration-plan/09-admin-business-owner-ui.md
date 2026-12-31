# 09 — Admin and Business Owner UI Integration

Audit Super Admin, Manager and Business Owner pages: overview/activity; applications; businesses/branches; customers; products/categories; orders; delivery; payments/refunds; promotions/coupons/campaigns/banners; reviews; support/notifications; reports; roles/team; settings.

Preserve existing UI. Replace local/demo reads with API-backed read models and local mutation handlers with typed API calls. Server validates role and resource scope, applies domain rules, writes DB/audit event, returns canonical DTO, and triggers appropriate refetch/invalidation. Show success only after server confirmation; handle loading, empty, error and optimistic rollback states.

Do not use local AppData as production truth, do not create Admin shadow copies of Product/Business/Review/Promotion, and do not trust client-supplied ownerId/businessId/role.
