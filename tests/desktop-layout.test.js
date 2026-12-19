'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('desktop shell is isolated and shares the existing game modules', () => {
  const html = fs.readFileSync('desktop.html', 'utf8');
  assert.match(html, /class="zt-loading zt-desktop"/);
  assert.match(html, /\.\/desktop\/desktop\.css/);
  assert.match(html, /\.\/desktop\/desktop\.js/);
  assert.match(html, /js\/core\/game-state\.js/);
  assert.match(html, /js\/account\/account-sync\.js/);
  assert.doesNotMatch(html, /location\.replace\("\.\/desktop\.html"\)/);
});

test('mobile entry routes only wide screens to the desktop shell', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  assert.match(html, /matchMedia\("\(min-width: 1100px\)"\)/);
  assert.match(html, /location\.replace\("\.\/desktop\.html"\)/);
  assert.ok(html.indexOf('location.replace("./desktop.html")') < html.indexOf('<link rel="stylesheet" href="./css/core/style.css'));
});

test('desktop layout keeps map and inventory visible while left tabs switch', () => {
  const css = fs.readFileSync('desktop/desktop.css', 'utf8');
  const js = fs.readFileSync('desktop/desktop.js', 'utf8');
  assert.match(css, /grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1fr\)/);
  assert.match(css, /#tab-map/);
  assert.match(css, /#tab-items/);
  assert.match(js, /setView\("map", true\)/);
  assert.match(js, /setView\("items", true\)/);
  assert.match(js, /chronicle.*missions.*settings/s);
});

test('service worker precaches the separate desktop shell and assets', () => {
  const sw = fs.readFileSync('sw.js', 'utf8');
  for (const path of ['./desktop.html', './desktop/desktop.css', './desktop/desktop.js']) {
    assert.ok(sw.includes("'" + path + "'"), 'missing precache entry ' + path);
  }
});
