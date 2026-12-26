const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const root=path.join(__dirname,'..');const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('all 71 sections have substantive narrative; the opening scenes are fully developed',()=>{
 const book=read('story/a_link_to_the_past.txt');
 const parts=book.split(/^Ενότητα (\d+\.\d+):.*$/m);
 const counts={};let count=0;
 for(let i=1;i<parts.length;i+=2){
  count++;
  const words=parts[i+1].split('ΕΠΙΛΟΓΕΣ')[0].split(/\s+/).filter(Boolean).length;
  counts[parts[i]]=words;
  assert.ok(words>=50,parts[i]+' must contain a complete narrative scene');
 }
 assert.equal(count,71);
 assert.ok(counts['1.1']>=300,'opening scene 1.1 is fully developed');
 assert.ok(counts['1.2']>=300,'secret passage scene 1.2 is fully developed');
});
test('preselected choice and detour tradeoff are explicit, no day loss',()=>{const e=read('js/core/story-engine.js');assert.match(e,/ΠΡΟΕΠΙΛΕΓΜΕΝΗ · ΚΑΝΟΝΙΚΗ ΣΥΝΕΧΕΙΑ · ΧΩΡΙΣ ΕΠΙΠΛΕΟΝ ΒΗΜΑΤΑ/);assert.match(e,/ΠΑΡΑΚΑΜΨΗ · ΘΕΛΕΙ .* ΕΠΙΠΛΕΟΝ ΒΗΜΑΤΑ · ΕΧΕΙΣ .* · ΛΕΙΠΟΥΝ .* · ΔΕΝ ΧΑΝΕΤΑΙ ΗΜΕΡΑ/);assert.match(e,/is-default/);assert.doesNotMatch(e,/is-default preselected/);assert.match(e,/skipDailyMark/);});
test('daily milestones count regardless of story choice and dark path automatic',()=>{const d=read('js/features/daily-bonus.js');assert.match(d,/500\/1\.000\/1\.500\/2\.000 όποια επιλογή/);assert.match(d,/darkPathStatus="available"/);assert.doesNotMatch(d,/bottles=Math\.min\(4,\(Number\(battleState\.bottles\)\|\|0\)\+1\)/);});
test('restore preserves milestone applied state (no double grant)',()=>{const g=read('js/core/game-state.js');assert.match(g,/extraStepMilestones:[\s\S]*500,1000,1500,2000/);assert.match(g,/extraStepRewardsApplied:[\s\S]*500,1000,1500,2000/);});
test('Flute and Shovel canonical Dark World placement',()=>{const book=read('story/a_link_to_the_past.txt');const e=read('js/core/story-engine.js');assert.match(e,/"7\.1:2":\{location:"Haunted Grove"/);assert.doesNotMatch(e,/"5\.1:2":\{location:"Haunted Grove"/);assert.match(book,/το αγόρι που έπαιζε κάποτε τη φλογέρα είχε μεταμορφωθεί σε ένα από τα παράξενα δέντρα/);});
test('boss images resolve to existing scene artwork',()=>{const d=JSON.parse(read('data/runtime/battle_system_v1.json'));for(const b of d.bosses){assert.ok(fs.existsSync(path.join(root,b.image)),b.id+' '+b.image);}});
test('Chronicle has only choices, no boss gate CTA info box',()=>{assert.doesNotMatch(read('index.html'),/bossGateCtaBtn|ΜΑΧΗ ΣΤΙΣ ΑΠΟΣΤΟΛΕΣ/);assert.doesNotMatch(read('js/core/story-engine.js'),/bossGateCta/);assert.match(read('index.html'),/id="storyChoicesPanel"/);});
test('milestones auto-grant with a reward window, never Golden Bee or canonical items',()=>{const d=read('js/features/daily-bonus.js');assert.match(d,/queueRewardNotice/);assert.match(d,/Για τα σημερινά/);assert.match(d,/extraStepRewardsApplied/);const claim=d.slice(d.indexOf('function claimMilestone'),d.indexOf('function update('));assert.doesNotMatch(claim,/goldenBees=1|bottles.*\+1/);assert.doesNotMatch(d,/data-claim-milestone/);});
test('Green Tunic is starting equipment',()=>{assert.match(read('js/inventory/quests-inventory.js'),/id:"Green Tunic"[\s\S]*39_green_tunic/);assert.match(read('js/core/game-state.js'),/initial\.unlockedItems=\["Green Tunic"\]/);assert.match(read('js/inventory/item-details.js'),/Πράσινη Ενδυμασία/);});
test('every travel enemy has an image shown in battle',()=>{const d=JSON.parse(read('data/runtime/travel_encounters_v1.json'));for(const e of d.enemies){assert.ok(e.image,e.id);assert.ok(fs.existsSync(path.join(root,e.image)),e.id+' '+e.image);}assert.match(read('index.html'),/travelEncounterImage/);assert.match(read('js/world/world-travel.js'),/travelEncounterImage/);});
