# Le Murmur master brief implementation plan

> Execute inline with the executing-plans and verification-before-completion skills. The owner's master brief is the approved design specification. Keep the redesign on `codex/master-brief-redesign`; do not push, publish, send real email, or activate payments/tracking.

**Goal:** A premium, accessible multilingual public website, preserving the existing brand, genuine media, directory and email-app fallback, with honest, secure integration boundaries.

**Architecture:** Keep dependency-free Node, HTML, CSS and browser JavaScript. Generate indexable localized HTML from a single renderer and editable public records. Share form schemas and validation between browser and server. Keep private backend code and configuration outside the static output. Admin is disabled until trusted authentication, MFA and durable management are configured.

## Phase 1 — Audit
- [x] Inspect original project, instructions, tests, media, deployment and public HTML.
- [x] Confirm clean baseline: 12 tests pass; create safe branch.
- [x] Identify existing email flow as mailto/copy, without backend acceptance.
- [x] Identify hardcoded Georgian locale selection and fragile DOM-derived Georgian translation capture; regression-test full dictionaries, locale detection and equivalent routes.

## Phase 2 — Public redesign
- [x] Create `site/i18n.js`, `site/content.json`, `site/render.js`; render all requested pages plus business landing, apartment and tenant templates in three locales.
- [x] Replace `styles.css` with accessible brand-preserving layout; genuine architecture hero, connected destinations, text-only apartment/hotel cards, corporate pathways, factual destination/contact.
- [x] Retain original assets; remove public stock imagery. Keep native video and accessible gallery controls.
- [x] Generate root and localized pages through `scripts/build.js`; serve source routes through `server.js`. Preserve old useful hashes.

## Phase 3 — Localization and forms
- [x] Write regression tests before implementing shared `site/forms.js`: six request types, length/date/consent checks, safe subject tags and localized text.
- [x] Replace `app.js`: accessible navigation, explicit locale routes, browser detection, in-memory form preservation when translating, directory filtering, gallery, six forms, truthful mailto/copy fallback.
- [x] Verify exact translation key parity and all generated local links.

## Phase 4 — Data and delivery
- [x] Implement `/api/requests` for Node preview and Vercel: same-origin JSON, bounded payloads, shared validation, honeypot, durable rate limiting/idempotency when configured, persistence before delivery.
- [x] Supply restricted PostgreSQL migration and environment example. External storage/email remain off by default. Test adapters with controlled fixtures, never real notifications.
- [x] Reject `/admin` and `/api/admin/*` without disclosing data; document deliberately disabled management/auth/media controls and setup required to enable them.

## Phase 5 — Concierge, privacy and discovery
- [x] Add clearly labeled FAQ/contact assistance with published content only, no pretend AI.
- [x] Add cookie choices, default-denied analytics and marketing configuration, localized privacy draft.
- [x] Generate titles/descriptions, canonical/hreflang when origin configured, social metadata, robots and sitemap. Exclude private routes. Keep payment collection off.

## Phase 6 — Verification and handoff
- [x] Run `npm test`, `npm run check`, `npm run build` and `git diff --check`.
- [x] Test rendered routes and interactions in desktop/mobile browser, all locales, 320px reflow and 200% zoom; test reduced motion, keyboard, no-JS content and failed integrations.
- [x] Record evidence and actual limitations in `docs/redesign-qa.md`, update README/setup/owner checklist. Leave local preview running for review. Do not publish.

## Handoff boundary

All phases were completed for the local public redesign with the explicitly disabled integration path allowed by the brief. The protected dashboard is not a functional product yet: UI/auth/MFA/CRUD/uploads and retention/retry/backup jobs remain future work. The SQL migration was not applied and external adapters were tested only with controlled fixtures. See `docs/redesign-qa.md` and `docs/backend-setup.md` for the precise acceptance results. No publication is authorized.
