const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

test('fog of war: visible terrain radius, visited only, real maps HD', () => {
  const src = read('js/world/world-map-nodes.js');
  const m = src.match(/function fogCellOpacity[\s\S]*?\n \}/);
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(m[0] + '\nglobalThis.fog=fogCellOpacity;', ctx);
  assert.equal(ctx.fog(0), 0);
  assert.equal(ctx.fog(8), 0, 'terrain visible around visited/current');
  assert.equal(ctx.fog(13), 0);
  assert.ok(ctx.fog(16) > 0.4 && ctx.fog(16) < 0.6, 'fog gradient');
  assert.equal(ctx.fog(19), 1, 'fog closes to solid black beyond revealed area');
  assert.equal(ctx.fog(20), 1, 'unvisited far areas stay hidden');
  assert.match(src, /zeldaTravelerVisitedLocationsV1/, 'visited tracking');
  assert.match(src, /fogNodes=nodes\.filter/, 'fog from visited, not merely unlocked');
  assert.match(src, /darkmap_hd\.svg/);
  for (const f of ['assets/maps/zelda_map_hd.svg', 'images/darkmap_hd.svg']) {
    const svg = read(f);
    assert.match(svg, /data:image\/webp;base64,/);
    assert.ok(svg.length < 600000, f + ' WebView size');
  }
  // HD maps keep exact original aspect (geography unchanged)
  assert.match(read('assets/maps/zelda_map_hd.svg'), /width="1920" height="1744"/);
  assert.match(read('images/darkmap_hd.svg'), /width="2280" height="2280"/);
});

test('walking Link map marker with reduced motion', () => {
  const src = read('index.html');
  const css = read('css/core/style.css');
  assert.match(src, /world-map-link-marker/);
  assert.match(src, /linkrunningtransparent\.gif/);
  assert.doesNotMatch(read('js/world/world-map-nodes.js'), /linkrunningtransparent\.gif/);
  assert.match(css, /zt-link-walk-bob/);
  assert.match(css, /prefers-reduced-motion:reduce\)\{\.world-map-link-marker\{animation:none\}\}/);
});

test('canonical item acquisition scenes and missions', () => {
  const story = read('story/a_link_to_the_past.txt');
  for (const needle of ['βιβλιοθήκη του χωριού Κακαρίκο', 'Βασιλιάς των Zora', 'σπηλιά ανατολικά της Λίμνης Hylia',
    'γεφύρι δυτικά του Πύργου της Χέρας', 'Quake Fish', 'Μενταγιόν Bombos']) {
    assert.ok(story.includes(needle), needle);
  }
  const engine = read('js/core/story-engine.js');
  assert.match(engine, /story_sidequest_bombos_medallion/);
  assert.match(engine, /story_sidequest_ice_rod/);
  assert.match(engine, /requires_items:\["Book of Mudora","Master Sword","Magic Mirror"\]/);
  assert.match(engine, /requires_items:\["Bombs"\],requires_missing_items:\["Ice Rod"\]/);
});

