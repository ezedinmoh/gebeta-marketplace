# Gebeta Marketplace — Role Permissions Matrix

All role checks are enforced **server-side** in domain services and API routes. Frontend checks are UX hints only.

| Capability | `customer` | `seller` | `delivery` | `manager` | `super_admin` |
|---|---|---|---|---|---|
| Self-register (`/auth/register`, `/auth/google`) | Assigned `customer` only | Never self-assigned | Never self-assigned | Never self-assigned | Never self-assigned |
| Browse catalog & products | Yes | Yes | Yes | Yes | Yes |
| Create/edit/delete own business products | No | Own business only | No | No | All businesses |
| Upload product/business assets | No | Own business only | No | Yes | Yes |
| Upload payment receipts / customer docs | Yes (private) | Yes (private) | Yes (private) | Yes | Yes |
| View/delete private asset | Uploader only | Uploader only | Uploader only | Yes | Yes |
| Delete asset in use by a product | No | No | No | No (`409`) | No (`409`) |
| View order tracking snapshot | Own checkout | Own seller orders | Assigned orders | All | All |
| Submit rider GPS ping | No | No | Own active assignment | Yes | Yes |
| Mutate operational order status | Cancel own only | Accept/prepare/cancel own | Picked up / delivered | Yes | Yes |
