# A Link to the Past — Step Adventure

Godot 4.3 Android-first step adventure prototype based on the SNES (1991) campaign structure.

## Android build and step integration
- Native Android Health Connect bridge reads today's aggregated step total after explicit user permission.
- Daily totals are imported as cumulative values using a stable source key; repeated syncs only add positive deltas and cannot double-count the same steps.
- The adaptive pacing system uses a seven-day rolling average, recalculated once per local day with a maximum 10% daily adjustment.
- Android APK builds are produced by `.github/workflows/android.yml` and uploaded as the `zeldatraveler-android-debug` workflow artifact.
- Minimum Android version for the Health Connect bridge: Android 8 (API 26). Health Connect must be available on the device.

## Implemented content
- Five sections: Map, Items, Main Quests, Side Quests and Dialogues.
- 13 canonical story chapter outline and 100% collectible checklist.
- Step-gated room-stage routes for Eastern Palace, Desert Palace and Tower of Hera (26 route checkpoints).
- Save persistence, chapter rewards, overflow handling and adaptive future quest requirements.
- Portrait-oriented, touch-sized Android UI.

## Known scope still incomplete
This is **not yet the complete 100% game**. The first three Light World dungeons have summarized stage routes, but the remaining dungeons, room-by-room verified routes, coordinate-accurate Light/Dark World maps, animated Link movement, hybrid combat, full NPC scene/dialogue flow and the full 30-day campaign still need implementation and regression testing against the SNES release. The current 13-chapter story outline and checklist are not a substitute for that work.

No Nintendo ROM, extracted sprites, screenshots, music or verbatim dialogue are included. Only licensed/user-authorized or original assets may be packaged.

## Run locally
Open `project.godot` in Godot 4.3. For Android export, build the Health Connect Android library and use the Android export preset. See [docs/ANDROID_BUILD.md](docs/ANDROID_BUILD.md).
