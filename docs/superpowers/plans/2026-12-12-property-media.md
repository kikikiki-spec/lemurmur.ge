# Le Murmure property media implementation plan

**Goal:** Publish the supplied property photography and a silent 29.8-second Business Hall tour while preserving the existing design, languages, navigation, gallery, and enquiry flow.

**Architecture:** Keep the existing static HTML/CSS/JavaScript site and translation dictionaries. Store optimized media locally; publish MP4 through the existing static build. Use native video controls without autoplay and preserve the gallery's keyboard navigation and focus restoration.

**Tech stack:** Node.js test runner, existing Playwright/Chrome suite, Sharp for image encoding, temporary FFmpeg for video encoding.

- [x] Inspect the owner-supplied replacement ZIP photographs and recording. The owner supplied the ZIP to finish the update; third-party images are omitted because permission is unconfirmed.
- [x] Add a regression test for production video publication and local HTTP video metadata/range support. Run it before implementation to confirm the missing behavior.
- [x] Encode the first 29.8 seconds at 30 fps as H.264 MP4, yuv420p, fast start, with no audio or source metadata. Generate a local poster. Keep originals untouched.
- [x] Add MP4 to the static build allowlist and byte-range/HEAD support to the preview server; test valid, suffix, invalid, and unsatisfiable ranges.
- [x] Optimize the actual atrium, entrance, and exterior screenshots as WebP with smaller responsive variants. Use them in Home, About, Location, and the interactive gallery. Keep illustrative apartment labels accurate.
- [x] Add the Business Hall video with native controls, inline playback, poster, no autoplay, and localized heading, label, fallback, and short tour description in Georgian, English, and Russian.
- [x] Keep all 17 business listings without photos because third-party publication permission was not confirmed. Record property media provenance and this permission decision in assets documentation.
- [x] Run Node tests, production build, and browser checks in all three languages at mobile and desktop widths. Verify video play, pause, seek, end, restart, no audio, no layout overflow, image decoding, translated labels, gallery cycling, menu, and enquiry flow. Inspect screenshots.
- [x] Review the final diff and obtain an independent code review; no actionable issues were found.

Deployment handoff: commit only task files, push main, and check Vercel's deployment status and published media after local verification.
