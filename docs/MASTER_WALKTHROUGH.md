# Master Walkthrough — SNES 1991

## Scope and evidence status

This is the canonical chapter skeleton and completion inventory for the original SNES edition. It is not yet a room-by-room verified route. The data file `data/campaign_v1.json` is the machine-readable source used by the game.

### Cross-check references

- Zelda Central's 100% checklist enumerates 24 Heart Pieces, 4 Bottles, 4 magic/medallion entries, 8 equipment upgrades, 3 Pendants, 7 Crystals, 5 story milestones, 5 side quests/minigames, 11 Heart Containers and 22 permanent items.
- Zelda Dungeon's walkthrough gives the 13-chapter story order: Zelda's Rescue, Eastern Palace, Desert Palace, Tower of Hera, Hyrule Castle Tower, Dark Palace, Swamp Palace, Skull Woods, Gargoyle's Domain/Thieves' Town, Ice Palace, Misery Mire, Turtle Rock and Ganon's Tower.
- ZeldaCollection's SNES guide independently lists the same 13 story chapters.
- Mt. Wildwood's SNES collectible index cross-checks the 24 Pieces of Heart, 11 Heart Containers, 4 Bottles, 3 Pendants and 7 Crystals.

## Canonical story sequence

1. Hyrule Castle — rescue Zelda and escort her to the Sanctuary.
2. Eastern Palace — Pendant of Courage; Armos Knights.
3. Desert Palace — Pendant of Power; Lanmolas.
4. Tower of Hera — Pendant of Wisdom; Moldorm.
5. Master Sword and Hyrule Castle Tower — pull the Master Sword and defeat Agahnim.
6. Palace of Darkness — Crystal 1; Helmasaur King.
7. Swamp Palace — Crystal 2; Arrghus.
8. Skull Woods — Crystal 3; Mothula.
9. Thieves' Town / Gargoyle's Domain — Crystal 4; Blind.
10. Ice Palace — Crystal 5; Kholdstare.
11. Misery Mire — Crystal 6; Vitreous.
12. Turtle Rock — Crystal 7; Trinexx.
13. Ganon's Tower and Pyramid of Power — second Agahnim encounter and Ganon.

The order of the three Light World Pendants is not fully linear: the Pendant of Courage is required first, while Power and Wisdom can be obtained in either order. The game chapter sequence currently presents Desert Palace before Tower of Hera as the recommended route, not as a hard dependency.

## Completion inventory

The campaign dataset tracks:
- 24 Pieces of Heart (six additional Heart Containers).
- 11 full Heart Containers (one after the Zelda rescue and one from each of the ten major dungeon bosses).
- 4 Bottles.
- 3 Pendants and 7 Crystals.
- 3 Medallions plus the Mad Batter Half-Magic upgrade.
- 8 equipment upgrades.
- 22 permanent inventory items.
- Maximum health (20 hearts), maximum Bomb capacity (50) and Arrow capacity (70).
- 5 named side quests/minigames.
- 5 major story milestones.

## Step pacing

The initial chapter step weights total 300,000 steps at the neutral 10,000-step daily baseline, for a roughly 30-day step adventure. They are not distances or step counts from the SNES game. They will be personalized from a rolling seven-day activity average, recalculated once per local day, and never applied retroactively to completed chapters.

## Verification still required before claiming full 100%

- Room-by-room route and door/room sequence for all 13 chapters and all 57 dungeon floors.
- Dungeon maps, compasses, Big Keys, small keys, chest contents and required item gates.
- Full optional cave/overworld secrets, capacity upgrades, fairy fountains, rupee chests, enemy/boss encounter details and any version-specific edge cases.
- Complete NPC and scene sequence, with original text written independently unless licensed.
- Coordinates and connectivity for both world maps.
- Android step-source integration and real-device validation.
- Full playthrough regression against the original SNES edition.

## Copyright and assets

No ROM, extracted sprites, screenshots, music or verbatim Nintendo dialogue are included. The app accepts licensed or user-authorized assets and independently authored text/artwork only.


## First playable Light World dungeon routes

The first three dungeons are represented as step-gated room stages in `data/dungeons_v1.json`. Stage order and puzzle/item dependencies were cross-checked against SNES walkthroughs from Thonky and Zelda Dungeon. These are original Greek summaries, not copied dialogue or Nintendo assets.

- Eastern Palace: switch gate, rolling-ball corridor, map, compass, small key, Big Key, Bow chest, Eyegore key route, upper-floor switches, Armos Knights. Optional rupee/fairy detours are listed separately.
- Desert Palace: map, first small key, compass, Big Key, Power Glove chest, optional exterior Heart Piece, later small keys, four torches, Lanmolas.
- Tower of Hera: first key, map, flying tiles and Big Key, compass/star-switch route, Moon Pearl chest, final ascent, Moldorm.

Prerequisite timing: Book of Mudora is granted when the Desert Palace chapter becomes active; Magic Mirror is granted when Tower of Hera becomes active. Eastern Palace grants Bow and Pegasus Boots after completion. Desert Palace grants Power Glove. Tower of Hera grants Moon Pearl and the third Pendant.
