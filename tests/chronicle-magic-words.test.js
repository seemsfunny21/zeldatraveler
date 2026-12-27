const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = f => fs.readFileSync(f, 'utf8');

test('Chronicle magic words: only first-screen words, random, steady speed until all visible, tap skip, reduced motion immediate', () => {
  const js = read('js/interface/style-preview.js');
  assert.match(js, /Chronicle magic words \(2026-12-27\)/);
  assert.match(js, /rect\.bottom>0&&rect\.top<viewportH/); // initial screen only
  assert.match(js, /Math\.random\(\)\*\(i\+1\)/); // random order
  assert.match(js, /var perTick=2,tickMs=117/); // fixed steady speed
  assert.doesNotMatch(js, /totalMs|ticks=30|visible\.length\/ticks/); // no 3s cap / no duration scaling
  assert.match(js, /if\(index>=visible\.length\)magicFinish\(el\);/); // runs until every visible word
  assert.match(js, /if\(reduced\|\|magicBusy\)return;/); // reduced motion: immediate
  assert.match(js, /magicBusy&&!.*closest\("button"\)/); // tap skips, boss button safe
  assert.match(js, /story-boss-action-wrap/); // boss action never wrapped/hidden
  assert.doesNotMatch(js, /storyChoicesPanel[\s\S]{0,200}disabled/); // choices stay available
  const css = read('css/components/animations-all.css');
  assert.match(css, /\.zt-magic-word\{opacity:0/); // stable layout, only opacity
  assert.match(css, /\.zt-magic-word\.zt-magic-on\{opacity:1\}/);
  assert.match(css, /\.zt-magic-word\{opacity:1!important\}/); // reduced motion
  assert.match(read('sw.js'), /CACHE_VERSION = '20261227-chronicle-magic-full-screen'/);
  assert.match(read('docs/HOW_TO.md'), /ίδια σταθερή ταχύτητα μέχρι να εμφανιστούν όλες οι ορατές/);
  assert.match(read('docs/HOW_TO.md'), /ανοίγει αμέσως, χωρίς intro/);
});
