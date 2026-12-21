# Audit: GTM / GA4 / Consent Mode Demo Readiness

## Method

Every tracked source file was reviewed and the app was exercised locally in a real browser across each consent state (`first visit` → `accept` → `reload` → `partial save` → `reject` → `withdraw` → `reload`), checking `dataLayer`, `localStorage`, cookies, and network requests.

Each result below is tagged:
- `[code]` — verified by reading the source
- `[live]` — observed in the running browser
- `[sim]` — observed in the browser using planted dummy cookies (`_ga`, `_ga_*`, `_gcl_*`)

---

## Initial Baseline Audit (21 Dec 2026)

- **Overall readiness score:** `42 / 100`
- **Verdict:** `NOT READY`
- **Summary:** Client-side Consent Mode v2 plumbing was solid, but the published GTM container had no GA4 tags, there was no Cookiebot integration, no saved test evidence, no automated tests/CI, and three client-side gaps (async reload restore, cookie retention on Reject/Analytics-off, and `_gcl_*` cleanup on Withdraw).

---

## Technical Findings (with Post-Fix Status)

| # | Area | Initial Result | Post-Fix Status | Evidence / Notes |
| - | ---- | -------------- | --------------- | ---------------- |
| 1 | Consent Mode v2 defaults | PASS `[live]` | PASS `[live]` | All 4 signals default to `denied` with `wait_for_update: 500` as the first `dataLayer` entry before `gtm.js`. |
| 2 | GTM loads | PASS `[live]` | PASS `[live]` | Container ID in gitignored `.env` loads `gtm.js`. |
| 3 | GA4 integration | FAIL `[live]` | OPEN (GTM UI) | Published container v1 has `"tags": []`; no GA4 Measurement ID in repo. See [gtm-ga4-setup.md](gtm-ga4-setup.md). |
| 4 | Cookiebot | FAIL / missing `[live + code]` | DOCUMENTED `[code]` | Custom React CMP (`src/consent/CookieBanner.tsx`) is used intentionally; documented in `README.md`. |
| 5 | Restoring consent on reload | PARTIAL `[live]` | **FIXED** `[code + e2e]` | `index.html` now reads `spotlight_cookie_consent` synchronously and sets `gtag('consent', 'default', …)` before GTM loads. |
| 6 | Reject after accept | FAIL `[sim]` | **FIXED** `[code + e2e]` | `commit()` in `ConsentContext.tsx` now clears `_ga` / `_ga_*` when analytics is `false` and `_gcl_*` when marketing is `false`. |
| 7 | Withdraw cookie cleanup | PARTIAL `[code]` | **FIXED** `[code + e2e]` | `withdrawConsent()` now clears both `_ga` / `_ga_*` and `_gcl_*`. |
| 8 | Consent Mode type | NOT VERIFIED | DOCUMENTED `[code]` | Advanced Consent Mode v2 (GTM loads regardless of consent; cookieless pings possible while denied) is now documented in `README.md`. |
| 9 | Proof of consent | Gap `[code]` | OPEN (out of scope) | `localStorage` stores `{ analytics, marketing, updatedAt }` without policy version, consent ID, expiry, or server-side record. |
| 10 | Docs vs UI | Minor `[code]` | **FIXED** `[code]` | `README.md` updated to match UI labels (`Accept all`, `Save choices`, `Push test event`, top-bar `Cookie settings`, `Withdraw consent and delete cookies`). |
| 11 | Console / errors | PASS `[live]` | PASS `[live + e2e]` | Zero console/page errors. |
| 12 | Banner design | PASS `[code]` | PASS `[code]` | Equal-weight `Reject all` and `Accept all`, per-category toggles, nothing pre-ticked. |
| 13 | Automated tests & CI | FAIL `[code]` | **FIXED** `[code + e2e]` | Added Playwright suite (`tests/consent.spec.ts`) and GitHub Actions workflow (`.github/workflows/ci.yml`). |

---

## Remaining Manual Steps (Outside the Repo)

1. Add a GA4 Google Tag in GTM (`Initialization – All Pages`) and publish the container ([gtm-ga4-setup.md](gtm-ga4-setup.md)).
2. Capture Tag Assistant, GA4 DebugView, and DevTools cookie/storage screenshots into `docs/evidence/`.
