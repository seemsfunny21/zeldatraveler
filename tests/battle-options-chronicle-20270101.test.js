const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
const read=f=>fs.readFileSync(f,'utf8');
test('difficulty renamed and battle auto options presets/ticks exist',()=>{
 const html=read('index.html');
 assert.match(html,/Επίπεδο δυσκολίας/);assert.doesNotMatch(html,/Τρόπος παιχνιδιού/);
 assert.match(html,/ΕΠΙΛΟΓΕΣ ΜΑΧΗΣ/);
 for(const p of ['all','attack','attack-potions','none'])assert.match(html,new RegExp('data-battle-auto-preset="'+p+'"'));
 for(const i of ['boomerang','arrow','bomb','magic','redPotion','bluePotion','greenPotion','fairy','bee','goldenbee'])assert.match(html,new RegExp('data-battle-auto="'+i+'"'));
 for(const label of ['Μπούμερανγκ','Βέλη','Βόμβες','Μαγεία','Κόκκινο φίλτρο','Μπλε φίλτρο','Πράσινο φίλτρο','Νεράιδα σε μπουκάλι','Μέλισσα','Χρυσή μέλισσα'])assert.match(html,new RegExp(label));
});
test('tick gates auto-select and potion/fairy auto use, manual paths remain',()=>{
 const modes=read('js/features/game-modes.js'),travel=read('js/world/world-travel.js'),boss=read('js/core/story-engine.js');
 assert.match(modes,/zeldaTravelerBattleAutoOptionsV1/);assert.match(modes,/battleAutoPotions/);
 assert.match(travel,/isBattleAutoEnabled\?\.\("boomerang"\)/);assert.match(travel,/battleAutoPotions\(battleState\.potions/);
 assert.match(boss,/filter\(id=>window\.ZeldaGameModes\?\.isBattleAutoEnabled/);assert.match(boss,/battleAutoPotions\(battleState\.potions/);
 assert.match(travel,/usedItems\.includes\("fairy"\)/);assert.match(boss,/useFairy\|\|/);
});
test('chronicle head order title fairy black frame, no overlay text on photo',()=>{
 const html=read('index.html');const head=html.slice(html.indexOf('story-chronicle-head'),html.indexOf('storyChapterSummaryPanel'));
 assert.ok(head.indexOf('storySceneTitle')<head.indexOf('storyReaderToggle'));
 assert.ok(head.indexOf('storyReaderToggle')<head.indexOf('story-fairy-note'));
 assert.match(head,/Αν θέλεις να αλλάξει η εμφάνιση, πάτησε στη νεράιδα/);
 const css=read('css/theme/style-01-system.css');assert.match(css,/\.story-fairy-note\{[^}]*background:#050505/);
});
test('cache marker',()=>{assert.match(read('sw.js'),/20270101-battle-options-chronicle/);assert.match(read('supabase/functions/zelda-account/index.ts'),/20270101-battle-options-chronicle/);});
