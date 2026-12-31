# 10 — Address and Delivery Information

## Current source evidence

Customer checkout captures delivery name, phone, address, zone and optional location coordinates. Flutter and Next.js have checkout drafts/local state. The audited customer route inventory does not show a dedicated address-book route, and no customer address model/API was confirmed in the inspected files.

## Required audit

Before adding an address book, search current schema, routes, checkout forms and customer profile screens. Do not assume address CRUD already exists.

## If address book is an approved feature

- List/add/edit/delete customer-owned addresses.
- Set default address.
- Validate Ethiopian location/phone/address data.
- Reuse delivery quote/serviceability logic.
- Invalidate stale quotes when address/zone changes.
- Enforce owner checks.
- Sync between Flutter and Next.js.

## Current scope if no address book exists

Ensure the delivery address and location snapshot for each parent checkout are visible in order details, editable only under the existing cancellation/change policy, and never sourced from another customer's local profile.
