# Zelda Traveler — Native Android foundation

This Kotlin + Jetpack Compose Android implementation follows the starter-project structure stored at myphotos/ZeldaTraveler-template.zip. It is isolated from the existing Godot/Web application while the native interface and step-data bridge are validated.

## Included in this first native milestone
- Native Compose application shell and four primary tabs: Map, Items, Quests and Dialogues.
- Dark forest / antique-gold visual system for portrait Android screens.
- Health Connect read-steps permission flow and today's aggregated step count.
- Android API 26 minimum and Java 17 toolchain.

## Not yet integrated
This is a native foundation, not a finished game port. The coordinate-accurate overworld, approved map/item art, Link movement, game-state/save migration, chapter/quest data and full narrative still need to be connected to the existing game data and tested. No Nintendo ROM or extracted copyrighted assets are packaged.

## Build
From this directory, with Android SDK and Java 17 installed:

    gradle assembleDebug

The debug variant uses Android's standard debug signing key and does not require repository secrets. GitHub Actions always builds and uploads this debug APK. A release APK is built and uploaded only when all four permanent signing secrets are configured (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`). Incomplete release-signing configuration fails explicitly; no temporary key is used for a release build.

APK output:

    app/build/outputs/apk/debug/app-debug.apk
