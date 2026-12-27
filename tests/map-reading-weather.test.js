const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');

test('Map panels follow the common reading scale, default largest',()=>{
  const css=read('css/theme/style-01-system.css');
  const block=css.slice(css.indexOf('/* Map reading scale'));
  assert.ok(block.length>0);
  // Progress, stats, extra steps, shops, equipment, party and region window
  // all use the shared --zt-ui-* scale instead of fixed small sizes.
  for(const sel of [
    '.campaign-progress-head strong',
    '.campaign-progress-foot span',
    '.stat-big',
    '.stat-sub',
    '#worldTravelPanel .world-map-toggle',
    '.daily-bonus-extra-head strong',
    '.daily-bonus-milestone strong',
    '.daily-bonus-milestone small',
    '.town-services-wallet span',
    '.shop-offer-badge',
    '.town-service-card strong',
    '.equipment-durability-heading strong',
    '.equipment-durability-footer span',
    '.party-board-row',
    'dialog.map-travel-confirmation .map-location-choice strong',
    'dialog.map-travel-confirmation .map-location-choice small',
  ]){
    assert.ok(block.includes(sel),sel);
  }
  assert.match(block,/font-size:var\(--zt-ui-size\)!important/);
  assert.match(block,/font-size:var\(--zt-ui-small\)!important/);
  assert.doesNotMatch(block,/font-size:(?:[0-9]|1[0-7])px!important/);
});

test('shop weather line is cream on dark walnut in every reader theme',()=>{
  const css=read('css/theme/style-01-system.css');
  const block=css.slice(css.indexOf('/* Map reading scale'));
  assert.match(block,/#townServicesPanel \.town-conditions\{[^}]*background:linear-gradient\(180deg,#4b311b 0%,#2b1a0e 100%\)!important[^}]*color:#fff6df!important[^}]*font-size:var\(--zt-ui-size\)!important/);
  const how=read('docs/HOW_TO.md');
  assert.match(how,/Όλα τα γράμματα του Χάρτη/);
  assert.match(how,/Ηλιοφάνεια.*κρεμ γράμματα σε σκούρο καφέ style01/);
});

test('map reading weather cache and health version',()=>{
  assert.match(read('sw.js'),/CACHE_VERSION = '20261227-chronicle-magic-3-paragraphs'/);
  assert.match(read('supabase/functions/zelda-account/index.ts'),/20261227-chronicle-magic-3-paragraphs/);
  assert.doesNotMatch(read('index.html'),/20261227-items-compact/);
});
