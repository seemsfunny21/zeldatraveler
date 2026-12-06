# Zelda Traveler

Native Android walking-powered fantasy RPG.

## Locked design
- Hybrid top-down RPG, HD fantasy pixel-art direction.
- Fog of War world map.
- Guided main route with player-selected side paths.
- Hybrid combat: steps, equipment and tactical decisions.
- Greek-first interface.
- Cumulative story progress and a separate daily challenge counter.

## Current implementation
The repository now contains the first native Kotlin + Jetpack Compose application shell, an original procedural overworld-map placeholder, Health Connect step aggregation, local save storage, progression domain models, and unit tests for the core step accounting rules.

## Build
Open this repository as a Gradle project in Android Studio with JDK 17 and Android SDK 35 installed. Sync Gradle, then run the app configuration on an Android device or emulator. Health Connect must be available and granted read-step permission for real step synchronization.

## Important
The map, story, characters, dialogue, artwork and audio are being developed as original content. This project is not affiliated with or endorsed by Nintendo.
