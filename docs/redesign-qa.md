# Master brief redesign — verification and acceptance

Review date: 22 December 2026. Project: `/Users/kiki/lemurmure`. Branch: `codex/master-brief-redesign`. No push, production deployment, customer/staff email, payment, service provisioning or production migration was performed.

## Audit findings

The original source is dependency-free HTML/CSS/JavaScript with a static Vercel build, a Node preview server, DOM-based translations, local images/video and an email-app/copy enquiry flow. There was no email backend, persistent request database, router framework or authentication service to preserve. The original 12-test baseline passed before changes. The public site's HTML exactly matched the original local `index.html`.

The live Russian selector **worked in the observed Chrome session**: selecting RU translated the heading and required-name error without runtime errors. A wholly broken Russian version was not reproduced, so that diagnosis is not claimed. A real locale defect was reproduced: a fresh `ru-RU` browser started in Georgian. Source inspection found hardcoded Georgian default/invalid-locale fallback, no browser detection, no locale URLs, and Georgian content captured from the page DOM. The redesign replaces those fragile assumptions with explicit dictionaries, strict key coverage, equivalent locale routes, browser detection and persistent manual selection.

## Executed checks

| Check | Observed result |
| --- | --- |
| `npm test` | 19 tests passed; zero failures. Original date/email safety, directory and MP4 assertions remain covered with route-aware replacements for obsolete markup assertions. |
| `npm run check` | 23 JavaScript files passed syntax checks; all 108 localized templates rendered with strict translation lookup. |
| `npm run build` | Passed: 105 localized public pages, three disabled management notices and 35 compatible unprefixed routes. Generated output excludes private source, credentials, docs and tests. |
| `git diff --check` | Passed. |
| Chrome route/layout checks | 108 rendered routes × 320, 390, 768 and 1440 CSS pixels: 432 checks. No horizontal scrolling or clipped headings/visible labels. |
| Chrome form checks | All six request types × three languages: 18 scenarios. Apartment, commercial, corporate, conference and general forms are public; appointment uses a development-only enabled-tenant fixture. |
| Video playback | Passed in ka/en/ru at 390 and 1440 pixels. Actual H.264 frames decoded; play, pause, seek, end and restart worked. Exact duration 29.8s, silent, native controls, no initial MP4 download, HTTP byte-range support. |
| Errors | Zero page runtime errors and zero unexpected failed public resource requests. Intended admin denials, failure fixtures and blocked private-source probes were tested separately. |

Browser evidence: `/private/tmp/lemurmure-redesign-qa/results.json`, localized desktop/mobile screenshots in that directory, and video screenshots under `/private/tmp/lemurmure-media-qa`. These are local QA artifacts, not a public preview or cloud deployment.

The browser suite verifies default/unsupported locale detection, persisted manual choice, explicit locale routes, switching languages while retaining typed form values without browser-storage/URL leakage, mobile menu/Escape/focus restoration, directory search/category/empty state, photo decoding, translated gallery captions/alt text, keyboard arrow wraparound, FAQ assistance, cookie preferences/refusal, localized errors, safe email encoding, clipboard copy and dialog scroll unlock. It also verifies a storage-disabled browser, no-JavaScript content/contact fallback, the keyboard skip link and rejection of private file/admin API access.

200% equivalent reflow was rendered in Chrome using a 1440-pixel display mapped to a 720-CSS-pixel viewport at scale 2; it had no horizontal overflow. This is a controlled zoom/reflow emulation, not a manual native browser-zoom certification. Reduced-motion styles disable transitions/animations. No auto-rotating content or autoplay video exists.

Contrast calculations for the final palette exceed 4.5:1 for the normal-text pairs used: ink/ivory, muted/paper, darkened gold/paper, champagne/olive, validation red/paper and dark text/champagne. Form borders were darkened, labels are visible, body copy is 18px, primary controls are at least 44px high, and native zoom is not restricted. This is targeted WCAG 2.2 AA engineering/testing, not a formal accessibility certification or a physical-device/screen-reader audit. Safari, Firefox and assistive-technology reviews remain advisable before launch.

