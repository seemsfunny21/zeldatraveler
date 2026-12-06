# Android build and Health Connect

The Android export uses Godot 4.3 and the native Health Connect bridge in `android/health_connect_plugin`. The bridge reads today's aggregated `StepsRecord.COUNT_TOTAL` only after the user grants the Health Connect read-steps permission. It does not collect location, heart rate or other health records.

## Build
The GitHub Actions workflow `.github/workflows/android.yml` builds the Android library, downloads the Godot 4.3 export templates, installs the Android Gradle build template with Godot’s command-line installer, exports an arm64 debug APK, and uploads it as `zeldatraveler-android-debug`.

The export preset is `Android`. Package ID: `com.seemsfunny21.zeldatraveler`. Minimum Android version: API 26.

## First launch
1. Install the APK.
2. Tap **ΣΥΓΧΡΟΝΙΣΜΟΣ ΒΗΜΑΤΩΝ**.
3. Grant Health Connect permission to read steps.
4. Tap the sync button again to import today's total.
5. Repeat to refresh today's cumulative total. Only the positive difference since the previous sync is added.

Health Connect must be installed/enabled. On Android 14 and newer it is normally part of the system; older supported devices may need the Health Connect app installed separately.

## Remaining verification
A successful GitHub APK export is not the same as a verified install on a physical phone. Installation, permission presentation, Health Connect data availability and battery/background behavior still require a real-device test. Step reading is foreground/manual-refresh; it does not yet run an automatic background sync.

The game content is not yet a complete 100% recreation. Only the first three Light World dungeons have step-gated stage routes; remaining dungeons, accurate overworld maps, character movement, battles and full scene content remain to be built and tested.
