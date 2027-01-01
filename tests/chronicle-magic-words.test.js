const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const read = f => fs.readFileSync(f, 'utf8');

test('Chronicle magic words: fixed rows and final letter size calculated and locked before reveal, whole text top to bottom one paragraph at a time from first to last in order, random three at a time faster until all words, once per opening/section without sync restart, full-text flash, wrong temporary boot section or row resize, tap skip, reduced motion immediate', () => {
  const js = read('js/interface/style-preview.js');
  assert.match(js, /Chronicle magic words \(2026-12-27\)/);
  assert.match(js, /whole text appears from top\s+to bottom/);
  assert.match(js, /one paragraph\s+at a time, from the first to the last/);
  assert.match(js, /paragraphHasWords&&\/\\n\[ \\t\]\*\\n\/\.test\(part\)/); // blank line = next paragraph
  assert.match(js, /span\.setAttribute\("data-zt-paragraph",String\(paragraph\)\)/);
  assert.doesNotMatch(js, /data-zt-paragraph"\)\)<3/); // never three paragraphs together
  assert.match(js, /for\(var paragraph=0;paragraph<=lastParagraph;paragraph\+\+\)/); // 1st, 2nd, 3rd in order to the end
  assert.match(js, /Number\(span\.getAttribute\("data-zt-paragraph"\)\)===p/); // each paragraph is its own stage
  assert.match(js, /function magicShuffle\(list\)/); // random inside each stage
  assert.doesNotMatch(js, /magicWords\.indexOf\(span\)===-1\)span\.classList\.add\("zt-magic-on"\)/); // no paragraph shown whole from the start
  assert.doesNotMatch(js, /rect\.bottom>0&&rect\.top<viewportH|var viewportH=window\.innerHeight/); // no phone-height measurement
  assert.match(js, /Math\.random\(\)\*\(i\+1\)/); // random order
  assert.match(js, /var perTick=3,tickMs=39/); // three at a time, faster, x3, ~100 words in ~1.3s
  assert.doesNotMatch(js, /totalMs|ticks=30|magicWords\.length\/ticks/); // no 3s cap / no duration scaling
  assert.match(js, /if\(index>=magicWords\.length\)magicFinish\(el\);/); // runs until every word in the whole text
  assert.match(js, /if\(reduced\|\|magicSignedOut\)\{magicReleaseBoot\(\);magicReleaseFairy\(\);magicSetCachedPending\(false\);el\.classList\.remove\("zt-magic-pending"\);return;\}/); // reduced motion/signed-out: immediate once correct state is settled
  assert.match(js, /magicBusy&&!.*closest\("button"\)/); // tap skips, boss button safe
  assert.match(js, /magicBusy&&!el\.querySelector\("\.zt-magic-word"\)/); // late sync re-render is handled
  assert.match(js, /if\(!magicCloudReady\(\)&&!magicSignedOut&&!magicCachedReady\(\)\)\{magicHoldBoot\(\);magicArmPendingFallback\(el\);return;\}/); // verified cache reveals at once; otherwise sparkles on parchment
  assert.match(js, /addEventListener\("zelda:cloud-state-ready"/); // starts once when cloud state is ready
  assert.match(js, /var sameSection=magicSectionIdentity\(\)===magicSectionKey\|\|freshSignature===magicSignature;/);
  assert.match(js, /magicReveal\(el,sameSection\?resumeState:null\);/); // same section resumes exact words, never restarts
  assert.match(js, /data-zt-word-index/); // stable word position
  assert.match(js, /Exact words, exact order/); // no reshuffle on sync
  assert.match(js, /function magicSectionIdentity\(\)/); // section identity, not only text signature
  assert.match(js, /magicFinish\(el,true\);/); // detached spans never count as revealed
  assert.match(read('js/core/story-engine.js'), /storyLine1Html!==lastStoryLine1Html/); // same narrative never rewritten
  assert.match(read('docs/HOW_TO.md'), /χωρίς να εξαφανίζεται ποτέ λέξη που ήδη εμφανίστηκε/);
  assert.doesNotMatch(js, /Restart on the fresh text/);
  assert.match(js, /story-boss-action-wrap/); // boss action never wrapped/hidden
  assert.doesNotMatch(js, /storyChoicesPanel[\s\S]{0,200}disabled/); // choices stay available
  const html = read('index.html');
  assert.match(html, /id="storyLine1" class="story-narrative zt-magic-pending"/); // hidden from first paint, no full-text flash
  assert.match(js, /else el\.classList\.add\("zt-magic-pending"\); \/\* hidden until fixed rows are locked \*\//); // fresh reveal only
  assert.match(js, /magicPrepareFixedRows\(el,magicWords,token,startMagicTimer\)/); // fresh: visible only after fixed rows lock
  assert.match(js, /magicArmPendingFallback/); // blank-parchment fallback if cloud never ready
  const css = read('css/components/animations-all.css');
  assert.match(css, /\.story-narrative\.zt-magic-pending\{visibility:hidden\}/); // layout preserved while hidden
  assert.match(css, /\.story-narrative\.zt-magic-pending\{visibility:visible!important\}/); // reduced motion never hidden
  assert.match(css, /\.zt-magic-word\{opacity:0/); // stable layout, only opacity
  assert.match(css, /\.zt-magic-word\.zt-magic-on\{opacity:1\}/);
  assert.match(css, /\.zt-magic-word\{opacity:1!important\}/); // reduced motion
  assert.match(read('sw.js'), /CACHE_VERSION = '20270101-no-blank-map-labels'/);
  assert.match(html, /id="tab-chronicle" aria-busy="true"/);
  assert.match(html, /tab-view active zt-chronicle-boot-pending/); // neutral parchment from first paint
  assert.match(css, /#tab-chronicle\.zt-chronicle-boot-pending>\*\{visibility:hidden;pointer-events:none\}/); // banner/image/title/counter/choices covered
  assert.match(js, /function magicReleaseBoot\(\)/);
  assert.match(js, /Idempotent: the tab class observer calls magicReveal/); // no boot-cover observer loop
  assert.match(js, /magicReleaseBoot\(\);\s+magicSetCachedPending\(true\);/); // correct frame shows at once
  assert.match(js, /zelda:account-boot-pending/);
  assert.match(js, /zelda:account-boot-signed-out/);
  const account = read('js/account/account-sync.js');
  assert.match(account, /dispatchEvent\(new Event\("zelda:account-boot-pending"\)\)/);
  assert.match(account, /dispatchEvent\(new Event\("zelda:account-boot-signed-out"\)\)/);
  assert.match(read('docs/HOW_TO.md'), /λέξεις σε όλο το κείμενο εμφανίζονται από πάνω προς τα κάτω/);
  assert.match(read('docs/HOW_TO.md'), /μία παράγραφος τη φορά, από την πρώτη μέχρι την τελευταία/);
  assert.match(read('docs/HOW_TO.md'), /τυχαία τρεις-τρεις[\s\S]*ταχύτερα μέχρι να εμφανιστούν όλες/);
  const questsJs=read('js/inventory/quests-inventory.js');
  assert.doesNotMatch(questsJs, /δικαιούσαι|δεν μπλοκάρει ιστορία ή bonus|συνεχίζει αύριο/);
  assert.match(questsJs, /δυσκολία "\+difficulty\+"\/5/);
  const mapNodes=read('js/world/world-map-nodes.js');
  assert.doesNotMatch(mapNodes, /δικαιούσαι|δεν μπλοκάρει|δεν χάνεται ημέρα|Πάτα ΕΝΑΡΞΗ|Πάτα για τα 3 στάδια/);
  assert.match(mapNodes, /images\/enemies\//); // existing enemy photo beside enemy/difficulty
  assert.doesNotMatch(read('docs/HOW_TO.md'), /από την τέταρτη παράγραφο και κάτω το κείμενο είναι κανονικά εκεί/);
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
  assert.match(questsJs, /restoreVerifiedZeldaCachedState[\s\S]*loadQuestIndex[\s\S]*initializeZeldaPlayer/); // cached first, cloud hidden behind magic
  assert.match(questsJs, /cache: "force-cache"/);
  assert.match(read('js/core/story-engine.js'), /cache:"force-cache"/);
    assert.match(css, /zt-chronicle-cached-pending[\s\S]*pointer-events:none/); // actions locked until cloud confirms
  assert.match(read('docs/HOW_TO.md'), /χωρίς κενή χρυσή περγαμηνή ή lag/);

  // Fixed rows first, then words: first-paint reading scale, exact
  // original fonts settled while hidden, stable row geometry across
  // frames, locked typography/width.
  assert.match(html, /display=swap/); // exact original font, never fallback-for-page
  assert.doesNotMatch(html, /display=optional/);
  assert.match(html, /rel="preload" as="font" type="font\/woff2" crossorigin fetchpriority="high" href="https:\/\/fonts\.gstatic\.com\/s\/cinzel\//);
  assert.match(html, /rel="preload" as="font" type="font\/woff2" crossorigin fetchpriority="high" href="https:\/\/fonts\.gstatic\.com\/s\/ebgaramond\//);
  const sw = read('sw.js');
  assert.match(sw, /FONT_CACHE = 'zelda-google-fonts-v1'/); // exact fonts cached across updates
  assert.match(sw, /key !== CACHE_NAME && key !== FONT_CACHE/);
  assert.match(sw, /fonts\.googleapis\.com[\s\S]{0,80}fonts\.gstatic\.com/);
  const route = read('desktop/route.js');
  assert.match(route, /Fixed Chronicle rows from the first paint/);
  assert.match(route, /zeldaTravelerReaderPreferencesV1[\s\S]{0,1200}reader-size-/);
  assert.match(route, /reader-comfort-mode[\s\S]{0,80}zeldaTravelerComfortReadingModeV1/);
  assert.ok(html.indexOf('desktop/route.js') < html.indexOf('class="app-shell"')); // before shell paint
  assert.doesNotMatch(html, /<script\b(?![^>]*\bsrc=)[^>]*>/); // no inline script (CI structure rule)
  assert.doesNotMatch(css, /scrollbar-gutter:stable/); // changed original appearance
  assert.doesNotMatch(css, /text-size-adjust:100%/); // changed original letter size
  assert.match(js, /function magicPrepareFixedRows/);
  assert.match(js, /document\.fonts\.load\(exactFont,"ΑαAa"\)/); // exact computed font/size first
  assert.match(js, /document\.fonts\.load\('700 22px "EB Garamond"'/);
  assert.match(js, /document\.fonts\.load\('700 22px "Noto Serif"'/);
  assert.match(js, /setTimeout\(resolve,1500\)/); // cached instant; cap only for failed font network
  assert.match(js, /Promise\.race\(\[fontWait,timeout\]\)/);
  assert.match(js, /stableFrames>=1\|\|attempts>=8/); // identical rows across frames
  assert.match(js, /function magicRowSignature/);
  assert.match(js, /function magicLockRows/);
  assert.doesNotMatch(js, /\["width",Math\.round\(rect\.width\)\+"px"\]/); // box lock jumped rows at the end
  assert.doesNotMatch(js, /\["min-height",Math\.round\(rect\.height\)\+"px"\]/);
  assert.match(js, /magicUnlockRows\(el\);/);
  assert.match(js, /addEventListener\("resize"[\s\S]{0,700}magicUnlockRows\(el\);[\s\S]{0,300}magicLockRows\(el\)/); // native resize relocks rows, magic continues
  assert.doesNotMatch(js, /addEventListener\("resize"[\s\S]{0,700}magicFinish\(el\)/); // resize must never reveal whole text
  assert.match(read('docs/HOW_TO.md'), /πρώτα διαβάζεται το μέγεθος γραμμάτων από τις ρυθμίσεις, μετά υπολογίζονται και κλειδώνουν οι σταθερές σειρές/);
  assert.match(read('docs/HOW_TO.md'), /καμία αλλαγή μεγέθους ή σειρών δεν γίνεται μετά, ούτε στο τέλος ούτε από συγχρονισμό/);
  assert.match(read('docs/HOW_TO.md'), /χωρίς να σβήνουν οι ήδη εμφανισμένες λέξεις/);
  assert.match(read('docs/HOW_TO.md'), /χωρίς να αλλάζει το μέγεθος ή το ύψος των σειρών/);
  assert.match(read('docs/HOW_TO.md'), /ακριβή αρχική γραμματοσειρά και μέγεθος/);
  assert.match(read('docs/HOW_TO.md'), /τελικό μέγεθος των γραμμάτων από την αρχή μέχρι το τέλος/);
  // Final letter size from the start: preferences re-applied before measuring,
  // so rows never lock small and enlarge when the lock lifts.
  assert.match(js, /function magicEnsureFinalTypography\(\)/);
  assert.match(js, /function magicPrepareFixedRows\(el,spans,token,done\)\{\s+magicEnsureFinalTypography\(\);/);
  assert.match(js, /reader-size-"\+v,p\.size===v/);
  assert.match(js, /zeldaTravelerComfortReadingModeV1/);
  // No sudden erase on sync, same size start-middle-end.
  assert.doesNotMatch(js, /sameSection=[^;]+;\s+el\.classList\.add\("zt-magic-pending"\)/);
  assert.match(js, /Never hide the narrative here: that was the sudden erase/);
  assert.match(js, /var resuming=!!\(resume&&Object\.keys\(resume\.revealed\|\|\{\}\)\.length\);/);
  assert.match(js, /if\(resuming\)el\.classList\.remove\("zt-magic-pending"\);/);
  assert.match(js, /classList\.add\("zt-magic-on","zt-magic-resumed"\)/);
  assert.match(css, /\.zt-magic-word\.zt-magic-resumed\{transition:none\}/);
  assert.match(js, /magicEnsureFinalTypography\(\);\s+magicLockRows\(el\);\s+startMagicTimer\(\);/);
  assert.match(js, /Keep the locked final typography after the last word/);
  assert.doesNotMatch(js, /el\.classList\.remove\("zt-magic-pending"\);\s+magicUnlockRows\(el\);\s+magicReleaseBoot\(\);/);
  assert.match(js, /Agreed order: settings letter size first, then fixed rows are\s+calculated, then words appear, with no change afterwards/);
});
