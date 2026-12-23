# The Legend of Zelda: A Link to the Past (SNES, 1991)
# Zelda Traveler — Canonical Game Reference & 100% Completion Specification

**Document purpose:** authoritative content reference for reproducing the original SNES game in Zelda Traveler.
**Reference edition:** original North American / international Super Nintendo release (1991). Regional text differences are not gameplay variants.
**Canon policy:** this document describes the original game. It does not add quests, characters, items, dialogue, currencies, shops, combat rules, boss probabilities, levels, equipment statistics, or story events that are not in the SNES game.
**Status:** canonical campaign outline and completion inventory consolidated; detailed room-by-room verification remains an explicit production task. This document must not be interpreted as proof that every room, chest, NPC interaction, enemy placement, or secret has already been audited.

---

## 0. Critical rules: what is and is not canon

1. The source game is **The Legend of Zelda: A Link to the Past for Super Nintendo**, released in 1991.
2. The original game is an action-adventure game, not a 30-day walking RPG. It has no real-world step counter, daily step target, 300,000-step campaign, adaptive step difficulty, player levels, boss win percentages, stamina system, or step-priced travel.
3. The original game does not assign real-world walking distances between locations. Therefore **no number of real-world steps can truthfully be labelled a canonical distance**. The project will add a separate walking-distance adapter only after the canonical map graph and content are complete. This adapter may map real walking distance to verified in-game routes, but its conversion values remain application settings, never SNES canon.
4. The original game does not use a player-created quest board. Main progression is driven by the story, item prerequisites, dungeon completion, and the world state.
5. The original game has no generic Rupee shop economy for swords, armour, potions, or capacity upgrades beyond the actual shops, services, prices, and upgrade interactions described in the game.
6. No new Zelda-themed equipment or invented upgrade tiers may be added. Use only items, upgrades, characters, locations, enemies, and events present in the SNES release.
7. Do not copy Nintendo dialogue, music, ROM data, or extracted sprites into the project unless the project has the required rights. Write independent summaries and use licensed, user-authorized, or original assets.
8. When a detail has not yet been verified against the SNES game, mark it **UNVERIFIED**. Do not fill gaps with plausible-sounding guesses.

## 1. Game premise and narrative

The kingdom of Hyrule is threatened by the wizard Agahnim. Princess Zelda reaches out telepathically for help. Link leaves his home during a storm, follows the route into Hyrule Castle, encounters his uncle, and becomes involved in the struggle over the descendants of the Seven Sages and the seal on the Sacred Realm.

The adventure begins in the **Light World**. Link rescues Zelda and takes her to the Sanctuary. He then obtains the three Pendants, claims the Master Sword, and confronts Agahnim in Hyrule Castle Tower. Agahnim sends Link to the **Dark World**, the corrupted Sacred Realm where Ganon's power has spread. Link rescues the seven Maidens by completing seven Dark World dungeons, then climbs Ganon's Tower, defeats Agahnim again, and confronts Ganon at the Pyramid of Power.

The two worlds occupy corresponding positions. The Magic Mirror and the world portals/warp points are important to navigating between them. The Moon Pearl prevents Link from being transformed when entering the Dark World.

## 2. Canonical story sequence

The recommended walkthrough order below follows the common SNES route. The three Light World Pendants are not all strictly linear: after the Eastern Palace, the Desert Palace and Tower of Hera can be completed in either order, provided their item and access requirements are met.

| Order | Story chapter / dungeon | Main objective | Boss / conclusion |
|---:|---|---|---|
| 1 | Hyrule Castle and Sanctuary | Rescue Zelda, find the uncle's equipment, escape the castle and escort Zelda to the Sanctuary | Ball and Chain Trooper is a castle miniboss encounter; Zelda is safe at the Sanctuary |
| 2 | Eastern Palace | Obtain the Bow and the Pendant of Courage | Armos Knights |
| 3 | Desert Palace | Use the Book of Mudora to enter; obtain the Power Glove and Pendant of Power | Lanmolas |
| 4 | Tower of Hera | Ascend Death Mountain; obtain the Moon Pearl and Pendant of Wisdom | Moldorm |
| 5 | Lost Woods / Master Sword / Hyrule Castle Tower | With all three Pendants, claim the Master Sword and confront Agahnim | Agahnim |
| 6 | Palace of Darkness | Enter the Dark World and rescue the first Maiden | Helmasaur King; Crystal 1 |
| 7 | Swamp Palace | Drain the floodgate in the Light World and use the water-filled route to enter | Arrghus; Crystal 2 |
| 8 | Skull Woods | Explore the separated forest dungeon sections and obtain the Fire Rod | Mothula; Crystal 3 |
| 9 | Thieves' Town (Gargoyle's Domain) | Explore the Village of Outcasts dungeon and uncover the captive's identity | Blind; Crystal 4 |
| 10 | Ice Palace | Enter the frozen dungeon and use fire-based attacks where required | Kholdstare; Crystal 5 |
| 11 | Misery Mire | Use the Ether Medallion to open the dungeon | Vitreous; Crystal 6 |
| 12 | Turtle Rock | Use the Quake Medallion to open the dungeon; navigate its multi-floor passages | Trinexx; Crystal 7 |
| 13 | Ganon's Tower / Pyramid of Power | Use the seven Crystals to enter, defeat Agahnim again, then pursue Ganon | Agahnim (second encounter), then Ganon |

