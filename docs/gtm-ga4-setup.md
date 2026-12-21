# GTM, GA4 & Tag Assistant Setup Guide

This guide covers the GTM container changes and evidence capture that happen outside the repository in Google Tag Manager and Tag Assistant.

## 1. Add a GA4 Google Tag in GTM

1. Open [Google Tag Manager](https://tagmanager.google.com/) and select your container (matching `VITE_GTM_ID` in `.env.local`).
2. Go to **Tags → New**.
3. Name the tag `GA4 - Google Tag`.
4. Under **Tag Configuration**, choose **Google Analytics → Google Tag**.
5. Enter your test GA4 **Measurement ID** (`G-XXXXXXXXXX`).
6. Under **Triggering**, select **Initialization – All Pages**.
   - Google's built-in consent checks automatically read the `gtag('consent', 'default', …)` and `gtag('consent', 'update', …)` signals pushed by this app.
7. *(Optional)* Add a second tag for custom events:
   - **Tag Type:** Google Analytics: GA4 Event
   - **Configuration / Measurement ID:** same `G-XXXXXXXXXX`
   - **Event Name:** `{{Event}}`
   - **Trigger:** Custom Event matching `^(cookie_consent_update|spotlight_demo_event)$`
8. Click **Submit → Publish** (create a new container version, e.g. Version 2) so live `gtm.js` includes the tags.

## 2. Verify in Tag Assistant & GA4 DebugView

1. Ensure `.env.local` has `VITE_GTM_ID=GTM-XXXXXXX` set to your real container ID, then run:
   ```bash
   npm run dev
   ```
2. Open [https://tagassistant.google.com](https://tagassistant.google.com), click **Add domain**, and enter `http://localhost:5173`.
3. In the connected tab, walk through each state while watching Tag Assistant's **Consent** tab and GA4 **Admin → DebugView**:
   - **First visit (default denied):** On `Consent Initialization` / `Initialization`, confirm all four signals (`analytics_storage`, `ad_storage`, `ad_user_data`, `ad_personalization`) are `denied`. Confirm no `_ga` cookies are set.
   - **Accept all:** Click **Accept all**. Confirm `cookie_consent_update` fires, all four signals become `granted`, the GA4 tag fires, `/collect` hits appear in Network / DebugView, and `_ga` / `_ga_<id>` cookies are written.
   - **Reload:** Reload the page. Confirm the very first `Consent` entry (`On-page Default`) already shows `granted` before `Container Loaded` (`gtm.js`) and `DOM Ready` (`gtm.dom`).
   - **Partial save:** Open **Cookie settings**, turn off **Marketing**, and click **Save choices**. Confirm `analytics_storage` stays `granted`, all three `ad_*` signals are `denied`, and any `_gcl_*` cookies are cleared.
   - **Reject all:** Open **Cookie settings** and click **Reject all**. Confirm all four signals are `denied` and `_ga*` / `_gcl_*` cookies are deleted.
   - **Withdraw:** Open **Cookie settings** and click **Withdraw consent and delete cookies**. Confirm `localStorage` (`spotlight_cookie_consent`) is removed, cookies are cleared, and the banner reopens.

## 3. Save Evidence in `docs/evidence/`

Save screenshots from your verification session into `docs/evidence/` so reviewers can inspect them alongside the code:

- `docs/evidence/01-default-denied-tag-assistant.png` — Tag Assistant Consent tab showing all four signals `denied` on Initialization
- `docs/evidence/02-accept-all-ga4-debugview.png` — Tag Assistant showing GA4 tag fired + GA4 DebugView hit
- `docs/evidence/03-reload-synchronous-default.png` — Tag Assistant showing `On-page Default` already `granted` on reload
- `docs/evidence/04-reject-and-withdraw-cookies.png` — DevTools Application → Cookies & Local Storage cleared after Reject / Withdraw
