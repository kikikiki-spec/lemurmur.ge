# Request processing and private management setup

This document describes development preparation. No migration, service setup, email delivery or production activation was performed during the redesign.

## Architecture and current boundary

Keep static public pages on the existing Vercel host. `/api/requests`, `/api/capabilities` and the deny-only admin endpoint are compatible Node serverless handlers; `server.js` exposes the same boundaries locally. No private files are served by the local preview. The static build contains public HTML/assets/scripts only, and Vercel bundles server-side code separately.

Requests are disabled unless all required storage/email configuration is present and `REQUESTS_ENABLED=true`. `/api/capabilities` tells the browser whether direct submission is configured; it exposes no credentials. In the unconfigured preview, forms offer the existing email-app/copy flow. A prepared draft is explicitly described as unsent.

## Safe development setup, if approved later

1. Use a **separate development Supabase project** with fictional data. Copy `.env.example` to `.env`; never commit it or print its values.
2. Review `db/migrations/001_requests.sql`, then apply it only to the development database. No migration runner executes automatically. The migration creates requests, content drafts, audit events, durable rate counters and future reservation references.
3. Keep the Supabase service-role key on the server. Tables enable RLS and revoke anonymous/authenticated access; the acceptance function is granted only to the server role. No public database client or storage bucket is used.
4. Configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, a fresh secret of at least 32 characters in `REQUEST_RATE_SECRET`, an approved `REQUEST_RETENTION_DAYS` value, and the exact `APP_ORIGIN`. Local preview uses `http://localhost:4173`; production must use the actual approved HTTPS origin.
5. If testing email later, configure a verified development sender and provider key. `EMAIL_ENABLED=true` with `EMAIL_MODE=sandbox` sends only to Resend's controlled `delivered@resend.dev` address. The redesign itself did not send even a sandbox message. Real delivery requires a separate `LIVE_EMAIL_APPROVED=true` setting and owner authorization; never use that during redesign tests.
6. Run `node --env-file=.env server.js` with a Node version supporting `--env-file`, and use fictional inputs. Run the adapter tests and then real development integration checks before claiming the external service works.
7. Keep `REQUESTS_ENABLED=false` until privacy wording, retention, staff reconciliation and delivery monitoring are approved. A present key alone is not evidence of operational readiness.

No external account or service was chosen on the owner's behalf. Supabase/PostgreSQL and Resend are compatible adapter options, not a claim of a configured production service. The mail sender must use an authenticated, verified domain; the public Gmail address remains the central recipient. Customers are not automatically emailed or forwarded to tenants.

## Request contract

POST same-origin JSON to `/api/requests`, using a generated UUIDv4 `Idempotency-Key`. Maximum body size: 16 KiB. Only six known types/locales and whitelisted fields are retained. Server and client share the same validation and length limits. A hidden honeypot, exact origin check and persistent network-based rate counter protect the acceptance path; no captcha is imposed in the normal flow.

The database function locks the idempotency key before accepting a request. Identical retries return the existing receipt without another notification; conflicting payloads return 409. Up to ten newly accepted requests per hashed network per fifteen minutes are allowed. Only a keyed network digest is stored in the rate table, not the raw IP address. Vercel's platform forwarding header is used only when running on Vercel; other local servers use the socket address. Review trusted-proxy handling for any different host.

| Result | HTTP response | Visitor feedback |
| --- | --- | --- |
| Durable new receipt | 201 with `received: true` | Request received; availability/arrangements still require confirmation. |
| Same idempotent retry | 200 with `received: true` | Same receipt, no duplicate mail. |
| Invalid fields / disabled tenant | 422 | Localized validation; no receipt. |
| Unconfigured or failed storage | 503 | Truthful failure/fallback; typed details retained. |
| Rate limit | 429 | Localized retry/contact message. |
| Cross-origin or wrong content type | 403 / 415 | Rejected. |
| Conflicting duplicate key | 409 | No second request accepted. |

Fixed email tags are `[Apartment Pre-booking]`, `[Service Appointment]`, `[Commercial Leasing]`, `[Corporate Partnership]`, `[Conference Enquiry]`, `[General Enquiry]`. Email content is plain text; user values cannot choose recipients, sender or subject headers. No tenant forwarding is implemented. No customer details are logged, put in web-page URLs, stored in browser storage, or included in anonymous event hooks. The explicit email-app fallback contains the draft in a `mailto:` link on the visitor's device, as in the original site.