### 2.1 Important progression dependencies

- Zelda must be rescued from Hyrule Castle and escorted to the Sanctuary.
- The Eastern Palace is the first Pendant dungeon and provides the Bow.
- The Book of Mudora is required to read the Desert Palace entrance inscription.
- The Power Glove is required for lifting heavier rocks and accessing parts of Death Mountain.
- The Magic Mirror is obtained from the Old Man on Death Mountain and enables return to the Light World at designated locations.
- The Moon Pearl is found in the Tower of Hera and prevents the Dark World transformation.
- All three Pendants are required to claim the Master Sword.
- The Master Sword is required to progress through the Agahnim story confrontation.
- The seven Crystals are required to open Ganon's Tower.
- Silver Arrows are the required finishing weapon against Ganon in the final battle; the player must first expose/stun him with the sword as required by the encounter.

## 3. World map — canonical geography

### 3.1 Map structure

The SNES overworld consists of two corresponding worlds, each arranged as an **8 × 8 screen grid**. The Dark World occupies the same grid positions as the Light World. A world transition therefore changes the world layer at the corresponding map position; it does not create an unrelated second geography.

The implementation must use a coordinate-accurate map derived from the SNES screen layout. A decorative map with approximate compass directions is not sufficient for a 100% recreation. Every door, cave opening, hole, dungeon entrance, portal/warp point, shop, collectible, NPC, and relevant item location must be represented as a separate, verified map feature.

### 3.2 Light World regions

The researched SNES region index identifies these named areas:

- Lost Woods
- House of Lumberjacks
- Death Mountain
- Waterfall of Wishing
- Kakariko Village
- Sanctuary
- Hyrule Castle
- Magic Shop
- Eastern Palace
- Link's House
- Desert of Mystery
- Lake Hylia

Key landmarks and their gameplay roles:

- **Link's House:** Link's home and opening location.
- **Hyrule Castle:** opening rescue route and later access to the castle tower.
- **Sanctuary:** Zelda's destination after the castle escape; a Heart Container is obtained after the rescue sequence.
- **Kakariko Village:** major settlement containing NPCs, houses, shops, caves, minigames, and collectibles.
- **Lost Woods:** location of the Master Sword pedestal and hidden collectibles.
- **Death Mountain:** mountain paths, caves, the Old Man, the Magic Mirror sequence, and the Tower of Hera.
- **Eastern Palace:** first Pendant dungeon.
- **Desert of Mystery:** Book of Mudora gate, Desert Palace, caves and Heart Pieces.
- **Lake Hylia:** water routes, island access, caves and the floodgate/swamp progression.
- **Waterfall of Wishing / Zora's Domain:** Zora area, Flippers access and the upgrade waterfall.
- **Magic Shop:** Witch-related item services and the mushroom/powder sequence.

### 3.3 Dark World regions

The researched SNES region index identifies:

- Skeleton Forest
- Dark World Death Mountain
- Lake of Ill Omen
- Village of Outcasts
- Pyramid
- Palace of Darkness
- Bomb Shop
- Misery Mire
- Swamp of Evil
- Ice Lake

Key landmarks and their gameplay roles:

- **Pyramid of Power:** central story landmark and Ganon's final arena area.
- **Village of Outcasts:** Dark World counterpart of the Kakariko area; contains Thieves' Town and several optional activities.
- **Skeleton Forest / Skull Woods:** forest dungeon with multiple surface entrances and underground sections.
- **Palace of Darkness:** first Crystal dungeon.
- **Swamp of Evil / Misery Mire:** sixth Crystal dungeon region.
- **Ice Lake:** Ice Palace region.
- **Dark World Death Mountain:** Turtle Rock and access to Ganon's Tower.
- **Bomb Shop:** source of the Super Bomb needed for the late-game sword upgrade route.
- **Lake of Ill Omen:** area associated with the Quake Medallion sequence.

### 3.4 Map implementation requirements

For every map feature, the content database must eventually record:

- Stable feature ID.
- Canonical in-game name.
- World layer (Light or Dark).
- Exact 8 × 8 screen coordinate and within-screen position, measured from a verified SNES map.
- Feature type: entrance, exit, cave, hole, dungeon, portal, warp, shop, NPC, chest, collectible, item, boss, or other.
- Entry requirements, if any.
- Destination feature ID for doors, caves, holes and transitions.
- Whether the feature is available from the beginning or appears only after a story event.
- Source/verification note.

