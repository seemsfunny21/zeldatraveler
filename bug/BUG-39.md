# BUG-39 — Activity APK does not retain the remembered Zelda player session

**Status:** MERGED IN BOTH REPOSITORIES — ZELDA DEPLOYED — SUPABASE v10 ACTIVE — SIGNED APK v1.7 PUBLISHED — DEVICE VERIFICATION REQUIRED  
**Reported:** 16/12/2026

## Confirmed architecture

The stable Activity APK is built from the canonical Android repository seemsfunny21/activity (not the Android mirror under seemsfunny21/applications).

The APK already had:
- the seemsfunnyactivity://zelda-connect deep link;
- a one-time Zelda pairing exchange through zelda-account / exchangeZeldaDevicePairCode;
- a separate encrypted Zelda device token;
- an origin-scoped WebView bridge that exposed only that device token;
- manual and scheduled Health Connect step sync to connected destinations.

The missing piece was the Zelda PLAYER SESSION token. The Zelda web app stored it only in its WebView localStorage (remember-device = YES) or sessionStorage (NO). The native APK had no separate encrypted player-session copy to restore if the WebView storage context was unavailable or recreated.

## Changes implemented

### Zelda Traveler — PR #266 (MERGED)
- Startup waits for the native token bridge and uses the returned player token as a fallback after WebView local/session storage.
- The explicit “ΝΑΙ, ΝΑ ΜΕ ΘΥΜΑΤΑΙ” choice saves the player token through the native bridge.
- The explicit “ΟΧΙ, ΜΟΝΟ ΓΙΑ ΑΥΤΗ ΤΗ ΦΟΡΑ” choice clears any native persistent player token and retains session-only behaviour.
- Logout / 401 clears only the player-session token in WebView and native secure storage; the paired Zelda device token remains separate.
- Temporary cloud initialization errors no longer falsely render the account as signed out or erase a valid token.
- Successful manual login returns to Χρονικό.
- Saved player names are available in the login input.
- Failed cloud reset restores the pre-reset snapshot.
- Zelda logout Bearer parsing is corrected.
- New regression tests cover native restore/save/clear, transient outages, manual login, autocomplete and reset rollback.

### Activity APK — PR #13 in seemsfunny21/activity (MERGED)
- Adds a distinct encrypted zelda-player-session-token entry using the existing Android Keystore AES-GCM key.
- Extends the main-frame, trusted-origin WebView message bridge with getSessionTokens, savePlayerToken and clearPlayerToken.
- Does not mix the player token with the Zelda device token or Voltes member token.
- Adds Android contract regression checks.

## Safety

No bulk reset or clearing of app data, browser storage, Health Connect history, Voltes credentials, Zelda device pairing token or game progress occurs. The player-session token is removed only on explicit logout/401 or when the user chooses “ΟΧΙ, ΜΟΝΟ ΓΙΑ ΑΥΤΗ ΤΗ ΦΟΡΑ”; it is persisted natively only when the user chooses “ΝΑΙ, ΝΑ ΜΕ ΘΥΜΑΤΑΙ”.

## Validation / closure criteria

1. Zelda Traveler PR #266 merged as 1cceaaad560c355e255716e3f18c9ed6e1bdb09a; Pages deployment run 49900311157 succeeded.
2. Activity PR #13 merged as 6a95593f853d7d7d43b33d2bed3aa7fc003e7caa; web and Android CI passed on run 49900216137.
3. Supabase zelda-account Edge Function deployed as active version 10; source read-back confirms the corrected Bearer parser.
4. Stable signed Activity APK v1.7 was built, signed and published successfully in [workflow 49900620645](https://github.com/seemsfunny21/applications/actions/runs/49900620645). Verified package versionCode 17, APK signature and Health Connect permissions. [Install/update activity.apk](https://github.com/seemsfunny21/applications/releases/download/latest/activity.apk).
5. On the phone, choose “ΝΑΙ, ΝΑ ΜΕ ΘΥΜΑΤΑΙ”, force-close Activity, reopen Zelda and confirm the same player is recognized without another login.
6. Choose “ΟΧΙ, ΜΟΝΟ ΓΙΑ ΑΥΤΗ ΤΗ ΦΟΡΑ” in a separate test and confirm it does not persist the player session after closing.
7. Confirm logout removes the remembered player session but leaves the separate Zelda device pairing available for step sync.
8. Confirm Zelda and Voltes daily step sync continue independently.
9. Only then mark CLOSED. CI does not replace the real-device check.
