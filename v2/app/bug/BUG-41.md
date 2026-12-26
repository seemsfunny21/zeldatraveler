# BUG-41 — Dark World Turtle Rock map pin selects the wrong travel destination

**Detected:** 17/12/2026  
**Base:** `ff8e1da6bf4e7567860c3862cd0ae93752a7305a`  
**Working branch:** `fix/map-destination-aliases-2026-12-17`

## Reproduction / evidence

1. Open the Dark World map after it becomes available.
2. The Turtle Rock crystal-dungeon pin is backed by the map node whose internal name is `Death Mountain`, with `world: dark`, label/game_area `Turtle Rock`, and point `[78,17]`.
3. Map rendering previously looked up the destination card, checked unlock state, and wrote `data-map-anchor` using `node.name`.
4. The only selectable `Death Mountain` destination is the Light World destination (chapter 4). The actual Dark World destination is `Turtle Rock` (chapter 13).
5. Consequence: the Dark World Turtle Rock pin could resolve to the wrong card and use the wrong unlock gate.

## Root cause

The map-node schema assumed that a visual/map-area name always equals the travel destination name. That is not true for the existing Dark World Death Mountain/Turtle Rock representation.

## Fix on branch

- Added optional `destination_name` to the Turtle Rock map node, set to `Turtle Rock`; the original artwork-aligned point and label are unchanged.
- Rebound the Dark World Death Mountain shop's runtime location from the non-existent Dark World `Death Mountain` travel destination to the configured `Turtle Rock` destination, preserving the shop identity and stock.
- Added a shared destination-name resolver to map rendering, unlock checks, click targets, and `getPoint/getNode` lookups.
- Bumped the map JSON query version and app/service-worker cache version to `20261217-map-destination-alias1`.
- Documented the alias field in `data/README.md`.
- Updated the fog-of-war regression to resolve aliases, and updated the browser smoke test to unlock chapter 13, select Turtle Rock, complete that route and verify the Dark World shop.
- Added `tests/map-destination-aliases.test.js`, including a cross-check that all runtime map nodes resolve to configured travel destinations, the Dark World shop uses Turtle Rock, and all 93 optional quest/checklist location strings normalize to configured destinations.

## Verification status

**FIXED / MERGED** in `a8d1a10cea578d53fb7e409f97cd98b756a27516` via [PR #268](https://github.com/seemsfunny21/zeldatraveler/pull/268).

- PR validation run [49978929656](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49978929656): PASS.
- JavaScript / app structure validation: PASS.
- Settings regression: 21/21 PASS.
- Unit and regression tests: 335/335 PASS.
- Browser gameplay smoke: PASS (including Turtle Rock pin, route completion, Dark World shop and map marker).
- Pending battle persistence browser regression: PASS.
- **GitHub Pages deployment:** SUCCESS — run [49979233761](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49979233761), commit `87ee1eadb00d1a4a28870dffd3b4fe9ead3c52b7`.
- **Main-branch validation:** SUCCESS — run [49979396891](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49979396891).
- **Latest GitHub Pages deployment:** SUCCESS — run [49979394897](https://github.com/seemsfunny21/zeldatraveler/actions/runs/49979394897) for main commit `300175fb50533943bb3d6ddba1846d63ff56b6b5`.

No map coordinates were invented or changed. The separate map-coordinate audit for the remaining destinations and the 83 pending checklist route coordinates remains open. This fix addresses the confirmed Turtle Rock destination mismatch only.
