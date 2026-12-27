const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = f => fs.readFileSync(f, 'utf8');

test('Chronicle magic words: only first three paragraphs, random three at a time faster until all their words, once per opening/section without sync restart, full-text flash or wrong temporary boot section, tap skip, reduced motion immediate', () => {
  const js = read('js/interface/style-preview.js');
  assert.match(js, /Chronicle magic words \(2026-12-27\)/);
  assert.match(js, /only the words in the first\s+three paragraphs/);
  assert.match(js, /paragraphHasWords&&\/\\n\[ \\t\]\*\\n\/\.test\(part\)/); // blank line = next paragraph
  assert.match(js, /span\.setAttribute\("data-zt-paragraph",String\(paragraph\)\)/);
  assert.match(js, /Number\(span\.getAttribute\("data-zt-paragraph"\)\)<3/); // first three only
  assert.doesNotMatch(js, /rect\.bottom>0&&rect\.top<viewportH|var viewportH=window\.innerHeight/); // no phone-height measurement
  assert.match(js, /Math\.random\(\)\*\(i\+1\)/); // random order
  assert.match(js, /var perTick=3,tickMs=58/); // three at a time, faster, ~100 words in ~2s
  assert.doesNotMatch(js, /totalMs|ticks=30|magicWords\.length\/ticks/); // no 3s cap / no duration scaling
  assert.match(js, /if\(index>=magicWords\.length\)magicFinish\(el\);/); // runs until every word in first three paragraphs
  assert.match(js, /if\(reduced\|\|magicSignedOut\)\{magicReleaseBoot\(\);magicSetCachedPending\(false\);el\.classList\.remove\("zt-magic-pending"\);return;\}/); // reduced motion/signed-out: immediate once correct state is settled
  assert.match(js, /magicBusy&&!.*closest\("button"\)/); // tap skips, boss button safe
  assert.match(js, /magicBusy&&!el\.querySelector\("\.zt-magic-word"\)/); // late sync re-render is handled
  assert.match(js, /if\(!magicCloudReady\(\)&&!magicSignedOut&&!magicCachedReady\(\)\)\{magicHoldBoot\(\);magicArmPendingFallback\(el\);return;\}/); // verified cache reveals at once; otherwise sparkles on parchment
  assert.match(js, /addEventListener\("zelda:cloud-state-ready"/); // starts once when cloud state is ready
  assert.match(js, /var sameSection=freshSignature===magicSignature;/);
  assert.match(js, /magicReveal\(el,sameSection\?revealed:0\);/); // same section resumes, never restarts
  assert.match(js, /var index=Math\.max\(0,Math\.min\(magicWords\.length,Number\(resumeCount\)\|\|0\)\);/);
  assert.doesNotMatch(js, /Restart on the fresh text/);
  assert.match(js, /story-boss-action-wrap/); // boss action never wrapped/hidden
  assert.doesNotMatch(js, /storyChoicesPanel[\s\S]{0,200}disabled/); // choices stay available
  const html = read('index.html');
  assert.match(html, /id="storyLine1" class="story-narrative zt-magic-pending"/); // hidden from first paint, no full-text flash
  assert.match(js, /el\.classList\.remove\("zt-magic-pending"\);[\s\S]{0,200}Random order/); // visible only after wrapping
  assert.match(js, /magicArmPendingFallback/); // blank-parchment fallback if cloud never ready
  const css = read('css/components/animations-all.css');
  assert.match(css, /\.story-narrative\.zt-magic-pending\{visibility:hidden\}/); // layout preserved while hidden
  assert.match(css, /\.story-narrative\.zt-magic-pending\{visibility:visible!important\}/); // reduced motion never hidden
  assert.match(css, /\.zt-magic-word\{opacity:0/); // stable layout, only opacity
  assert.match(css, /\.zt-magic-word\.zt-magic-on\{opacity:1\}/);
  assert.match(css, /\.zt-magic-word\{opacity:1!important\}/); // reduced motion
  assert.match(read('sw.js'), /CACHE_VERSION = '20261227-chronicle-boot-fast'/);
  assert.match(html, /id="tab-chronicle" aria-busy="true"/);
  assert.match(html, /tab-view active zt-chronicle-boot-pending/); // neutral parchment from first paint
  assert.match(css, /#tab-chronicle\.zt-chronicle-boot-pending>\*\{visibility:hidden;pointer-events:none\}/); // banner/image/title/counter/choices covered
  assert.match(js, /function magicReleaseBoot\(\)/);
  assert.match(js, /Idempotent: the tab class observer calls magicReveal/); // no boot-cover observer loop
  assert.match(js, /magicReleaseBoot\(\);[\s\S]{0,120}el\.classList\.remove\("zt-magic-pending"\);[\s\S]{0,120}Random order/); // released only after correct words are wrapped
  assert.match(js, /zelda:account-boot-pending/);
  assert.match(js, /zelda:account-boot-signed-out/);
  const account = read('js/account/account-sync.js');
  assert.match(account, /dispatchEvent\(new Event\("zelda:account-boot-pending"\)\)/);
  assert.match(account, /dispatchEvent\(new Event\("zelda:account-boot-signed-out"\)\)/);
  assert.match(read('docs/HOW_TO.md'), /λέξεις στις τρεις πρώτες παραγράφους/);
  assert.match(read('docs/HOW_TO.md'), /τυχαία τρεις-τρεις[\s\S]*ταχύτερα μέχρι να εμφανιστούν όλες/);
  assert.match(read('docs/HOW_TO.md'), /από την τέταρτη παράγραφο και κάτω/);
  assert.match(read('docs/HOW_TO.md'), /μία φορά ανά άνοιγμα\/ενότητα/);
  assert.match(read('docs/HOW_TO.md'), /χωρίς να ξαναρχίζει από τον συγχρονισμό/);
  assert.match(read('docs/HOW_TO.md'), /χωρίς να φαίνεται πρώτα ολόκληρο το κείμενο στο άνοιγμα/);
  assert.match(read('docs/HOW_TO.md'), /χωρίς να φαίνεται προσωρινή λάθος ενότητα όσο φορτώνει ο λογαριασμός/);
  assert.match(read('docs/HOW_TO.md'), /ανοίγει αμέσως, χωρίς intro/);
  const gameState = read('js/core/game-state.js');
  assert.match(account, /hasVerifiedZeldaCachedState/);
  assert.match(account, /zeldaTravelerStateOwnerIdV1[\s\S]*zeldaTravelerCloudPlayerIdV1[\s\S]*readZeldaLocalPlayerSnapshot/); // every ownership marker must agree
  assert.match(gameState, /restoreVerifiedZeldaCachedState/);
  const quests = read('js/inventory/quests-inventory.js');
  assert.match(quests, /restoreVerifiedZeldaCachedState[\s\S]*initializeZeldaPlayer[\s\S]*loadQuestIndex/); // cached first, cloud parallel hidden
  assert.match(quests, /cache: "force-cache"/);
  assert.match(read('js/core/story-engine.js'), /cache:"force-cache"/);
  assert.match(css, /zt-boot-sparkles/); // no blank gold wait without cache
  assert.match(css, /zt-chronicle-cached-pending[\s\S]*pointer-events:none/); // actions locked until cloud confirms
  assert.match(read('docs/HOW_TO.md'), /χωρίς κενή χρυσή περγαμηνή ή lag/);
});
