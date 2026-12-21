# LE MURMURE

The existing Le Murmur website, redesigned from the owner's December 2026 master brief. The project still uses dependency-free Node.js, semantic HTML, CSS and browser JavaScript. There is no framework migration or runtime npm dependency.

**Review branch:** `codex/master-brief-redesign`. **Nothing has been pushed or published.** The local build is marked `noindex`; payments, live email, customer-data collection, admin, AI providers and tracking are disabled by default.

## Preview locally

```sh
cd /Users/kiki/lemurmure
npm run build
npm run preview
```

Open **http://localhost:4173**. Direct locale links:

- English: http://localhost:4173/en/
- Georgian: http://localhost:4173/ka/
- Russian: http://localhost:4173/ru/

`npm start` serves source templates without rebuilding. `npm run preview` serves the actual generated `dist/` pages and local server endpoints. If needed, use `PORT=4174 npm run preview`. Keep the terminal open; Control+C stops the preview. Use a web server rather than opening `index.html` directly: the redesign has real page routes and server paths.

## What works in the preview

- Distinct Apartments and Business Hall destinations; dedicated business, leasing, corporate, meetings, hotels, about, contact, FAQ, gallery and privacy pages. Reusable apartment and tenant profiles. The 17 original tenant records and three verified provider links are preserved.
- 35 public route templates in English, Georgian and Russian, plus three disabled management notices. Locale routes are `/en/…`, `/ka/…`, `/ru/…`. New unprefixed visits detect browser language with English fallback; explicit choices persist when storage is available. Language changes retain the equivalent page and typed enquiry values in memory.
- Existing ivory, champagne, near-black and olive palette, typography and wordmark. Original genuine photos and silent video remain unchanged. Existing font families are now served locally. Stock apartment images remain on disk but are not used by public pages.
- Separate apartment, commercial, corporate, event and general enquiry forms. The appointment form is implemented but hidden until an owner enables requests for a verified tenant. No account, payment, card fields or live availability.
- Honest email-app/copy fallback for all request types. It prepares a draft; **it does not send or acknowledge receipt**. The recipient remains `businesshalllemurmure@gmail.com` and the two original phone numbers/address are preserved. Unconfirmed WhatsApp, social links and hours are hidden.
- Search and category filtering, real-photo lightbox with keyboard controls, native video controls, accessible mobile menu, FAQ guide and cookie preferences. The assistance panel explicitly identifies itself as an automated FAQ guide, not live AI.
- Canonical/hreflang, localized titles/descriptions/share metadata, organization structured data, sitemap and preview robots rules. Search Console verification is supported as a build setting, separate from tracking.

## External integrations and disabled features

The new request API and provider adapters are implemented and tested with controlled fixtures. **No live database, email provider or authentication service has been configured or tested.** No customer or staff emails were sent, and no database migration was applied.

`/api/requests` fails closed with 503 until durable storage, an email adapter, retention and rate-limit settings are configured. Successful responses are issued only after storage accepts the request. Duplicate keys, invalid input, cross-origin requests, oversize bodies and delivery failures have explicit handling. A failed email leaves the stored request available for reconciliation/retry.

**Admin is deliberately disabled.** There is no working staff dashboard, content CRUD UI, upload service, tenant account or demo login. Admin APIs reject access. The SQL content/audit schema is groundwork; adding credentials does not magically enable management screens. Trusted staff authentication with MFA, permission checks, CRUD/media services, retention jobs, audit workflows and recovery testing must be completed before enabling private management.

The AI provider adapter, GA4/Meta delivery adapters, independent hotel booking systems and payment/webhook integrations are not activated. The concierge uses published FAQ text only. GA4/Meta settings are reserved configuration, and anonymous interest hooks have no connected tracking provider. Payment collection cannot be enabled through a client setting; the schema explicitly keeps it off.

See [backend setup](docs/backend-setup.md), [QA and acceptance results](docs/redesign-qa.md) and [owner checklist](docs/owner-checklist.md) for exact boundaries and next steps.

## Editing content

| File | Responsibility |
| --- | --- |
| `site/content.json` | Contacts, apartment categories/units, directory records, future commercial spaces, hotels and gallery records. Use draft/published states and preserve verified proper names. |
| `site/i18n.js` | Public copy and messages, grouped as English / Georgian / Russian. Missing translations throw an error rather than silently showing another language. |
| `site/forms.js` | Six request schemas, field limits, shared browser/server validation and fixed subject tags. |
| `site/render.js` | Shared layout and indexable public-page templates. |
| `styles.css`, `app.js` | Brand design and accessible browser interactions. |
| `backend/requests.js`, `api/` | Server-only request processing and Vercel handlers. Never included in the static asset output. |
| `db/migrations/001_requests.sql` | Development database schema, restricted grants/RLS, atomic rate limiting and idempotency. Not applied. |
| `server.js`, `scripts/build.js` | Local source/built preview server and static page generation. |
| `core.js`, `translations.js` | Retained original helpers/dictionaries for reference and original regression coverage; not used by the new public pages. |

For an additional apartment category, add a published record with a unique slug, localized `title` and `description`, and optional genuine `images`. Existing `king`/`premium` descriptions use editable translation keys. Rebuild/restart to generate its route without changing templates. Published unit records can be included under a category's `units` array; their confirmed descriptions/photos appear on its detail page. Do not invent inventory, prices or occupancy.

An image record uses `src` such as `/assets/approved-name.webp`, numeric `width`/`height`, localized `alt: { en, ka, ru }`, and optional localized `caption`. Apartment, tenant and hotel templates can display these records when genuine files are supplied. The renderer refuses the known illustrative apartment images and incomplete alt translations. Copy only owner-approved media into `assets/`; keep originals elsewhere unchanged. File-backed public content is editable now; dashboard editing, unit availability/rates, commercial listing publication and floor-plan workflows remain future management work.

Do not set a tenant's `bookingEnabled` to true until its services and central coordination arrangements are owner-approved. Tenant contact addresses are not used for automatic forwarding. Hotel `website` fields remain null until independent sites are confirmed; there are no misleading hotel-booking buttons.

## Validation

```sh
npm test
npm run check
npm run build
git diff --check
```

Browser checks require an existing Playwright installation and Chrome, while the local preview runs:

```sh
PLAYWRIGHT_PATH=/absolute/path/to/playwright node tests/browser.cjs
PLAYWRIGHT_PATH=/absolute/path/to/playwright node tests/media-browser.cjs
```

Set `AUDIT_PUBLIC=1` only to repeat the read-only audit of the old public site's Russian selector. The tests never click an email-delivery link or send a notification. Appointment tests use an isolated development fixture; submission-success tests use controlled responses. Screenshots and results default to `/private/tmp/lemurmure-redesign-qa` and `/private/tmp/lemurmure-media-qa`.

## Production remains subject to owner approval

The project retains Vercel's static build and adds compatible Node serverless endpoints under `api/`. No Vercel settings were changed remotely and no deployment was created. Review the website and the owner checklist first. A later approved launch must explicitly review `PREVIEW_MODE`, domain/SEO settings, final language/privacy text, service configuration and security readiness. Do not push the redesign to a production-linked branch until the owner approves publishing.