## Acceptance against the master brief

| Requirement | Result and boundary |
| --- | --- |
| Preserve identity and genuine media | Existing wordmark, font families, core palette, three real photographs, poster and video preserved. Original media bytes unchanged. Stock assets retained but omitted from public pages. No new property/tenant photos or replacement logo invented. |
| Distinct connected destinations | Homepage presents equally clear apartment/hall choices; apartment status is Coming Soon and Hall is open to everyone. Separate business landing and three corporate pathways. |
| Public information architecture | All requested public pages and reusable profiles implemented; primary navigation/mobile and relevant footer links resolve. Empty data does not produce fabricated room/commercial/hotel listings. |
| Apartment pre-booking | Free availability request with manual confirmation, no account/card/deposit/payment or fake availability. Category, dates or duration, guests and contact/message/acknowledgment fields validated. Original email-app/copy mechanism preserved and clearly unsent until the visitor sends it. |
| Separate request types | Six schemas/forms and fixed subject tags implemented. Website submission uses one server boundary when configured. Receipt requires durable acceptance. Live collection is off; appointment controls are tenant-gated. |
| Verified directory | All 17 original businesses and correct provider links retained. Separate profiles, actual categories only; unknown providers remain name-only/other. Excluded individuals absent. No tenant logins or invented hours/images. |
| Sister hotels | Hotel Salve and Hotel King Tamar introduced with confirmed names/city and compact detail pages. No fabricated hotel photo, phone, rating, website or booking button. |
| Three languages | Complete strict dictionaries and all route templates, labels, validation, preferences and FAQ assistance. Fresh `ru-RU` visits now resolve to Russian; manual choices persist. Natural-language proofreading remains for owner/native reviewers. |
| Responsive/accessibility | Real Chrome rendering at four widths for every locale route; menu/gallery keyboard behavior, skip link, labels/errors, focus and equivalent 200% reflow checked. Native-dialog focus/scroll behavior fixed where observed. Formal AA certification and physical-device coverage are not claimed. |
| Central persistence/email | API, server validation, origin/size/honeypot protections, atomic idempotency/rate-limit schema and provider adapters implemented. Controlled tests verify storage-first receipt, conflict/duplicate handling, failed storage, failed email retention and safe sandbox routing. External database/migration/email execution not configured or tested. |
| Private management | **Disabled.** Admin APIs deny access; no demo credentials or client-only login. Content/data schema and editable source records are groundwork. Staff UI, real auth/MFA, authorized CRUD/uploads, delivery retry, deletion jobs and backup/recovery drill remain implementation/setup work. |
| Concierge | Working clearly labeled translated FAQ/contact guide from published content. No live AI provider, private data, free-text personal-data collection or invented answers. |
| Payments | Off in public UI, capabilities, configuration and reservation schema. No payment route, card fields, merchant selection or paid-state simulation. Future provider/checkout/webhooks remain a separately authorized project. |
| Marketing/consent/SEO | Titles, descriptions, canonical/hreflang, share metadata, accurate organization schema, sitemap and noindex preview rules. Search Console has a separate build option. Cookie choices are editable/default-denied. No GA4/Meta script or network request is enabled. Anonymous hooks only; drafts/failures do not emit receipt conversions. |
| Handoff | README, environment example without secrets, backend/recovery notes, owner checklist and this report provided. Local preview remains available; no publication performed. |

## Important remaining work

The public redesign can be reviewed locally now. Working browser features and fixture-tested server adapters must not be confused with a live service. No owner credentials were available, no database was created and no email was delivered. Management screens, authentication/authorization/media workflows, deletion/retry jobs and a tested backup process are intentionally not represented as functional.

Use the three manageable batches in [owner-checklist.md](owner-checklist.md). The immediate review concerns the website design/copy. Production release, real request collection, notifications, tracking, AI and payments require their own configuration/testing and any applicable separate approval.