**No real-world step distance is included.** The SNES does not define such distances. If the application later uses a step counter, that conversion must be specified separately and must never be represented as an original game measurement.

## 4. Dungeons — campaign reference

The SNES campaign has 13 major story chapters in the standard walkthrough sequence: the opening castle rescue, three Pendant dungeons, Hyrule Castle Tower, seven Crystal dungeons, and Ganon's Tower. A room-by-room audit must use the actual dungeon maps and floor layouts; the summary below is not a substitute for that audit.

### 4.1 Hyrule Castle — Zelda's rescue

**Purpose:** opening story sequence.

Main route:
1. Leave Link's House during the storm and reach Hyrule Castle.
2. Enter the castle and find Link's uncle.
3. Receive the Fighter's Sword and Fighter's Shield through the opening sequence.
4. Navigate the castle rooms and reach Zelda's cell.
5. Rescue Zelda.
6. Use the castle's underground route and escape.
7. Reach the Sanctuary and complete the escort.

Important details:
- The Lantern is an early essential item for dark rooms.
- The Ball and Chain Trooper is an early combat encounter.
- Zelda is escorted, not treated as an inventory item.
- The Sanctuary Heart Container is a story reward after Zelda is safely delivered.

### 4.2 Eastern Palace — Pendant of Courage

**Boss:** Armos Knights.  
**Major item:** Bow.  
**Reward:** Pendant of Courage and the dungeon Heart Container.

Route elements to verify against the SNES dungeon map:
- Entry switch and initial locked route.
- Rolling-ball corridor.
- East and west branches.
- Dungeon Map and Compass.
- Small Key locations and locked doors.
- Big Key route.
- Big Chest containing the Bow.
- Upper-floor route and Eyegore encounters.
- Boss approach and Armos Knights chamber.

Boss rule: the Armos Knights are vulnerable to the Bow. The final exposed/remaining knight changes its movement pattern. The encounter must use the original SNES behavior, not a percentage-based RPG roll.

### 4.3 Desert Palace — Pendant of Power

**Boss:** Lanmolas.  
**Major item:** Power Glove.  
**Reward:** Pendant of Power and the dungeon Heart Container.

Prerequisite: Book of Mudora, obtained in the Light World library sequence in Kakariko Village, is used to read the entrance inscription.

Route elements:
- Desert approach and entrance inscription.
- Dungeon Map and Compass.
- Small Keys and locked doors.
- Big Key and Big Chest.
- Power Glove.
- Exterior/side route and return entrances.
- Upper rooms and torch sequence.
- Lanmolas chamber.

Boss rule: observe the ground disturbance before each Lanmola emerges; strike the exposed enemy and avoid the rock projectiles. Preserve the three-enemy encounter and its original behavior.

### 4.4 Tower of Hera — Pendant of Wisdom

**Boss:** Moldorm.  
**Major item:** Moon Pearl.  
**Reward:** Pendant of Wisdom and the dungeon Heart Container.

Prerequisite: reach Death Mountain, complete the Old Man sequence and obtain the Magic Mirror as required for the route.

Route elements:
- Tower entrance and Crystal Switch.
- Lower-floor key route.
- Dungeon Map and Compass.
- Flying tile room.
- Big Key and Big Chest route.
- Star-switch / hole layout changes.
- Moon Pearl chest.
- Upper-floor ascent and Moldorm arena.

Boss rule: strike Moldorm's exposed tail. The arena edge is dangerous because falling sends Link down and requires returning to the boss. The original movement and collision behavior must be retained.

### 4.5 Hyrule Castle Tower — Agahnim

Prerequisite: all three Pendants and the Master Sword.

Route elements:
- Return to Hyrule Castle after claiming the Master Sword.
- Enter the tower and ascend through the guard rooms.
- Find the route to Agahnim.
- Defeat Agahnim using the original energy-projectile reflection mechanic.

Boss rule: reflect Agahnim's energy attacks with the sword; do not replace this with a probability calculation or generic damage exchange.

### 4.6 Palace of Darkness — Crystal 1

**Boss:** Helmasaur King.  
**Major item:** Magic Hammer.  
**Reward:** Crystal 1 and Heart Container.

Route elements to verify:
- Dark World entry and Moon Pearl prerequisite.
- Palace exterior and multiple entrances.
- Key routes, locked doors and chest order.
- Big Key and Big Chest route.
- Hammer acquisition.
- Helmasaur King chamber and boss-specific shield/armor mechanic.

Boss rule: remove the protective mask using the required weapon, then attack the exposed weak point with the appropriate weapon. The boss's original phases and damage rules must be preserved.

### 4.7 Swamp Palace — Crystal 2

**Boss:** Arrghus.  
**Major item:** Hookshot.  
**Reward:** Crystal 2 and Heart Container.

