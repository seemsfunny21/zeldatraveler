# Zelda Traveler — ιστορικές σημειώσεις πρωτοτύπου μάχης και σκηνών

> **Ιστορικό αρχείο:** Περιγράφει παλαιότερο πρωτότυπο και δεν αποτελεί περιγραφή της σημερινής έκδοσης. Το `data/story_scenes_v1.json` έχει αφαιρεθεί. Η ενεργή λίστα κεφαλαίων/αποστολών βρίσκεται στο `data/runtime/quest_index_v2.json` και το βασικό αφηγηματικό κείμενο στο `story/a_link_to_the_past.txt`.

## Ιστορικό πρωτότυπο
- The chronicle layout has a fixed story → screenshot → step gate structure.
- Το αρχικό πρωτότυπο χρησιμοποιούσε το `data/story_scenes_v1.json`· το αρχείο αυτό έχει διαγραφεί και δεν πρέπει να αναδημιουργηθεί ως εξάρτηση.
- Boss encounter cards are data-driven from `data/runtime/battle_system_v1.json`.
- The first two boss victories share a common baseline probability for all players.
- After the introductory phase, probability is reduced for missing hearts and configured optional support items.
- A bottled Fairy can be selected before battle for +5 percentage points; it is consumed only when selected.
- Probability is capped at 95% and floored at 10%.
- A player may defer a boss encounter and continue exploring.
- A loss records a return-to-Link's-House retry state while preserving earlier unlocks and mission completion.
- Battle and preparation state are currently stored in browser localStorage.

## Important boundaries
- The percentage battle system is a Zelda Traveler game layer, not a mechanic in the original SNES game.
- Heart targets and item penalty weights are provisional balancing values, not verified canonical difficulty data.
- The first two boss encounters are treated equally by defeat count, allowing the player's second Pendant dungeon boss to depend on route order.
- Required original boss mechanics/items are not substituted by probability. These entries are listed as encounter context and need their real acquisition gates to be connected.
- Step targets in the first scene sample are temporary UI values; real walking-distance conversion and activity sync are not connected by this commit.
- Το `images/manifest.json` παραμένει βοηθητικό αρχείο καταγραφής/αντιστοίχισης των στιγμιότυπων του Κεφαλαίου 01. Δεν φορτώνεται απευθείας από το runtime.

## Τρέχουσα κατάσταση εικόνων
- Το παλιό σχέδιο φακέλων `images/scenes/`, `images/bosses/`, `images/items/` και `images/locations/` δεν ισχύει πλέον.
- Τα runtime γραφικά του παιχνιδιού βρίσκονται κυρίως στο `assets/`, ενώ το υπάρχον υλικό κεφαλαίου βρίσκεται στο `images/chapter-01/`.
- Δεν δημιουργούμε ξανά φακέλους screenshots ή παλιό manifest χωρίς ξεχωριστή απαίτηση.


## Browser integration API
- `window.ZeldaTraveler.addSteps(n)`: adds steps to the active story scene; unlocks the next scene when its current threshold is met. This is an adapter hook, not a connected Health Connect/Strava sync.
- `window.ZeldaTraveler.setHearts(n)`: records current Link hearts.
- `window.ZeldaTraveler.addFairy()`: records one acquired bottled Fairy (maximum four in this prototype).
- `window.ZeldaTraveler.unlockBossItem(id)`: records an acquired boss-support item by its stable ID.
- `window.ZeldaTraveler.getBattleState()` and `getStorySceneProgress()`: read-only state snapshots for a future Android/activity integration.
