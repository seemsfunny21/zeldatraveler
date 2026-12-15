const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

test('production navigation keeps the five real sections in the required order', () => {
  const html = read('index.html');
  const nav = html.slice(html.indexOf('PINNED BOTTOM NAVIGATION'));
  const tabs = [...nav.matchAll(/class="nav-btn[^"]*" data-tab="(\\w+)"/g)].map(m => m[1]);
  assert.deepEqual(tabs.slice(0, 5), ['chronicle', 'map', 'items', 'missions', 'settings']);
  assert.doesNotMatch(nav, /data-menu-sample/);
  assert.doesNotMatch(html, /data-admin-window="menu-sample"|ΔΕΙΓΜΑ ΝΕΟΥ ΜΕΝΟΥ/);
});

test('settings does not expose a demo-only menu or ADMIN sample panel', () => {
  const html = read('index.html');
  const settings = html.slice(html.indexOf('id="tab-settings"'), html.indexOf('</main>'));
  assert.match(settings, /data-settings-open="account"/);
  assert.match(settings, /data-settings-open="difficulty"/);
  assert.match(settings, /data-settings-open="save"/);
  assert.match(settings, /data-settings-open="reading"/);
  assert.doesNotMatch(settings, /adminDemoToggle|adminDemoPanel|menu-sample/);
});
