const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(process.cwd(), file), 'utf8');

test('personal-use note is near the bottom of Settings, above the ΑΔΜΙΝ button', () => {
  const html = read('index.html');
  const settingsStart = html.indexOf('id="tab-settings"');
  const note = html.indexOf('id="personalUseNote"');
  const settingsEnd = html.indexOf('</main>', settingsStart);
  assert.ok(settingsStart > -1 && note > settingsStart && note < settingsEnd);
  // Only the ΑΔΜΙΝ demo button/panel follows the note, at the very bottom.
  const admin = html.indexOf('id="adminDemoToggle"', note);
  assert.ok(admin > note && admin < settingsEnd);
  assert.match(html, /Προσωπική, μη εμπορική χρήση για μικρή ομάδα 5-8 ατόμων/);
  assert.match(html, /Zelda\/Nintendo στοιχεία ανήκουν στους δικαιούχους τους/);
});

test('license is personal-use all-rights-reserved, not MIT/CC', () => {
  const license = read('LICENSE');
  const readme = read('README.md');
  assert.match(license, /All rights reserved/);
  assert.match(license, /5-8 people/);
  assert.doesNotMatch(license, /MIT License|Creative Commons/);
  assert.match(readme, /small private group of 5-8 people/);
  assert.doesNotMatch(readme, /No license has been chosen/);
});
