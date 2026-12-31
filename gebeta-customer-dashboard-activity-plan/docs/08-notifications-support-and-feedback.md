# 08 — Notifications, Support and Feedback

## Existing UI

- Notification entry point from profile header.
- Notification preference screen.
- Support page.
- Feedback page.
- FAQs/support quick links on spending page.

## Backend evidence

The backend has Notification, SupportTicket and SupportMessage domain records/services and notification list/read endpoints. Flutter `GebetaApiService` includes notification list, unread count, mark-one-read, mark-all-read and create-support-ticket methods.

## Current integration gaps

- Flutter profile preferences are local.
- Notification API methods existing does not prove notification inbox UI calls them.
- Existing source audit says notifications were storage-ready but event hooks were incomplete; later implementation report claims notifications are emitted for order/payment events. Verify current server source and actual event tests.
- Support UI and feedback paths require a call-site audit. Flutter service method for ticket creation exists; customer ticket list/detail/reply must be checked and wired.
- Feedback currently appears as local storage in Next.js auth-service. Decide whether it is a separate feedback entity or a support ticket category.

## Required customer behavior

- Inbox list, unread count, read state and pagination.
- Order/payment/delivery/refund/support/security events.
- Marketing preferences separate from transactional/security notifications.
- Support ticket list/detail/create/reply and status.
- Customer-safe staff replies; never show internal notes.
- Shared read state and preferences across Flutter and web.
