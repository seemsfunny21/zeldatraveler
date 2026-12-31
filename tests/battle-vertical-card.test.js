const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');

test('battle card is vertical in portrait: enemy, info, Link stacked, no rotation',()=>{
 const html=read('index.html');
 assert.equal((html.match(/battle-card-body battle-vertical/g)||[]).length,2);
 assert.doesNotMatch(html,/battle-card-body battle-landscape/);
 const theme=read('css/theme/style-01-system.css');
 const block=theme.slice(theme.indexOf('Vertical battle card'));
 assert.match(block,/width:min\(96vw,540px\)!important;height:min\(96dvh,920px\)!important/);
 assert.match(block,/transform:translate\(-50%,-50%\)!important/);
 assert.doesNotMatch(block,/rotate\(90deg\)/);
 assert.match(block,/grid-template-columns:minmax\(0,1fr\)!important/);
 assert.match(block,/grid-template-rows:minmax\(145px,1\.08fr\) auto minmax\(178px,\.92fr\)!important/);
 const card=html.slice(html.indexOf('id="travelEncounterCard"'),html.indexOf('id="travelEncounterContinueBtn"'));
 assert.ok(card.indexOf('battle-enemy-img')<card.indexOf('battle-card-info'));
 assert.ok(card.indexOf('battle-card-info')<card.indexOf('battle-link-side'));
 assert.ok(card.indexOf('id="travelEncounterHearts"')<card.indexOf('battle-link-img'));
 assert.ok(card.indexOf('battle-link-img')<card.indexOf('battle-item-tray'));
});

test('battle result is centred ΝΙΚΗ/ΗΤΤΑ and closes in one second',()=>{
 const travel=read('js/world/world-travel.js');
 assert.match(travel,/resultWord=resultKind==="win"\?"ΝΙΚΗ":resultKind==="retreat"\?"ΥΠΟΧΩΡΗΣΗ":"ΗΤΤΑ"/);
 assert.match(travel,/battle-result-word/);
 assert.match(travel,/battleResultCountdownDeadline=Date\.now\(\)\+1000/);
 assert.doesNotMatch(travel,/battleResultCountdownDeadline=Date\.now\(\)\+3000/);
 const story=read('js/core/story-engine.js');
 assert.match(story,/id="bossPopupResult"|bossPopupResult/);
 assert.match(story,/won\?"ΝΙΚΗ":"ΗΤΤΑ"/);
 assert.match(story,/Κλείσιμο σε 1/);
 assert.match(story,/setTimeout\(\(\)=>\{result\.hidden=true;if\(popup\.open\)popup\.close\(\);\},1000\)/);
 const theme=read('css/theme/style-01-system.css');
 const block=theme.slice(theme.indexOf('Vertical battle card'));
 assert.match(block,/\.battle-result-final\{[\s\S]*?left:50%!important;top:50%!important/);
 assert.match(block,/transform:translate\(-50%,-50%\)!important/);
 assert.match(block,/\.battle-result-word\{[\s\S]*?font-size:clamp\(2\.6rem,13vw,4\.4rem\)/);
});

test('vertical battle cache and health marker',()=>{
 assert.match(read('sw.js'),/CACHE_VERSION = '20261231-vertical-battle'/);
 assert.match(read('supabase/functions/zelda-account/index.ts'),/20261231-vertical-battle/);
 assert.match(read('docs/HOW_TO.md'),/κάθετο παράθυρο/);
 assert.match(read('docs/HOW_TO.md'),/κλείνει μόνο του σε \*\*1 δευτερόλεπτο\*\*/);
});

test('enemy damage 0 shows ΑΠΕΦΥΓΕ, heart only visually dodges',()=>{
 const modes=read('js/features/game-modes.js');
 assert.match(modes,/ev\.miss\|\|!\(Number\(ev\.damage\)>0\)/);
 assert.match(modes,/damageNumber\(overlay,linkPos,"ΑΠΕΦΥΓΕ","is-heal"\)/);
 assert.doesNotMatch(modes,/damageNumber\(overlay,linkPos,"ΑΣΤΟΧΙΑ","is-heal"\)/);
 assert.match(modes,/zt-heart-dodge/);
 assert.match(modes,/heartsHtml\(Math\.ceil\(ev\.linkHearts\),opts\.maxHearts\)/);
 const theme=read('css/theme/style-01-system.css');
 assert.match(theme,/@keyframes zt-heart-dodge\{0%,100%\{opacity:1;transform:scale\(1\)\}45%\{opacity:\.12;transform:scale\(\.35\)\}\}/);
 assert.match(read('docs/HOW_TO.md'),/ζημιά 0.*ΑΠΕΦΥΓΕ/);
});
