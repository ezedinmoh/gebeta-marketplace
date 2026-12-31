# Task 02 — OTP and SMTP Failure Reproduction

Trace registration from UI through API, auth service, OTP persistence, email adapter, SMTP configuration, and response. Trace resend from button to backend and delivery. Inspect catch blocks, async handling, environment loading, transporter verification, sender configuration, and logs.

Verify whether the frontend resend button actually calls the API. Reproduce in a controlled environment where possible. Never expose OTPs or SMTP secrets. Do not claim inbox delivery without checking a controlled inbox. Identify whether failed delivery leaves an unverified user and how recovery works.

Deliver exact root cause(s), evidence, safe diagnostic procedure, and fixes proposed. No edits.