test('Lost Woods early, Sanctuary container canonical, charm/capacity marked', () => {
  const travel = JSON.parse(read('data/runtime/travel_encounters_v1.json'));
  assert.deepEqual(travel.world_location_unlocks['Lost Woods'], { completedChapter: 1 });
  const quest = read('data/runtime/quest_index_v2.json');
  assert.match(quest, /Heart Container 1\/11 — Sanctuary/);
  const bonus = read('js/features/daily-bonus.js');
  assert.match(bonus, /κίνητρο βημάτων \(canonical: Pond of Happiness\)/);
  assert.match(bonus, /Traveler's Charm · κίνητρο βημάτων \(μη canonical\)/);
});

test('save export/import excludes tokens, validates, backs up', () => {
  const html = read('index.html');
  assert.match(html, /zeldaExportSaveBtn/);
  assert.match(html, /zeldaImportSaveBtn/);
  const src = read('js/interface/style-preview.js');
  assert.match(src, /zelda-traveler-save/);
  assert.match(src, /FORBIDDEN=\/token\|credential\|password\|pin\|PreImportBackup/);
  assert.match(src, /zeldaTravelerPreImportBackupV1/);
  assert.match(src, /ZeldaSaveTransfer/);
});

test('boss and item images exist and are wired', () => {
  const battle = JSON.parse(read('data/runtime/battle_system_v1.json'));
  for (const boss of battle.bosses) {
    assert.match(boss.image, /^images\/bosses\/.+\.svg$/, boss.id);
    assert.ok(fs.existsSync(path.join(root, boss.image)), boss.image);
  }
  const manifest = JSON.parse(read('images/items/manifest.json'));
  const entries = Array.isArray(manifest) ? manifest : Object.values(manifest.items || manifest);
  assert.ok(entries.length >= 30, 'item image coverage ' + entries.length);
  for (const e of entries) {
    const p = typeof e === 'string' ? e : e.path;
    assert.ok(fs.existsSync(path.join(root, p)), p);
  }
});

test('encounter and boss pop-ups show enemy photo with close/prep, no progress loss',()=>{
 const html=read('index.html'),travel=read('js/world/world-travel.js'),story=read('js/core/story-engine.js'),css=read('css/core/style.css');
 assert.match(html,/<dialog class="travel-encounter-card enemy-popup style-01" id="travelEncounterCard"/);
 assert.match(html,/id="travelEncounterImage" loading="lazy"/);
 assert.match(html,/id="travelEncounterCloseBtn"/);
 assert.match(travel,/showModal/);assert.match(travel,/dismissed/);
 assert.match(html,/<dialog class="enemy-popup boss-popup style-01" id="bossEncounterPopup"/);
 assert.match(html,/ΕΠΙΘΕΣΗ \(Έτοιμος!\)/);assert.match(html,/Προετοιμασία \/ Extra Βήματα/);
 assert.match(story,/bossPopupImage/);assert.match(story,/το κλείσιμο δεν χάνει πρόοδο/);
 assert.match(css,/\.enemy-popup::backdrop/);
 assert.match(html,/link-marker-sprite[^>]*linkrunningtransparent\.gif/);
});

test('audit P0 fixes: heart pieces raise maxHearts, titles clean, Bombos needs Master Sword',()=>{
 const inv=read('js/inventory/quests-inventory.js'),story=read('js/core/story-engine.js'),details=read('js/inventory/item-details.js');
 assert.ok(inv.includes('battleState.maxHearts=Math.min(20,(Number(battleState.maxHearts)'));
 assert.ok(details.split(String.fromCharCode(10)).find(l=>l.includes('"Blue Mail"')).includes('Ice Palace'));
 const raw=read('data/runtime/quest_index_v2.json');
 assert.ok(story.indexOf('let title=String(sourceTitle')>=0 && story.slice(story.indexOf('let title=String(sourceTitle'),story.indexOf('let title=String(sourceTitle')+180).includes('trim();'));
 const seg=raw.slice(raw.indexOf('"medallion_bombos"'),raw.indexOf('"medallion_bombos"')+600);
 assert.ok(seg.includes('Master Sword'));
});

test('P0 economy: guaranteed income covers mandatory purchases', () => {
  const engine = read('js/core/story-engine.js');
  const bossIncome = (engine.match(/Rupees 100/g) || []).length * 100;
  const sideIncome = (engine.match(/Rupees 50/g) || []).length * 50;
  assert.ok(bossIncome >= 1000, 'boss/dungeon rupee income ' + bossIncome);
  assert.ok(bossIncome + sideIncome >= 100 + 500 + 100, 'covers mandatory+canonical');
});

test('P1 tiers, fairy bottle, cape gating, checklist derivative', () => {
  const engine = read('js/core/story-engine.js');
  for (const n of ['Golden Sword"))chance+=6','Red Mail"))chance+=4','Mirror Shield"))chance+=2','Magic Cape"))chance+=2']) assert.ok(engine.includes(n), n);
  const inv = read('js/inventory/quests-inventory.js');
  assert.match(inv, />filled\)battleState\.fairies/);
  const quest = JSON.parse(read('data/runtime/quest_index_v2.json'));
  const cape = quest.optional_checklist.flatMap(g=>g.items||[]).find(i=>i.id==='item_magic_cape');
  assert.deepEqual(cape.requires_items, ["Titan's Mitt","Pegasus Boots"]);
});
