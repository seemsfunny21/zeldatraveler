'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = p => fs.readFileSync(p, 'utf8');

test('map marker is the running Link gif with the player name on its right', () => {
  const html = read('index.html');
  assert.match(html, /link-marker-row"><img class="world-map-link-marker link-marker-sprite" src="\.\/gifs\/linkrunningtransparent\.gif"[^>]*><span class="link-marker-name" id="linkMarkerName">/);
  const css = read('css/core/style.css');
  assert.match(css, /\.link-marker-row\{display:flex;align-items:center/);
  assert.match(css, /\.link-marker-name\{white-space:nowrap/);
  assert.match(css, /\.link-marker-flip \.link-marker-row\{flex-direction:row-reverse\}/, 'name flips near the right edge instead of being cut');
  const state = read('js/core/game-state.js');
  assert.match(state, /function syncLinkMarkerName\(\)/);
  assert.match(state, /label\.textContent=getZeldaDisplayName\(\)/);
  assert.match(read('js/core/story-engine.js'), /syncLinkMarkerName\(\)/);
  assert.match(read('js/account/account-sync.js'), /syncLinkMarkerName\(\)/, 'name follows account switch');
});

test('desktop Link portrait keeps one gold frame, no outer box', () => {
  const css = read('desktop/style.css');
  assert.match(css, /\.link-stage:before\{width:178px;height:178px;border:0;/);
  assert.match(css, /\.link-stage img\{width:168px;height:168px;border:1px solid/);
});
