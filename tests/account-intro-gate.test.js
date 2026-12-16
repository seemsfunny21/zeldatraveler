const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('mandatory account gate waits until the intro video has finished', () => {
  const account = fs.readFileSync('js/account/account-sync.js', 'utf8');
  const intro = fs.readFileSync('js/core/activity-steps.js', 'utf8');
  assert.match(intro, /window\.__ztLogoIntroDone = new Promise/);
  assert.match(account, /let zeldaAuthGateRequested=false/);
  assert.match(account, /const introDone=window\.__ztLogoIntroDone/);
  assert.match(account, /Promise\.resolve\(introDone\)\.then\(\(\)=>\{/);
  assert.match(account, /zeldaAuthGateIntroReleased=true;\s*presentZeldaAuthGate\(\);/);
  assert.match(account, /function hideZeldaAuthGate\(\)\{\s*zeldaAuthGateRequested=false;/);
  assert.match(account, /showZeldaAuthGate\("Έλεγχος λογαριασμού Zelda\.\.\."\)/);
});

test('account gate remains mandatory and does not create guest gameplay', () => {
  const account = fs.readFileSync('js/account/account-sync.js', 'utf8');
  assert.match(account, /Χωρίς σύνδεση δεν ξεκινά νέα πρόοδος/);
  assert.match(account, /Δεν ξεκινά το παιχνίδι χωρίς επιβεβαιωμένο συγχρονισμό/);
  assert.match(account, /window\.hideZeldaAuthGate\?\.\(\)/);
});