Prerequisite: activate the Light World floodgate/water route, then use the Magic Mirror/world transition as required to access the Dark World swamp entrance.

Route elements:
- Water/floodgate state.
- Dungeon water level and water-channel navigation.
- Small Keys, Big Key and Big Chest.
- Hookshot acquisition.
- Arrghus chamber.

Boss rule: pull the Arrgi away from Arrghus with the Hookshot and defeat them; then attack Arrghus when exposed. Retain the original movement and attack sequence.

### 4.8 Skull Woods — Crystal 3

**Boss:** Mothula.  
**Major item:** Fire Rod.  
**Reward:** Crystal 3 and Heart Container.

Route elements:
- Several surface entrances and separated underground sections.
- Correct sequence of skull entrances and underground passages.
- Small Keys, Big Key and Big Chest.
- Fire Rod.
- Moving floor, spikes and other dungeon hazards.
- Mothula chamber.

Boss rule: Mothula moves over a damaging moving floor and uses projectiles. The Fire Rod is the intended effective weapon. Preserve the SNES arena and hazard behavior.

### 4.9 Thieves' Town / Gargoyle's Domain — Crystal 4

**Boss:** Blind.  
**Reward:** Crystal 4 and Heart Container.

Route elements:
- Village of Outcasts access.
- Dungeon entrance beneath/at the gargoyle structure.
- Key and Big Key route.
- Captive found in the dungeon and escort through the rooms.
- Reveal of the captive's true identity in the boss encounter.
- Blind's boss chamber.

Boss rule: preserve the reveal and the original multi-stage head attack. Do not invent a separate escort quest or a new character arc.

### 4.10 Ice Palace — Crystal 5

**Boss:** Kholdstare.  
**Reward:** Crystal 5 and Heart Container.

Route elements:
- Ice Lake access and dungeon entrance.
- Slippery floor and falling-floor passages.
- Blue/Red block and switch puzzles.
- Small Keys, Big Key and Big Chest.
- Blue Mail in the Big Chest.
- Route to the boss and Kholdstare.

Boss rule: use the Fire Rod or Bombos as appropriate to the original SNES encounter to break the ice shell, then attack the exposed form while avoiding the falling ice. Verify exact attack timing and damage against the SNES game.

### 4.11 Misery Mire — Crystal 6

**Boss:** Vitreous.  
**Major item:** Cane of Somaria.  
**Reward:** Crystal 6 and Heart Container.

Prerequisite: obtain and use the Ether Medallion at the Mire entrance.

Route elements:
- Mire entrance and medallion gate.
- Dungeon Map, Compass, keys and switch routes.
- Cane of Somaria in the Big Chest.
- Block-created platforms and switch puzzles.
- Vitreous chamber.

Boss rule: defeat the smaller eyes while avoiding the electrical attacks, then attack the large eye. Preserve the original boss behavior.

### 4.12 Turtle Rock — Crystal 7

**Boss:** Trinexx.  
**Major item:** Mirror Shield.  
**Reward:** Crystal 7 and Heart Container.

Prerequisite: obtain and use the Quake Medallion at Turtle Rock's entrance; reach the Dark World Death Mountain route.

Route elements:
- Turtle Rock exterior and entrance.
- Multi-floor route, pipes and room connections.
- Cane of Somaria blocks/platforms where required.
- Small Keys, Big Key and Big Chest.
- Mirror Shield in the Big Chest.
- Fire and ice head mechanics in Trinexx's chamber.

Boss rule: use the appropriate elemental rod against the matching head, then attack the exposed central body. Preserve the original elemental sequence and attack windows.

### 4.13 Ganon's Tower and Pyramid of Power

**Boss sequence:** Agahnim (second encounter), then Ganon.

Prerequisite: all seven Crystals.

Route elements:
- Open Ganon's Tower with the seven Crystals.
- Complete the tower's multi-floor rooms, switches, keys, Big Key and boss rematches.
- Defeat Agahnim for the second time.
- Follow the story route to the Pyramid of Power.
- Fight Ganon.
- Use the Silver Arrows as the required finishing weapon after exposing/stunning Ganon with the sword.
- Reach the Triforce and complete the ending.

The tower's exact room order, chest contents, enemy rematches, and floor transitions must be transcribed from the SNES map and verified. Do not replace these with generic combat stages.

## 5. Complete 100% inventory and collectible checklist

The following totals are a practical checklist baseline for the SNES edition. A 100% run must track each unique collectible and its acquisition state, not just a section counter.

### 5.1 Pieces of Heart — 24 total

Four Pieces of Heart combine into one Heart Container. The 24 pieces therefore provide six Heart Containers.