Persistence happens before sending mail. Email failure marks `delivery_status=retry`; a failed status update leaves a pending record. Visitor receipt is still valid because the request is stored. This is **not a claim that mail was delivered**. Email retries/reconciliation require a staff worker/tool not yet implemented. Its provider idempotency key must stay `lm-request/<record-id>` to prevent duplicate notifications; keep retry timing within the provider's retention window and reconcile uncertain sends before retrying.

## Private management is not enabled

`/api/admin` and all local admin API subpaths return 401. Vercel rewrites admin paths to that deny endpoint. Localized `/admin/` notices return 503 locally and have noindex metadata. There is no demo password, client-only login, customer registration or tenant login.

The following are **remaining implementation**, not functional screens: staff overview/counts; requests filter/search/status/notes; apartment/category/unit editor; tenant/category/service editor; commercial unit editor; three-language content/FAQ/hotel/gallery editor; contact/settings editor; authenticated media uploads; audit viewer and delivery retry workflow. Draft schemas and editable source records support this work, but credentials alone do not enable it.

Before those screens are enabled, implement and verify:

- Trusted staff authentication with an owner-maintained allowlist and mandatory MFA; no public staff signup. Verify sessions and roles server-side for every data/media operation, with secure cookies and state-change/CSRF controls appropriate to the chosen service.
- Restricted personal-data access and explicit authorization per operation; no user-controlled service-role queries. Private uploads must remain separate from approved public assets.
- Image signature/type and size/dimension validation, metadata stripping and safe filenames; reject executable/SVG/HTML uploads unless an approved sanitization path exists. Reject unauthorized upload attempts before reading the body. There is currently no upload endpoint.
- Server-side CRUD validation, draft/published rules, localization completeness reports, audited status changes and staff reconciliation. Do not treat a request status or browser redirect as payment proof.

## Retention, backup and recovery

Each accepted request has `delete_after` based on the configured retention period. **Automatic deletion is not yet scheduled.** Before collection, approve a retention policy and configure a restricted daily job to delete expired requests and old rate-limit rows, with deletion/access auditing that does not copy personal details into logs. Restrict backup retention and deletion handling consistently. Audit-event retention also needs owner approval.

Use the database provider's encrypted backup/PITR options appropriate to the selected plan. Document who can restore backups, retain access separately from the public deployment, and test restoring to an isolated development project. Keep the migration and approved public content in version control; back up original owner photographs separately. A restore must not replay emails, re-enable tracking or activate payments. Review queued deliveries before resuming workers. No backup/restore drill has been performed in this environment because no database is configured.

## SEO, analytics, concierge and payments

`SITE_URL` controls generated canonical/hreflang/sitemap URLs. The known current public origin is used by default; confirm it before launch. `PREVIEW_MODE=true` generates noindex pages and `Disallow: /`; change it only for an approved public launch. `SEARCH_CONSOLE_VERIFICATION` adds an escaped verification meta tag during build. It does not enable behavioral tracking.

`GA4_ID`, `META_PIXEL_ID`, `ANALYTICS_ENABLED` and the public content marketing object are reserved settings. **No GA4/Meta adapter is enabled, even when a visitor accepts optional preferences.** The browser emits optional `lemurmure:action` integration hooks with only a fixed event name and category: destination interest, directory interest, contact interest, and server-accepted request receipt. Email drafts and form views are never receipt events. A future approved adapter must respect stored consent, handle refusal/revocation, allow only this fixed schema, and never attach contact details, free text, dates or full URLs.

The concierge is a deterministic, translated FAQ/contact guide based on published website text. There is no AI provider or key, retrieval pipeline, free-text chat collection or private-data access. A later AI adapter needs its own server-only setup and grounded-answer/privacy tests. No integration with DEICALL exists.

Payments are off in capabilities, content configuration and the database reservation constraint. `PAYMENTS_ENABLED` does not activate an endpoint. Provider selection, merchant onboarding, hosted checkout, authenticated/idempotent webhooks, amount/currency verification, expiry/refund/reconciliation and sandbox testing require a separate approved project. No card data or paid-state simulation exists.

## Reference documentation checked during implementation

- [Supabase Data REST API](https://supabase.com/docs/guides/api)
- [Supabase row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Resend send-email API](https://resend.com/docs/api-reference/emails/send-email)

These references informed adapter structure. External connectivity and database execution remain unverified until a development service is actually configured and tested.
