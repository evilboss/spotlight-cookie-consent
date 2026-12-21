<p align="center">
  <img src="docs/banner.png" alt="Spotlight Cookie Consent" width="640" />
</p>

<h1 align="center">Spotlight Cookie Consent</h1>

<p align="center">
  <img src="https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=white&labelColor=0b132b" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white&labelColor=0b132b" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-6-f5b041?logo=vite&logoColor=white&labelColor=0b132b" alt="Vite" />
  <img src="https://img.shields.io/badge/Consent%20Mode-v2-2ecc71?labelColor=0b132b" alt="Consent Mode v2" />
</p>

A self-contained **React + TypeScript + Vite** sandbox for demonstrating **Google Tag Manager (GTM)**, **GA4** and **Google Consent Mode v2**:

> default denied → accept → partial save → reject → withdraw

There are no references to any real client or production project.

## Quick start

```bash
npm install
cp .env.example .env.local   # optional: set your own GTM container ID
npm run dev                  # http://localhost:5173
```

Production build:

```bash
npm run build && npm run preview
```

### Environment

| Variable      | Purpose                                                                       |
| ------------- | ----------------------------------------------------------------------------- |
| `VITE_GTM_ID` | GTM container ID (e.g. `GTM-ABC1234`). If unset or left as `GTM-XXXXXXX`, no GTM script loads and the app runs in **offline demo mode**. A console message explains this. |

Consent Mode, `localStorage` persistence and the `dataLayer` event log all work in offline demo mode. You only need GTM to watch tags actually fire.

## How it works

| File | Responsibility |
| ---- | -------------- |
| `index.html` | Sets up `window.dataLayer` and `gtag()`, calls `gtag('consent','default', …all denied…, wait_for_update: 500)` **before** GTM, then injects GTM only if `VITE_GTM_ID` is set |
| `src/consent/ConsentContext.tsx` | Keeps `{ analytics, marketing }` in `localStorage` under `spotlight_cookie_consent`. Provides `acceptAll`, `rejectAll`, `updateConsent` and `withdrawConsent`. Every change (including the restore on load and withdrawal) sends `gtag('consent','update', …)` and pushes a `cookie_consent_update` event |
| `src/consent/CookieBanner.tsx` | Bottom-right preferences card. When it's closed, a bottom-left **Cookie Settings** button reopens it |
| `src/App.tsx` | Live Consent Inspector (flags, stored JSON, GA cookies, Send Test Event, `dataLayer` log) and the 4-step checklist |

Consent mapping:

| UI toggle   | Consent Mode v2 keys                                  |
| ----------- | ----------------------------------------------------- |
| `analytics` | `analytics_storage`                                   |
| `marketing` | `ad_storage`, `ad_user_data`, `ad_personalization`    |

Pushed event:

```js
{ event: 'cookie_consent_update', consent_analytics, consent_marketing, consent_source: 'spotlight_cookie_consent' }
```

## Connecting GTM Preview / Tag Assistant

1. In GTM, create (or reuse) a **sandbox** web container. Add a **Google Tag** (GA4) with your test Measurement ID, triggered on *Initialization – All Pages*. Built-in consent checks for Google tags handle the rest.
2. Optional: add a **Custom Event** trigger for `cookie_consent_update` and/or `spotlight_demo_event` to show tags firing on demand.
3. Put the container ID in `.env.local` (`VITE_GTM_ID=GTM-…`) and restart `npm run dev`.
4. Click **Preview** in GTM, or go to **https://tagassistant.google.com**, choose *Add domain*, and enter `http://localhost:5173`.
5. In the Tag Assistant window, select an event in the left timeline and open the **Consent** tab to see *On-page Default* and *On-page Update* values.

## Brand assets

All assets come from a single source logo (`public/brand/logo-full.png`).

| File | Size | Use |
| ---- | ---- | --- |
| `public/brand/logo-full.png` / `logo-full-512.png` | 1024² / 512² | Full lockup (mark + wordmark) |
| `public/brand/logo-mark.png` / `logo-mark-128.png` | 1024² / 128² | Icon mark only (app header) |
| `public/favicon.ico`, `favicon-16x16.png`, `favicon-32x32.png`, `favicon-48x48.png` | 16–64 | Browser tab (tight cookie + shield crop) |
| `public/apple-touch-icon.png` | 180² | iOS home screen |
| `public/icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | 192² / 512² | PWA icons via `site.webmanifest` |
| `public/og-image.png` | 1200×630 | Open Graph / Twitter card |
| `docs/banner.png` | 1280×640 | README header / GitHub social preview |

Palette: navy `#0b132b` · slate `#141e3c` · spotlight amber `#f5b041` · grant green `#2ecc71`.

## Verification checklist

Start in an **Incognito** window (or click *Withdraw Consent* first) and keep DevTools → **Application** open on **Local Storage** and **Cookies**.

- [ ] **1. Default denied.** On first load the banner opens by itself. Tag Assistant → Consent shows all four keys as `denied`. The inspector badges are red, `spotlight_cookie_consent` is `null`, and there are no `_ga` cookies.
- [ ] **2. Accept all.** Click **Accept All**. You should see a `gtag(consent · update)` command and a `cookie_consent_update` event with `true/true`. All badges turn green, GA4 tags fire, and `_ga` / `_ga_<id>` cookies appear (requires GTM).
- [ ] **3. Partial save.** Open **Cookie Settings**, turn on Analytics only, and click **Save Selection**. `analytics_storage` should be `granted` and the three `ad_*` keys `denied`.
- [ ] **Reject.** Click **Reject All**. Every key goes back to `denied`, and `localStorage` stores `{ analytics:false, marketing:false }`.
- [ ] **4. Withdraw.** Click **Withdraw Consent**. The `localStorage` key is removed, `_ga` / `_ga_*` cookies are deleted (on the host, its parent domains and path `/`), every key goes back to `denied`, and the banner opens again.
- [ ] **Persistence.** Reload after any saved choice. The banner stays closed, and the saved state is sent again as a `consent update` on load.
- [ ] **Test event.** Click **Send Test Event**. `spotlight_demo_event` with an ISO `timestamp` appears at the top of the log and in Tag Assistant.

> Note: JavaScript can't remove HttpOnly cookies. GA4's `_ga` cookies are not HttpOnly, so withdrawal clears them.