| # | Location / collectible description |
|---:|---|
| 1 | Hidden hole in the Lost Woods |
| 2 | Well in Kakariko Village |
| 3 | Basement of Blind's Hideout in Kakariko Village |
| 4 | Kakariko Village race minigame |
| 5 | Floodgate control area south of Link's House |
| 6 | Western ledge near the Sanctuary |
| 7 | Eastern cave in the Desert of Mystery |
| 8 | Exterior ledge at the Desert Palace |
| 9 | Zora's Waterfall / Zora's Domain |
| 10 | Cave below the path on Death Mountain |
| 11 | Spectacle Rock route using the Magic Mirror |
| 12 | Eastern ledge at the Pyramid of Power |
| 13 | Lumberjack's Tree, north of Kakariko Village |
| 14 | Ledge in South Hyrule Field reached using the Magic Mirror |
| 15 | Graveyard ledge reached using the Magic Mirror |
| 16 | Chest game in the Village of Outcasts |
| 17 | Dark World digging game |
| 18 | Hammer stump in the Dark World Smithy area |
| 19 | Lower cave ledge on Death Mountain reached using the Magic Mirror |
| 20 | Island in Lake Hylia reached using the Magic Mirror |
| 21 | West building chest in the Misery Mire area |
| 22 | Ledge in the Desert of Mystery reached using the Magic Mirror |
| 23 | Floating island on Death Mountain reached using the Magic Mirror |
| 24 | Exterior ledge at Turtle Rock reached using the Magic Mirror |

**Audit requirement:** each location must be matched to the exact SNES screen, entrance/exit, prerequisite item, and collection trigger. Some pieces require a world transition or an item to reach; a text label alone is not enough for implementation.

### 5.2 Heart Containers — 11 total

- 1 Heart Container after rescuing Zelda and escorting her to the Sanctuary.
- 1 Heart Container for each of the ten major dungeon bosses after the opening rescue: Armos Knights, Lanmolas, Moldorm, Helmasaur King, Arrghus, Mothula, Blind, Kholdstare, Vitreous and Trinexx.

Together with the six Heart Containers formed from the 24 Pieces of Heart, these provide the 20-heart maximum.

### 5.3 Bottles — 4 total

1. Kakariko Village merchant: purchase for 100 Rupees.
2. Secret passage behind the Kakariko tavern: open the hidden chest.
3. Man under the bridge east of Link's House: requires Zora's Flippers and swimming beneath the bridge.
4. Locked purple chest: transport it from the Dark World Smithy area to the former thief near the southern sign and complete the interaction.

A bottle is an inventory container. It can hold eligible contents such as potions, fairies, bees or other compatible catches. The application must preserve the actual bottle count and contents, not create an unlimited potion inventory.

### 5.4 Permanent items — 22 checklist entries

The 100% checklist source enumerates these 22 permanent inventory entries:

1. Pegasus Boots
2. Power Glove
3. Titan's Mitt
4. Zora's Flippers
5. Magic Hammer
6. Hookshot
7. Shovel
8. Lantern
9. Book of Mudora
10. Magic Mirror
11. Moon Pearl
12. Flute
13. Boomerang
14. Bow
15. Fire Rod
16. Ice Rod
17. Magic Powder
18. Cane of Somaria
19. Cane of Byrna
20. Magic Cape
21. Bug-Catching Net
22. Mushroom

**Important:** swords, shields, mail, medallions, bottles, keys, maps, compasses, Pendants, Crystals and capacity upgrades are tracked in their own categories. Do not silently add them to the 22-entry permanent-item count.

### 5.5 Magic and Medallions — 4 checklist entries

- **Mad Batter / Half Magic:** sprinkle Magic Powder at the altar in the well south of the Blacksmith. This halves magic consumption.
- **Bombos Medallion:** obtain from the Dark World plateau using the Magic Mirror route and Book of Mudora inscription.
- **Ether Medallion:** obtain at the broken bridge west of the Tower of Hera entrance using the Book of Mudora.
- **Quake Medallion:** throw an object into the circle of stones in the northeast Dark World.

The three Medallions are actual usable items with their original screen-wide effects and magic costs. The Mad Batter is a permanent magic-use upgrade, not a fourth Medallion.

### 5.6 Equipment upgrades — 8 checklist entries

1. **Tempered Sword:** reunite the two Dwarven Swordsmiths; they temper the Master Sword.
2. **Golden Sword:** use the late-game upgrade sequence involving the Super Bomb and the Mysterious Pond at the Pyramid of Power.
3. **Red Shield:** offer the Fighter's Shield at the Waterfall of Wishing.
4. **Mirror Shield:** found in Turtle Rock's Big Chest.
5. **Blue Mail:** found in Ice Palace's Big Chest.
6. **Red Mail:** found in Ganon's Tower's Big Chest.
7. **Magical Boomerang:** upgrade the Boomerang at the Waterfall of Wishing.
8. **Silver Arrows:** upgrade the Bow through the Mysterious Pond at the Pyramid of Power.

Do not create a fourth sword tier, an additional shield tier, numeric armour levels, or custom weapon stats. Use the actual original equipment states and effects.

### 5.7 Pendants — 3 total

