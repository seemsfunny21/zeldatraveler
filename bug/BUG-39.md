# BUG-39 — Activity WebView opens Zelda in Settings instead of Chronicle

**Status:** ROOT CAUSE CANDIDATE IDENTIFIED — implementation pending  
**Reported:** 16/12/2026

## User-observed behaviour
When the user opens Activity.apk and then opens Zelda, Zelda lands in Ρυθμίσεις → Εμφάνιση και άνεση ανάγνωσης instead of Χρονικό.

## Relevant implementation
- `js/account/account-sync.js` stores the Zelda player token in `localStorage` (`zeldaTravelerPlayerTokenV1`) or `sessionStorage` (`zeldaTravelerSessionTokenV1`).
- `getZeldaPlayerToken()` reads only those browser-origin storage locations.
- `presentZeldaAuthGate()` explicitly navigates to `[data-tab="settings"]` whenever the player token is missing or cannot be verified.
- A successfully authenticated player is explicitly navigated to `[data-tab="chronicle"]`.
- Android Chrome and an Android WebView have separate storage contexts by default; their localStorage/sessionStorage are not automatically shared.

## Likely cause
The Zelda instance launched in the Activity WebView does not see the player token stored in Chrome (or vice versa), so the existing authentication gate routes to Settings. This is consistent with the reported behaviour but must be verified with runtime diagnostics before changing authentication.

## Expected
Opening Zelda from either supported environment should recognize the same authenticated player through a secure, explicit account-session handoff and land in the Chronicle. A paired device token alone must not be treated as a player login.

## Investigation / safety constraints
- Trace token availability and auth result separately in Chrome and Activity WebView without logging token values or credentials.
- Inspect Activity native bridge and app-to-WebView session handoff.
- Do not weaken the authentication gate or treat a device-pair token as a player login.
- Do not clear storage, cookies, app data, or game progress.
- Preserve cloud saves and existing account sessions.

## Closure criteria
Reproduce both launch orders (Chrome → Activity and Activity → Chrome), confirm account recognition in both contexts, verify Chronicle landing for authenticated users and safe account prompt for unauthenticated users, pass automated tests, merge, and deploy.
