'use strict';
// SPEC §16.4/§20: offline λειτουργία. Versioned cache tied to the unified
// cache-busting version in index.html, so a new release never mixes old and
// new scripts: install precaches the whole shell under the new name and
// activate deletes every older Zelda cache.
const CACHE_VERSION = '20270101-battle-options-chronicle';
const CACHE_NAME = 'zelda-traveler-' + CACHE_VERSION;
// Exact original Google Fonts live in their own long-lived cache, kept
// across shell updates, so openings after the first are instant and never
// fall back to a different font while waiting on the network.
const FONT_CACHE = 'zelda-google-fonts-v1';
const V = '?v=' + CACHE_VERSION;
const SHELL = [
  './',
  './index.html',
  './desktop.html',
  './desktop/index.html',
  './desktop/style.css?v=20270101-battle-options-chronicle',
  './css/components/interactive-day.css' + V,
  './css/components/animations-all.css' + V,
  './desktop/app.js?v=20270101-battle-options-chronicle',
  './desktop/route.js' + V,
  './pins/index.html',
  './manifest.webmanifest',
  './css/core/style.css' + V,
  './css/account/account-ui.css' + V,
  './css/theme/design-styles.css' + V,
  './css/previews/style-preview.css' + V,
  './css/theme/reference-polish.css' + V,
  './css/theme/style-01-system.css' + V,
  './css/theme/settings-popups.css' + V,
  './js/account/fresh-start.js' + V,
  './js/core/activity-steps.js' + V,
  './js/core/story-engine.js' + V,
  './js/account/account-sync.js' + V,
  './js/core/game-state.js' + V,
  './js/inventory/quests-inventory.js' + V,
  './js/inventory/equipment-system.js' + V,
  './js/features/daily-bonus.js' + V,
  './js/world/town-services.js' + V,
  './js/world/world-travel.js' + V,
  './js/features/game-modes.js' + V,
  './js/world/map-geometry.js' + V,
  './js/world/world-map-nodes.js' + V,
  './js/account/register-wizard.js' + V,
  './js/account/account-dialogs.js' + V,
  './js/account/travelers.js' + V,
  './js/inventory/item-details.js' + V,
  './js/features/sidequest-reminders.js' + V,
  './js/interface/style-preview.js' + V,
  './data/runtime/battle_system_v1.json',
  './data/runtime/quest_index_v2.json',
  './data/runtime/shop_catalog_v1.json',
  './data/runtime/travel_encounters_v1.json',
  './data/runtime/world_map_nodes_v1.json',
  './story/a_link_to_the_past.txt',
  './docs/HOW_TO.md' + V,
  './images/start.jpg',
  './assets/maps/zelda_map_hd.svg',
  './images/darkmap_hd.svg',
  './gifs/linkrunningtransparent.gif',
  './gifs/gannon.gif',
  './gifs/navifinal.gif',
  './images/link-battle.svg'
];

self.addEventListener('install', event => {
  // Core shell (page/scripts/styles/data/story) must precache completely;
  // a half-downloaded update must never replace the working offline cache.
  // Large optional media may fail and will be cached on first online use.
  const CORE = SHELL.filter(url => !/\.gif$|zelda_map_hd|darkmap_hd|start\.jpg|desktop|pins\/|HOW_TO|shop_catalog|travel_encounters|world_map_nodes/.test(url));
  const OPTIONAL = SHELL.filter(url => !CORE.includes(url));
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async cache => {
        await Promise.all(CORE.map(url => cache.add(url)));
        await Promise.allSettled(OPTIONAL.map(url => cache.add(url)));
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key !== CACHE_NAME && key !== FONT_CACHE)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

const cachePromise = caches.open(CACHE_NAME);
self.addEventListener('fetch', event => {
  const request = event.request;
  // Never intercept writes or cross-origin traffic (Supabase activity-sync
  // must always hit the network; offline it fails and local progress stays).
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Google Fonts only: cache-first exact typography (CSS revalidates in
  // the background, font files are immutable). Every other cross-origin
  // request (Supabase) is never intercepted.
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(FONT_CACHE).then(async cache => {
        const cached = await cache.match(request);
        const network = fetch(request).then(response => {
          if (response.ok) cache.put(request, response.clone());
          return response;
        }).catch(() => cached);
        if (cached) {
          if (url.hostname === 'fonts.googleapis.com') event.waitUntil(network.catch(() => {}));
          return cached;
        }
        return network;
      })
    );
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // Network-first for the page itself so updates land promptly, with the
    // precached shell as the offline fallback.
    event.respondWith(
      fetch(request, { cache: 'no-store' })
        .then(async response => {
          if (response.ok) {
            const copy = response.clone();
            const text = await copy.clone().text().catch(() => '');
            // Never store a newer index into an older cache (mixed shell).
            if (text.includes(CACHE_VERSION)) {
              caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy));
            }
          }
          return response;
        })
        .catch(() => caches.match('./index.html', { ignoreSearch: true }).then(fallback => url.pathname.endsWith('/desktop.html') || url.pathname.endsWith('/desktop/') ? caches.match('./desktop/index.html', { ignoreSearch: true }).then(desktop => desktop || fallback) : fallback))
    );
    return;
  }

  // Cache-first for same-origin assets (scripts, styles, data, story,
  // images, GIFs); successful responses join the versioned cache so areas
  // visited online keep working offline.
  event.respondWith(
    cachePromise.then(cache => cache.match(request, { ignoreSearch: !url.searchParams.has('v') })).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone();
          cachePromise.then(cache => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
