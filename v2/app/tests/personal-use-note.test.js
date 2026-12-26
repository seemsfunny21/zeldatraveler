const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => fs.readFileSync(path.join(process.cwd(), file), 'utf8');

test('Settings keeps the four user-facing categories without legacy ADMIN controls', () => {
  const html = read('index.html');
  const settingsStart = html.indexOf('id="tab-settings"');
  const settingsEnd = html.indexOf('</main>', settingsStart);
  assert.ok(settingsStart > -1 && settingsEnd > settingsStart);
  const settings = html.slice(settingsStart, settingsEnd);
  assert.match(settings, /data-settings-open="account"/);
  assert.match(settings, /data-settings-open="difficulty"/);
  assert.match(settings, /data-settings-open="save"/);
  assert.match(settings, /data-settings-open="reading"/);
  assert.doesNotMatch(settings, /personalUseNote|adminDemoToggle|adminDemoPanel/);
  assert.doesNotMatch(html, /id="adminDemoToggle"|id="personalUseNote"/);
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
