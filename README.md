# Zelda Traveler

Zelda Traveler is a Greek step/story adventure web game inspired by
*A Link to the Past*. Daily walking steps advance a 14-chapter story
(71 sections) with side quests, inventory, shops, world travel and boss
encounters. It is a static site: plain HTML, CSS and classic JavaScript
scripts with no build step.

## Run locally

Serve the repository root with any static file server, for example:

```sh
python3 -m http.server 8000
# then open http://localhost:8000/
```

Opening `index.html` directly from disk is not supported, because the game
fetches its story and data files over HTTP.

## Tests

```sh
npm test          # node --test tests/*.test.js (no dependencies)
```

The browser smoke test (`tests/browser-smoke.mjs`) needs Playwright and
Chromium; CI installs a pinned Playwright version and runs it on every push
and pull request to `main` (`.github/workflows/validate.yml`).

## Progress storage and account sync

- Guest progress is stored in the browser's `localStorage`.
- Optional account registration/sync talks to a Supabase Edge Function
  (`activity-sync`) that is **not** part of this repository; only the client
  is here. With "remember this device" the session token is kept in
  `localStorage`, otherwise in `sessionStorage`.
- The in-game calendar day is currently computed in the `Europe/Athens`
  time zone for every player.

## Fan project disclaimer

This is an unofficial, non-commercial fan project. It is not affiliated
with, endorsed by, or connected to Nintendo. *The Legend of Zelda* and
*A Link to the Past* are trademarks of Nintendo. No license has been chosen
for this repository yet; until the owner decides, all rights are reserved.
Game artwork, names and maps evoke Nintendo properties and are included for
personal, non-commercial fan use only — do not redistribute commercially.
License options for the owner to consider for original code/text only:
MIT (permissive) or CC BY-NC-SA 4.0 (non-commercial share-alike); neither
would license Nintendo assets.
