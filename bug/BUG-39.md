# BUG-39 — Activity APK does not retain the remembered Zelda player session

**Status:** IMPLEMENTED IN TWO FIX BRANCHES — CI PENDING — ANDROID DEVICE VERIFICATION REQUIRED  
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

### Zelda Traveler — PR #266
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

### Activity APK — PR #13 in seemsfunny21/activity
- Adds a distinct encrypted zelda-player-session-token entry using the existing Android Keystore AES-GCM key.
- Extends the main-frame, trusted-origin WebView message bridge with getSessionTokens, savePlayerToken and clearPlayerToken.
- Does not mix the player token with the Zelda device token or Voltes member token.
- Adds Android contract regression checks.

## Safety

No existing app data, browser storage, Health Connect history, Voltes credentials, Zelda device pairing token or game progress is cleared. The player token is persisted natively only when the user explicitly chooses “ΝΑΙ, ΝΑ ΜΕ ΘΥΜΑΤΑΙ”.

## Validation / closure criteria

1. Zelda Traveler PR #266 CI passes.
2. Activity PR #13 web and Android build checks pass.
3. After merge, rebuild and publish the stable signed APK from the canonical activity repository.
4. On the phone, choose “ΝΑΙ, ΝΑ ΜΕ ΘΥΜΑΤΑΙ”, force-close Activity, reopen Zelda and confirm the same player is recognized without another login.
5. Choose “ΟΧΙ, ΜΟΝΟ ΓΙΑ ΑΥΤΗ ΤΗ ΦΟΡΑ” in a separate test and confirm it does not persist the player session after closing.
6. Confirm logout removes the remembered player session but leaves the separate Zelda device pairing available for step sync.
7. Confirm Zelda and Voltes daily step sync continue independently.
8. Only then mark CLOSED. CI does not replace the real-device check.
