# Zelda Traveler — Final Gameplay Rules

This document records the approved application-layer gameplay baseline. The SNES 1991 story and item sequence remain separate from application-only walking, battle, and reward mechanics.

## Daily progress
- Fixed daily story goal: 5,000 earned steps. It is not adaptive.
- Counted daily allocation: 5,000 story + 2,000 bonus + 5,000 exploration = 12,000 maximum counted steps.
- The 2,000 bonus steps are tracked separately and do not inflate story progress.
- Road battles are generated only from the exploration allocation.

## Exploration battles
- Daily battle caps: Story 2, Adventure 4, Excitement 9, Hardcore 20.
- Difficulty intervals are calculated against the 5,000-step exploration allocation.
- Battles are queued one at a time; unresolved battles remain owed.
- Win probability is clamped to 10%–95%; 100% is never possible.
- The legacy 20% random encounter chance is disabled and is not a second spawn mechanism.

## Loadout and supplies
- Default battle loadout automatically selects available arrows and bombs up to the enemy requirement.
- Player can adjust each quantity with plus/minus controls.
- Enemy difficulty requirements: D1 = 1 arrow/1 bomb; D2 = 2/1; D3 = 3/2; D4 = 4/3.
- Selected consumables are consumed on a resolved fight, win or loss; retreat does not consume them.
- Rare/situational items remain opt-in.
- Initial capacities: 10 bombs and 30 arrows. Upgrade ceilings: 50 bombs and 70 arrows. Capacity upgrades do not refill inventory.

## Hearts, defeat, and return
- Extra-step recovery: 1 heart per 500 extra steps, maximum 4 hearts per day from at most 2,000 extra steps.
- Returning home does not automatically refill hearts.
- Retreat returns to the route origin without losing earned steps or story progress.
- A zero-heart defeat returns Link home, preserves completed story and unlocked items, and costs one campaign day.
- Return cost is location-based: 100 steps for Link's House/Hyrule Castle/Sanctuary; 500 for Kakariko Village/Eastern Hyrule/Lost Woods/Haunted Grove/Graveyard/Magic Shop; 1,000 for all other configured destinations.
- Only Hardcore death adds the economic penalty: lose 50% of current Rupees and one random available consumable. A normal battle loss that does not reduce hearts to zero does not remove Rupees.

## Equipment wear
- Automatic durability loss is disabled pending playtesting and explicit approval.
- Existing Traveler's Charm tier/durability data is preserved, and its earned battle bonus remains available while durability is above zero.
- Permanent story items never decay.

## Boss encounters
- Boss encounters remain a separate story-driven system with boss-specific heart/item requirements and their own probability rules.
- Road battle queues and their difficulty caps do not generate or replace boss encounters.

## Canonical configuration
- `data/reference/gameplay_rules_v1.json` is the consolidated rule reference.
- `data/reference/equipment_v1.json` describes the disabled wear proposal.
- `data/runtime/travel_encounters_v1.json` supplies enemy/location data; its legacy 20% chance is explicitly disabled.
- Runtime behavior remains in the existing battle, travel, activity, and equipment modules.
