# Task 06 — Gmail SMTP Delivery Reliability

Inspect actual environment configuration and email adapter. Configure Gmail SMTP using server-only environment variables and Google App Password where applicable. Validate TLS, port, sender identity, and transporter behavior. Add safe transporter diagnostics and delivery error handling. Consider a minimal email outbox only if current architecture needs reliable retry/observability; avoid overengineering.

Test real delivery to controlled inboxes for registration OTP, resend, and password reset. Confirm failed sends are surfaced and recoverable. Never log OTPs, credentials, or full tokens. Do not place secrets in source, Flutter, browser bundles, reports, or screenshots.
