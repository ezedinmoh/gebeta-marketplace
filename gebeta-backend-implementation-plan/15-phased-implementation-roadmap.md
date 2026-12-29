# 15 — Phased Implementation Roadmap

## Guiding rule

Implement in dependency order. Each phase must have explicit deliverables, tests and an approval gate. Keep the existing UI/UX and workflows intact except for verified missing customer capabilities required by the integration matrix.

## Phase 0 — Audit only
- Full route/page inventory
- Customer feature inventory
- Role/admin action inventory
- Service and persistence audit
- Data ownership audit
- Customer/Admin integration matrix
- Missing customer feature list
- Workflow/state-machine documentation
- Permissions and data scope
- External adapter inventory
- Open questions

**Gate:** approve audit and resolve blocking decisions. No backend implementation.

## Phase 1 — Architecture and schema design
- Confirm canonical domain terms
- Resolve duplicated AppData ownership
- Define ERD and entity dictionary
- Define state machines
- Define permissions
- Define API contracts
- Confirm Prisma 7 SQLite driver/adapter setup
- Define seed and migration strategy

**Gate:** approve schema, API and domain rules.

## Phase 2 — Backend foundation
- SQLite and Prisma
- Environment validation
- Server-only Prisma client
- Repository/service conventions
- Error handling and DTO conventions
- Zod validation
- Seed scripts
- Test foundation

## Phase 3 — Authentication and authorization
- Password hashing
- Registration/login/logout
- Verification/recovery
- Secure sessions
- Role and permission enforcement
- Ownership/tenant scoping
- Audit logging

## Phase 4 — Business, branch, catalog and inventory
- Business application/approval
- Business and branch profile
- Products/categories/options/images
- Publication and availability
- Inventory
- Customer marketplace APIs and integration

## Phase 5 — Reviews and promotions
- Unified review domain
- Customer product/shop review
- Moderation and reports
- Promotion and coupon domain
- Owner request/approval
- Customer offers and coupon application
- Campaign/banner/home content integration

## Phase 6 — Cart, checkout and orders
- Persistent cart
- Guest-cart behavior if required
- Server-side pricing and delivery quote
- Promotion validation
- Idempotent checkout
- Order transaction and snapshots
- Customer order views
- Business order workflow

## Phase 7 — Payments and finance
- Payment records and attempts
- Local payment simulator
- Manual transfer receipt workflow
- Chapa adapter and verified webhook handling
- Customer transaction/status views
- Refunds, commissions, settlements and payouts

## Phase 8 — Delivery
- Partner availability
- Available delivery list
- Self-assignment/assignment
- Assignment concurrency protection
- Pickup/transit/delivery transitions
- Customer tracking
- Location simulator and adapter boundary
- Delivery issue handling

## Phase 9 — Notifications and support
- In-app notifications
- Customer preferences
- Order/payment/delivery events
- Campaign/announcement targeting
- Support tickets and messages
- Staff/customer communication

## Phase 10 — Superadmin and platform controls
- RBAC/team management
- Business/rider verification
- Platform settings
- Internal moderation/operations
- Audit and incidents
- Reports/analytics
- Integration health

## Phase 11 — End-to-end verification
- Cross-role workflow tests
- Authorization and data isolation
- Concurrency and idempotency
- Regression testing
- Offline adapter verification
- Performance and error handling
- Final traceability matrix

## Phase 12 — Production preparation
- PostgreSQL compatibility and migration rehearsal
- Neon setup
- Cloudinary or selected storage
- Real payment/email/notification providers
- Deployment secrets and environment configuration
- Backup, monitoring, retention and operational procedures

## Definition of done per phase

Each phase must deliver:
- Source changes and migration notes
- Updated feature-to-API-to-entity traceability
- Tests and exact results
- Known limitations
- Security/permission review
- UI regression status
- Documentation
- Approval before dependent phase where the gate requires it


## Cross-cutting requirement for every phase

Every phase must preserve the single-backend architecture for both Next.js and Flutter. Each domain capability must expose shared application services and documented `/api/v1/*` API contracts; each phase must identify Next.js and Flutter consumers, test contract compatibility, and avoid client-specific duplication of business rules. Phase 0 must assess Flutter integration readiness (`gebeta-flutter/` is present in this workspace). Do not defer API-first architecture until after the Next.js backend is built.

### Mandatory phase gates
- Domain unit tests passing
- API contract tests passing (verifying both Next.js and Flutter DTOs)
- Cross-role authorization & ownership checks verified
- Zero client-side business rule duplication introduced
