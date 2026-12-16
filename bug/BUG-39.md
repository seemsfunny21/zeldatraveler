# BUG-39 — Activity APK Zelda pairing, account persistence and landing

**Status:** IMPLEMENTED ON FIX BRANCH — AUTOMATED VALIDATION PENDING — ANDROID DEVICE VERIFICATION REQUIRED  
**Reported:** 16/12/2026

## Confirmed root cause

The Zelda web app creates a one-time pairing code through the existing zelda-account endpoint and opens:

seemsfunnyactivity://zelda-connect?code=...

The Android APK did not register the zelda-connect URI host. Its only connect handler exchanged codes with member-accounts using the Voltes action exchangeActivityPairCode, which is a different account/session system. The Zelda backend already implements exchangeZeldaDevicePairCode and returns a dedicated zeldaDeviceToken; the APK was simply not calling it.

The APK is a native Kotlin application, not a Zelda WebView. Therefore Chrome localStorage/sessionStorage cannot be assumed to be shared with it. Zelda player tokens and the APK's Voltes member token must remain separate credentials.

## Changes on this branch

- Android manifest registers the exact seemsfunnyactivity://zelda-connect deep link.
- APK exchanges the one-time code with zelda-account / exchangeZeldaDevicePairCode.
- The returned Zelda device token is stored separately using Android Keystore-backed SecureTokenStore; it does not overwrite the Voltes member token.
- APK submits Health Connect daily totals through zeldaDeviceSync and the existing Zelda backend.
- Manual sync and scheduled background sync include Zelda when a Zelda device token is present.
- Zelda login preserves a valid token when cloud initialization temporarily fails; only an explicit 401 clears it.
- Successful manual login now lands in Χρονικό, matching startup login.
- The visible login-name field uses the saved-player datalist.
- Failed progress reset restores the pre-reset snapshot instead of leaving an unsaved local reset.
- Fixed the Bearer-token parsing in Zelda logout so the server session can actually be revoked.

## Safety constraints

- No browser storage, APK data, saved tokens, account sessions, Health Connect history or game progress is cleared by these changes.
- The Voltes and Zelda credentials remain isolated.
- A paired device token is not treated as a player login and cannot access campaign state.

## Validation / closure criteria

1. Zelda unit/regression suite passes, including the new account/session/reset assertions.
2. Android Gradle build passes.
3. Pairing from the Zelda account menu opens the APK and reports the linked Zelda player.
4. Force-close/reopen the APK and confirm the encrypted Zelda device token persists.
5. Sync Health Connect and verify the same daily totals appear in the correct Zelda account without duplicate credit.
6. Confirm the existing Voltes pairing and sync still work independently.
7. Confirm a temporary cloud outage does not sign the player out, successful manual login opens Χρονικό, and failed reset restores the previous game state.
8. Merge and deploy both repositories only after CI passes; real-device checks remain explicitly separate from CI.
