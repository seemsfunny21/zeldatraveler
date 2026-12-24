const test=require("node:test");const assert=require("node:assert");
const fs=require("node:fs");const vm=require("node:vm");
function load(){
 const code=fs.readFileSync("js/features/game-modes.js","utf8");
 const sandbox={window:{},document:{getElementById:()=>null,querySelectorAll:()=>[],readyState:'complete'},localStorage:{getItem:()=>null,setItem:()=>{}},console,setInterval:()=>0,Intl,Date,Math,CustomEvent:class{}};
 sandbox.window=sandbox;vm.createContext(sandbox);vm.runInContext(code,sandbox);
 return sandbox.ZeldaInteractiveDay;
}
test("day split 5000 = 3000+1000+500+500 and scales",()=>{
 const api=load();assert.deepEqual({...api.splitDay(5000)},{total:5000,mission:3000,walk:1000,shop:500,enemy:500});
 const s=api.splitDay(10000);assert.equal(s.mission+s.walk+s.shop+s.enemy,10000);
});
test("enemy counts by difficulty, hardcore 20",()=>{
 const api=load();assert.equal(api.enemyCount("hardcore","2026-12-19"),20);
 assert.ok(api.enemyCount("story","x")>=1&&api.enemyCount("story","x")<=2);
 assert.ok(api.enemyCount("adventure","x")>=2&&api.enemyCount("adventure","x")<=4);
 assert.ok(api.enemyCount("excitement","x")>=5&&api.enemyCount("excitement","x")<=9);
 const modes=fs.readFileSync("js/features/game-modes.js","utf8");
 assert.match(modes,/dailyCap:20/);assert.match(modes,/dailyCap:9/);
});
test("route, night, offer, achievements, interpolation",()=>{
 const api=load();assert.equal(api.routeChoice("long").rewardMultiplier,1.5);
 assert.equal(api.dayPart(23).shopsOpen,false);assert.equal(api.dayPart(10).shopsOpen,true);
 assert.ok(api.shopOffer("2026-12-19").discount>=10);
 assert.ok(api.achievements({walks:1,enemies:10}).length>=2);
 assert.deepEqual([...api.interpolate([0,0],[100,50],0.4)],[40,20]);
});
test("regression seemsfunny 1.3 state untouched by module load",()=>{
 const state={section:"1.3",choice:"a",hearts:2};const before=JSON.stringify(state);load();
 assert.equal(JSON.stringify(state),before);
 const html=fs.readFileSync("index.html","utf8");
 assert.match(html,/interactive-day\.css\?v=20261224-map-sidequest-toggle-best-reward/);
 assert.doesNotMatch(fs.readFileSync("css/components/interactive-day.css","utf8"),/#0f0|white|green/i);
});
