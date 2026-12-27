const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = f => fs.readFileSync(f, 'utf8');

test('Chronicle magic words: only first three paragraphs, random, double steady speed until all their words, once per opening/section without sync restart, tap skip, reduced motion immediate', () => {
  const js = read('js/interface/style-preview.js');
  assert.match(js, /Chronicle magic words \(2026-12-27\)/);
  assert.match(js, /only the words in the first\s+three paragraphs/);
  assert.match(js, /paragraphHasWords&&\/\\n\[ \\t\]\*\\n\/\.test\(part\)/); // blank line = next paragraph
  assert.match(js, /span\.setAttribute\("data-zt-paragraph",String\(paragraph\)\)/);
  assert.match(js, /Number\(span\.getAttribute\("data-zt-paragraph"\)\)<3/); // first three only
  assert.doesNotMatch(js, /rect\.bottom>0&&rect\.top<viewportH|var viewportH=window\.innerHeight/); // no phone-height measurement
  assert.match(js, /Math\.random\(\)\*\(i\+1\)/); // random order
  assert.match(js, /var perTick=4,tickMs=117/); // double fixed steady speed, ~100 words in ~3s
  assert.doesNotMatch(js, /totalMs|ticks=30|magicWords\.length\/ticks/); // no 3s cap / no duration scaling
  assert.match(js, /if\(index>=magicWords\.length\)magicFinish\(el\);/); // runs until every word in first three paragraphs
  assert.match(js, /if\(reduced\|\|magicBusy\)return;/); // reduced motion: immediate
  assert.match(js, /magicBusy&&!.*closest\("button"\)/); // tap skips, boss button safe
  assert.match(js, /magicBusy&&!el\.querySelector\("\.zt-magic-word"\)/); // late sync re-render is handled
  assert.match(js, /if\(!magicCloudReady\(\)\)return;/); // waits for account/cloud state on opening
  assert.match(js, /addEventListener\("zelda:cloud-state-ready"/); // starts once when cloud state is ready
  assert.match(js, /var sameSection=freshSignature===magicSignature;/);
  assert.match(js, /magicReveal\(el,sameSection\?revealed:0\);/); // same section resumes, never restarts
  assert.match(js, /var index=Math\.max\(0,Math\.min\(magicWords\.length,Number\(resumeCount\)\|\|0\)\);/);
  assert.doesNotMatch(js, /Restart on the fresh text/);
  assert.match(js, /story-boss-action-wrap/); // boss action never wrapped/hidden
  assert.doesNotMatch(js, /storyChoicesPanel[\s\S]{0,200}disabled/); // choices stay available
  const css = read('css/components/animations-all.css');
  assert.match(css, /\.zt-magic-word\{opacity:0/); // stable layout, only opacity
  assert.match(css, /\.zt-magic-word\.zt-magic-on\{opacity:1\}/);
  assert.match(css, /\.zt-magic-word\{opacity:1!important\}/); // reduced motion
  assert.match(read('sw.js'), /CACHE_VERSION = '20261227-chronicle-magic-no-restart'/);
  assert.match(read('docs/HOW_TO.md'), /λέξεις στις τρεις πρώτες παραγράφους/);
  assert.match(read('docs/HOW_TO.md'), /διπλάσια σταθερή ταχύτητα μέχρι να εμφανιστούν όλες/);
  assert.match(read('docs/HOW_TO.md'), /από την τέταρτη παράγραφο και κάτω/);
  assert.match(read('docs/HOW_TO.md'), /μία φορά ανά άνοιγμα\/ενότητα/);
  assert.match(read('docs/HOW_TO.md'), /χωρίς να ξαναρχίζει από τον συγχρονισμό/);
  assert.match(read('docs/HOW_TO.md'), /ανοίγει αμέσως, χωρίς intro/);
});
