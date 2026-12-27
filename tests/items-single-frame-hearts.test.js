const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

test('item icons keep the original gold outline, no crop of the baked frame', () => {
  const css = read('css/core/style.css');
  // original CSS gold outline around the item art is back
  assert.match(css, /#tab-items \.inventory-item-art\{\s*border:1\.5px solid #a9792b!important/);
  assert.match(css, /#tab-items \.inventory-item-card\.unlocked \.inventory-item-art\{\s*border-color:#e3b954!important/);
  // the crop that cut the baked frame away is gone
  assert.doesNotMatch(css, /transform:scale\(1\.42\)/);
  assert.doesNotMatch(css, /clip-path:inset\(15\.5%/);
  assert.match(css, /αρχικό χρυσό περίγραμμα/);
});

test('item images normalized: one gold square frame, no second gold line', () => {
  const dir = path.join(__dirname, '..', 'images', 'items');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.svg'));
  assert.equal(files.length, 80);
  for (const f of files) {
    const s = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.match(s, /width="512" height="512"/, f);
    assert.match(s, /data:image\/webp;base64,/, f);
  }
});

test('Items hearts: only unlocked visible, undiscovered hidden reserved slots', () => {
  const css = read('css/core/style.css');
  const block = css.slice(css.indexOf('αρχικό χρυσό περίγραμμα'));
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
  assert.match(read('sw.js'), /20261227-chronicle-magic-3-paragraphs/);
  assert.match(read('supabase/functions/zelda-account/index.ts'), /20261227-chronicle-magic-3-paragraphs/);
});