- Pendant of Courage — Eastern Palace / Armos Knights.
- Pendant of Power — Desert Palace / Lanmolas.
- Pendant of Wisdom — Tower of Hera / Moldorm.

All three are needed for the Master Sword sequence. The Desert Palace and Tower of Hera can be completed in either order after the Eastern Palace.

### 5.8 Crystals — 7 total

- Crystal 1 — Palace of Darkness / Helmasaur King.
- Crystal 2 — Swamp Palace / Arrghus.
- Crystal 3 — Skull Woods / Mothula.
- Crystal 4 — Thieves' Town / Blind.
- Crystal 5 — Ice Palace / Kholdstare.
- Crystal 6 — Misery Mire / Vitreous.
- Crystal 7 — Turtle Rock / Trinexx.

Each Crystal contains one of the Maidens. The seven Crystals together open Ganon's Tower.

### 5.9 Capacity upgrades

The game allows Bomb and Arrow capacity to be increased through the Great Fairy at the Pond of Happiness. The original maximum capacities are:

- Bombs: 50.
- Arrows: 70.

The exact starting capacity, upgrade increments, rupee costs, and number of visits must be verified against the SNES edition before being encoded. Do not use an invented price table or assume each visit increases capacity by a fixed amount without verification.

### 5.10 Named side quests and minigames

The following are included in the researched 100% checklist baseline:

- Rescue/reunite the Dwarven Swordsmith and obtain the Tempered Sword.
- Kakariko race minigame.
- Village of Outcasts chest game.
- Dark World digging game.
- Flute Boy / Shovel / Flute sequence.

Other optional interactions and collectibles are listed in the world and collectible audits. Do not impose an arbitrary five-quest limit on the game; the five entries above are named checklist highlights, not proof that only five optional activities exist.

## 6. Shops, services and Rupees

The original game contains specific shops, merchants, fairies and service locations. Their inventories and prices must be taken from the SNES release. This document intentionally does not invent a universal merchant system.

Rules for the reference implementation:
- A shop must exist at its actual game location.
- Its stock must match the original game.
- Its price must match the original game.
- A transaction may only occur if Link has enough Rupees.
- One-time services and upgrades must remain one-time where the original game makes them one-time.
- Great Fairy upgrades must use the original capacity mechanism and price progression.
- The Witch's Mushroom exchange, Magic Powder, bottle contents, Zora's Flippers, the Waterfall of Wishing upgrades, the Blacksmith sequence and Super Bomb route must follow the actual original prerequisites.
- Do not add a daily casino, virtual currency rewards, player wallet tiers, discounts, merchant reputation, random shop rotations, or custom equipment purchases.

**UNVERIFIED DATA TO COMPLETE:** full SNES shop-by-shop inventory, all prices, exact capacity upgrade increments and costs, and any regional/version-specific differences.

## 7. Combat, enemies and bosses

Combat must reproduce the SNES game's action rules. The game does not calculate a displayed percentage chance of winning or losing a boss fight.

The content model must distinguish:
- Ordinary overworld enemies.
- Dungeon enemies.
- Mini-bosses.
- Major bosses.
- Environmental hazards.
- Damage sources and invulnerability states.
- Weapon/item interactions and boss-specific vulnerabilities.
- Heart damage, healing, fairies and game-over/continue behavior.

