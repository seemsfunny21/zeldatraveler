const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

test('ΑΔΜΙΝ button is at the very bottom of Settings with demo panel', () => {
  const html = read('index.html');
  const settings = html.indexOf('id="tab-settings"');
  const note = html.indexOf('id="personalUseNote"');
  const toggle = html.indexOf('id="adminDemoToggle"');
  const panel = html.indexOf('id="adminDemoPanel"');
  const end = html.indexOf('</main>', settings);
  assert.ok(settings > -1 && note > settings && toggle > note && panel > toggle && panel < end);
  assert.match(html, />ΑΔΜΙΝ<\/button>/);
  assert.match(html.slice(panel, end), /<\/section>\s*<\/div>\s*$/);
});

test('demo covers choices, battle, boss, dark path, bonus, side quest, shop, map, items, save, settings, nav', () => {
  const html = read('index.html');
  for (const key of ['choice-recommended','choice-alternative','battle-attack','battle-prep','dark-path','bonus-claim','side-quest','shop-buy','map-fog','items','save-export','settings','nav']) {
    assert.match(html, new RegExp(`data-admin-demo="${key}"`), key);
  }
  assert.match(html, /images\/enemies\/moblin\.svg/);
  assert.match(html, /images\/bosses\/ganon\.svg/);
  assert.match(html, /ΕΠΙΘΕΣΗ \(Έτοιμος!\)/);
});

test('demo never mutates save, steps, items or storage', () => {
  const js = read('js/interface/admin-demo.js');
  assert.doesNotMatch(js, /localStorage|sessionStorage|setItem|fetch\(|XMLHttpRequest/);
  assert.doesNotMatch(js, /zeldaGuest|gameState|saveGame|addSteps|grantItem/);
  assert.match(js, /demoRupees/);
  assert.match(js, /τίποτα δεν άλλαξε στο πραγματικό save/);
});

test('demo assets are wired with unified cache version and offline shell', () => {
  const html = read('index.html');
  const sw = read('sw.js');
  const loader = read('js/interface/style-preview.js');
  assert.match(loader, /css\/components\/admin-demo\.css\?v=20261213-admin-demo/);
  assert.match(loader, /js\/interface\/admin-demo\.js\?v=20261213-admin-demo/);
  assert.match(sw, /CACHE_VERSION = '20261213-admin-demo'/);
  assert.match(sw, /admin-demo\.css/);
  assert.match(sw, /admin-demo\.js/);
});
