const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('signed-out player is routed to Settings only after the intro finishes', () => {
  const account = fs.readFileSync('js/account/account-sync.js', 'utf8');
  const intro = fs.readFileSync('js/core/activity-steps.js', 'utf8');
  assert.match(intro, /window\.__ztLogoIntroDone = new Promise/);
  assert.match(account, /const introDone=window\.__ztLogoIntroDone/);
  assert.match(account, /Promise\.resolve\(introDone\)\.then\(\(\)=>\{/);
  assert.match(account, /document\.querySelector\('\.nav-btn\[data-tab="settings"\]'\)\?\.click\(\)/);
  assert.doesNotMatch(account, /dialog\.showModal\(\)/);
  assert.match(account, /function hideZeldaAuthGate\(\)\{\s*zeldaAuthGateRequested=false;/);
});

test('authenticated player lands in Chronicle after cloud state is loaded', () => {
  const account = fs.readFileSync('js/account/account-sync.js', 'utf8');
  assert.match(account, /await initializeZeldaCloudState\(true\);\s*window\.hideZeldaAuthGate\?\.\(\);\s*\/\/ Authenticated players start directly in the Chronicle after the intro\.\s*document\.querySelector\('\.nav-btn\[data-tab="chronicle"\]'\)\?\.click\(\)/);
});

test('signed-out player sees the account tile and cannot start guest gameplay', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const account = fs.readFileSync('js/account/account-sync.js', 'utf8');
  assert.match(html, /data-settings-open="account"/);
  assert.match(html, /ΝΕΟΣ ΠΑΙΚΤΗΣ/);
  assert.match(html, /ΕΧΩ ΛΟΓΑΡΙΑΣΜΟ/);
  assert.match(account, /Χωρίς σύνδεση δεν ξεκινά νέα πρόοδος/);
  assert.match(account, /Δεν ξεκινά το παιχνίδι χωρίς επιβεβαιωμένο συγχρονισμό/);
});

test("remembered account token suppresses the first-visit welcome reminder before cloud validation", () => {
  const intro = fs.readFileSync("js/inventory/quests-inventory.js", "utf8");
  assert.match(intro, /if\(getZeldaPlayerToken\(\)\|\|isZeldaLoggedIn\(\)\|\|localStorage\.getItem\("zeldaTravelerWelcomeDismissed"\)\)/);
});