Boss encounters to include:
1. Ball and Chain Trooper (Hyrule Castle encounter).
2. Armos Knights.
3. Lanmolas.
4. Moldorm.
5. Agahnim (Hyrule Castle Tower).
6. Helmasaur King.
7. Arrghus.
8. Mothula.
9. Blind.
10. Kholdstare.
11. Vitreous.
12. Trinexx.
13. Agahnim (Ganon's Tower).
14. Ganon.

The two Agahnim encounters are separate story encounters. Boss health, attack timing, vulnerability windows, projectiles, collision, damage and defeat triggers must be taken from the original game. Do not invent 55/45 or 20/80 win probabilities, player levels, or random victory checks.

## 8. Characters and dialogue

The game includes named story characters, NPCs, shopkeepers, helpers and captive characters. The project must enumerate them from a verified SNES character/scene index.

Required scene categories:
- Opening storm and Zelda's telepathic plea.
- Link's uncle and the opening equipment handoff.
- Zelda's rescue and escort.
- Sanctuary and the story guidance that follows.
- Sahasrahla and Pendant guidance.
- Old Man on Death Mountain and the Magic Mirror route.
- Dwarven Swordsmiths.
- Flute Boy.
- Witch and Mushroom exchange.
- Zora and Waterfall of Wishing services.
- The seven Maidens and their Crystal rescue scenes.
- Agahnim's two story encounters.
- Ganon and the Triforce ending.

The app may show independently written summaries and paraphrases. It must not reproduce long verbatim Nintendo dialogue or game text without permission. A full NPC census and exact scene trigger list remain to be verified.

## 9. Dungeon data schema — implementation contract

The initial source-count index is stored in `data/reference/dungeon_audit_v1.json`. It records the 14 location map sets and their listed floors, chest totals and Small Key totals. Its calculated floor sum (58) conflicts with the 57-floor summary on Hyrule Atlas; this remains explicitly unresolved. The index is an audit baseline, not completed room data. The 8 × 8 world-grid contract is tracked separately in `data/reference/world_map_manifest_v1.json`.


Each dungeon should be represented as structured, testable data. Suggested fields below describe the source game's structure; they do not authorize invented content.

- `id`: stable internal identifier.
- `canonical_name`: exact location name.
- `world`: Light or Dark.
- `floors`: actual SNES floor labels.
- `rooms`: each actual room, with stable ID and floor.
- `connections`: door, stair, hole, fall, pipe or other real transition to another room.
- `entry_requirements`: actual required items or story flags.
- `keys`: each Small Key and Big Key location and the door it opens.
- `chests`: exact contents and room.
- `switches`: switch type, state, affected blocks/doors and room.
- `hazards`: actual hazards and behavior.
- `enemies`: actual enemy types and placement.
- `boss`: original boss identity, arena, vulnerability and encounter logic.
- `exit`: actual exit connection.
- `completion_flag`: the story/collectible state set on completion.
- `verification`: source and reviewer notes.

A stage percentage is not a canonical room identifier. For accurate progression, use actual room/door connectivity and only display a simplified progress indicator as a UI presentation layer if it does not change the underlying route.

## 10. World map data schema — implementation contract

Every map screen and every traversable transition must be represented. Recommended fields:

- `world`: Light or Dark.
- `screen_x`, `screen_y`: integer grid coordinates from the SNES 8 × 8 layout.
- `feature_id`: stable identifier.
- `feature_type`: overworld screen, door, cave, hole, dungeon entrance, portal, warp, shop, NPC, chest, item, collectible or boss.
- `position_x`, `position_y`: position within the screen, normalized only after deriving from the verified map.
- `destination_id`: connected destination for transitions.
- `requires`: actual item/story condition.
- `state_condition`: actual world/story state condition.
- `source_reference`: page/map/room verification reference.

Do not use a guessed straight-line graph between broad regions. The real map has multiple entrances, caves, holes, one-way drops, portals and item-gated passages. A shortest-path graph must be generated from verified connections, not manually guessed.

## 11. 100% completion acceptance criteria

A playthrough can only be labelled **100% complete** when all applicable categories below are satisfied:

- [ ] Main story completed and Triforce ending reached.
- [ ] Zelda rescued and delivered to the Sanctuary.
- [ ] All three Pendants collected.
- [ ] Master Sword obtained.
- [ ] Agahnim defeated in Hyrule Castle Tower.
- [ ] All seven Crystals collected.
- [ ] All seven Maidens rescued.
- [ ] Agahnim defeated in Ganon's Tower.
- [ ] Ganon defeated using the required Silver Arrows sequence.
- [ ] All 24 Pieces of Heart collected.
- [ ] All 11 full Heart Containers collected.
- [ ] Maximum 20-heart health reached.
- [ ] All four Bottles obtained.
- [ ] All 22 permanent inventory checklist items obtained.
- [ ] Mad Batter / Half Magic obtained.
- [ ] Bombos, Ether and Quake Medallions obtained.
- [ ] All eight equipment upgrades obtained.
- [ ] Bomb capacity upgraded to 50.
- [ ] Arrow capacity upgraded to 70.
- [ ] All five named side quest/minigame checklist entries completed.
- [ ] All other optional secrets included in the chosen canonical 100% definition audited and completed.
- [ ] All map entrances, caves, holes, chests and relevant NPC locations have been audited against the SNES map.
- [ ] All dungeon rooms, floors, keys, chests, switches and exits have been audited.
- [ ] No checklist item is marked complete merely because its chapter was completed; the actual item/trigger must be confirmed.

The final definition of 100% must be tied to a published checklist and an explicit list of included optional secrets. Different fan guides can define optional completion slightly differently; the project must state which checklist is used and must not silently mix incompatible definitions.

## 12. Explicitly excluded non-canonical ideas and separate walking adapter

The following concepts are **not part of the original SNES game** and must never be represented as canon mechanics:

- A fixed 30-day campaign or a mandatory 300,000-step / 360,000-step total.
- A fixed 10,000-step daily target.
- Arbitrary fixed step prices for keys, chests, bosses or quests.
- Invented real-world distances presented as original game facts.
- Recalculating canonical quest requirements once per day.
- Adaptive difficulty based on a user's walking average.

A separate application adapter is approved as a future project phase. It must wait until the canonical map and route graph are verified. It will convert the user's real walking steps to physical distance and advance Link along connected, verified in-game paths to actual map destinations. Reaching a key, chest or boss is determined by reaching its verified map node; puzzle completion, item use and boss encounters remain separate canonical game-state events. The previously discussed 360,000 steps is only a provisional estimate until the complete 100% route distance is calculated. The adapter must not modify the source game's story, item dependencies, or event rules.
- Boss win/loss percentages.
- RPG levels, experience points or level-based combat.
- Custom HP/stat scaling based on walking.
- Invented consumable packs, potion prices, merchant stock or rupee rewards.
- Custom retry fees, loss penalties or boss retry probability.
- Additional sword, shield, armour or magic upgrade tiers.
- New quests or dialogue not present in the SNES game.
- An invented fixed order where the original game allows alternatives.

These may only be discussed in a separate, clearly labelled adaptation proposal if the project owner later changes the strict-canon requirement. They must not be inserted into this canonical reference.

## 13. Research and verification backlog

Implementation sequencing and the later step-to-distance adapter are defined in `docs/IMPLEMENTATION_ROADMAP.md`.

This document consolidates the canonical story skeleton, world regions, completion checklist and major item/boss relationships. It does **not** claim that the full game has already been reverse-audited room by room.

The following work is required before claiming a verified 100% implementation:

1. **Overworld coordinates:** transcribe the complete 8 × 8 Light World and Dark World maps, including every screen, transition, door, cave, hole, portal and entrance.
2. **Overworld connectivity:** verify every connection and prerequisite; distinguish two-way doors from one-way drops and world transitions.
3. **Dungeon room audit:** transcribe every room and floor in all 14 map sets (including the opening Hyrule Castle and Sanctuary route); reconcile the 58-floor sum from individual SNES map pages with the 57-floor total stated by Hyrule Atlas before setting a final invariant.
4. **Keys and chests:** verify each Small Key, Big Key, Dungeon Map, Compass, chest content, locked door and key dependency.
5. **Optional content:** audit every cave, fairy fountain, rupee chest, heart piece, upgrade pond, minigame, NPC event and secret room.
6. **Items:** verify every pickup, prerequisite, item use, magic cost, capacity, and upgrade behavior.
7. **Enemies and bosses:** verify exact SNES enemy roster, placement, damage, vulnerability, attack pattern and defeat triggers.
8. **NPCs and story states:** verify character appearances, scene timing, dialogue triggers and state-dependent changes.
9. **Economy:** verify every shop inventory and price, as well as the Great Fairy capacity upgrade progression.
10. **Regression:** compare a complete playthrough against the original SNES release, including a 100% collection run and all relevant optional routes.

Until these tasks are complete, status must remain **CANONICAL BASELINE — ROOM-BY-ROOM VERIFICATION INCOMPLETE**.

## 14. Research references

The following specialist references were consulted to establish the SNES scope, chapter order, world regions and 100% inventory checklist. They are research aids; disputed details must be resolved by checking the original SNES game.

1. Zelda Dungeon — A Link to the Past Walkthrough: https://www.zeldadungeon.net/a-link-to-the-past-walkthrough/
2. Zelda Central — A Link to the Past 100% Completion Checklist: https://zeldacentral.com/games/a-link-to-the-past/100-completion-checklist/
3. Mt. Wildwood — A Link to the Past SNES Overworld Map: https://zelda.mtwildwood.net/a-link-to-the-past/map/
4. Mt. Wildwood — A Link to the Past SNES Places index: https://zelda.mtwildwood.net/a-link-to-the-past/places/
5. ZeldaCollection — A Link to the Past SNES Interactive Map: https://zeldacollection.de/en/walkthroughs/a-link-to-the-past/a-link-to-the-past-interactive-map/
6. SweetJohnnyCage — Full 100% Narrated Walkthrough (video reference): https://www.youtube.com/watch?v=fx4G8egJzpg

---

## 15. Quest index implementation

The current HTML interface reads its 13 main-story chapter cards from `data/runtime/quest_index_v2.json`. This file is a canonical story/objective baseline aligned to the fields displayed by `index.html`; it is not a complete room-by-room walkthrough or a verified save-state engine.

The index also records five named optional checklist highlights. These remain marked for further audit and do not define the complete set of optional content.

No arbitrary step thresholds, map coordinates, distance estimates, or travel-based quest completion rules are stored in the quest index. The UI must not show a route line or Link map marker until the relevant map geometry and connections are verified. The order of Desert Palace and Tower of Hera is flexible after Eastern Palace, and the Crystal dungeons must not be presented as a uniquely mandatory sequence.

## Change control

Any change to this document must preserve the strict-canon policy. When a new detail is added:
- cite the SNES-specific source or record direct in-game verification;
- identify whether it is a canonical fact or an unresolved point;
- update the relevant checklist/schema section;
- do not convert an assumption into a fact;
- do not introduce adaptation mechanics into the canonical reference.

**Canonical reference status:** baseline consolidated; complete room-by-room and optional-content audit pending.
