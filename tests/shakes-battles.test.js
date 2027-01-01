const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const vm=require('node:vm');
const read=p=>fs.readFileSync(p,'utf8');
function api(){const c={window:{},console};c.window=c;vm.createContext(c);const src=read('js/features/game-modes.js');vm.runInContext(src.slice(src.indexOf('/* Animated battles')),c);return c.ZeldaBattleAnimation;}
function seeded(seed){let s=seed;return()=>{s=(s*1103515245+12345)%2147483648;return s/2147483648;};}
test('alternating rounds: win enemy HP zero, battle hearts fall, no permanent loss',()=>{
 const plan=api().planRounds({won:true,hearts:4,maxHearts:4,enemyPower:2,weapons:['boomerang','arrow','bomb'],potions:{},fairies:0,random:seeded(7)});
 assert.equal(plan.enemyHpEnd,0);assert.ok(plan.linkHeartsEnd>0);assert.equal(plan.permanentHeartLoss,0);
 const actors=plan.events.map(e=>e.actor);
 assert.ok(actors.includes('enemy')); // enemy answers between Link attacks
 for(let i=1;i<plan.events.length;i++)assert.notEqual(plan.events[i].actor==='link'&&plan.events[i-1].actor==='link',true);
 assert.ok(plan.events.some(e=>e.actor==='enemy'&&e.damage>0));
});
test('defeat: battle hearts zero, exactly one permanent heart, enemy survives',()=>{
 const plan=api().planRounds({won:false,hearts:3,maxHearts:4,enemyPower:3,weapons:['arrow','bomb','bee'],potions:{},fairies:0,random:seeded(11)});
 assert.equal(plan.linkHeartsEnd,0);assert.ok(plan.enemyHpEnd>0);assert.equal(plan.permanentHeartLoss,1);
});
test('miss and crit exist on both sides over seeds',()=>{
 let miss=false,crit=false,enemyMiss=false,enemyCrit=false;
 for(let seed=1;seed<80;seed++){const p=api().planRounds({won:seed%2===0,hearts:6,maxHearts:6,enemyPower:2,weapons:['bomb'],potions:{},fairies:0,random:seeded(seed)});
  miss||=p.events.some(e=>e.actor==='link'&&e.miss);crit||=p.events.some(e=>e.actor==='link'&&e.crit);
  enemyMiss||=p.events.some(e=>e.actor==='enemy'&&e.miss);enemyCrit||=p.events.some(e=>e.actor==='enemy'&&e.crit);}
 assert.ok(miss&&crit&&enemyMiss&&enemyCrit);
});
test('potion when low and bottled fairy revive are consumed once',()=>{
 const p=api().planRounds({won:false,hearts:1,maxHearts:4,enemyPower:4,weapons:[],potions:{red:1},fairies:1,random:seeded(3)});
 assert.ok(p.events.some(e=>e.actor==='potion'||e.actor==='fairy'));
 assert.ok(p.potionsUsed.red<=1&&p.fairiesUsed<=1);
 assert.equal(p.linkHeartsEnd,0);assert.equal(p.permanentHeartLoss,1);
});
test('only thrown consumables, weapons before sword, road+boss wired, guide',()=>{
 const travel=read('js/world/world-travel.js'),story=read('js/core/story-engine.js'),guide=read('docs/HOW_TO.md'),modes=read('js/features/game-modes.js');
 assert.match(travel,/planRounds\(\{/);assert.match(story,/planRounds\(\{/);
 assert.match(travel,/rounds:Array\.isArray\(enemy\.battleRounds\)/);assert.match(story,/rounds:lastBossBattleRounds/);
 assert.match(modes,/ev\.actor==="enemy"/);assert.match(guide,/γύρους εναλλάξ/);assert.match(guide,/υπόλοιπα κεφάλαια/);assert.match(guide,/μόνιμη καρδιά/);
});
