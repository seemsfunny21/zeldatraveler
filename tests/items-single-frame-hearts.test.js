const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('item icons keep only their baked gold frame, no second CSS frame', () => {
  const css = read('css/core/style.css');
  const block = css.slice(css.indexOf('ένα χρυσό πλαίσιο'));
  assert.match(block, /#tab-items \.inventory-item-art\.inventory-item-art-image/);
  assert.match(block, /#tab-items \.inventory-item-card\.unlocked \.inventory-item-art\.inventory-item-art-image/);
  assert.match(block, /#tab-items \.zt-hero-slot \.inventory-item-art\.inventory-item-art-image/);
  assert.match(block, /border:0!important;background:transparent!important/);
  assert.match(block, /box-shadow:none!important;filter:none!important/);
});

test('Items hearts: only unlocked visible, undiscovered hidden reserved slots', () => {
  const css = read('css/core/style.css');
  const block = css.slice(css.indexOf('ένα χρυσό πλαίσιο'));
  assert.match(block, /#tab-items \.zt-hero-hearts \.zt-hearts-row \.heart-slot/);
  assert.match(block, /color:transparent!important;-webkit-text-fill-color:transparent!important/);
  assert.match(block, /visibility:hidden/);
  assert.match(block, /width:\.92em;height:\.86em/);
  // heartsHtml still emits 2 rows of 10: red/black unlocked + heart-slot rest
  const js = read('js/core/activity-steps.js');
  assert.match(js, /heart-slot/);
  assert.match(js, /Array\.from\(\{length:10\}/);
  const how = read('docs/HOW_TO.md');
  assert.doesNotMatch(how, /σπασμένες όσες δεν βρήκες/);
});

test('cache/health version bumped', () => {
  assert.match(read('sw.js'), /20261227-animations-all/);
  assert.match(read('supabase/functions/zelda-account/index.ts'), /20261227-animations-all/);
});

test('baked gold frame cropped on all item icons, single card frame', () => {
  const css = read('css/core/style.css');
  const block = css.slice(css.indexOf('crop του baked'));
  assert.match(block, /overflow:hidden!important/);
  assert.match(block, /transform:scale\(1\.42\)/);
});
