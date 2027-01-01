const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
test('Chronicle fairy flies an organic curve, never straight left-right',()=>{
 const css=read('css/theme/style-01-system.css');
 assert.doesNotMatch(css,/translate\(-38px,-1px\)\}50%\{transform:translate\(38px/);
 const block=css.match(/@keyframes storyGoldFairyFly\{([\s\S]*?)\n\}/)[1];
 const pts=[...block.matchAll(/translate\((-?\d+)px,(-?\d+)px\) rotate\((-?\d+)deg\)/g)].map(m=>m.slice(1).map(Number));
 assert.ok(pts.length>=10,'many uneven waypoints');
 assert.ok(new Set(pts.map(p=>p[1])).size>=6,'height keeps changing');
 assert.ok(pts.some(p=>p[2]>0)&&pts.some(p=>p[2]<0),'banks both ways');
 assert.match(css,/storyGoldFairyFly 7\.3s/);
 assert.match(css,/prefers-reduced-motion:reduce\)\{#tab-chronicle[^{]*img\{animation:none/);
 assert.match(read('index.html'),/20270101-no-blank-map-labels/);
});
test('map companion and header fairies also wander organically',()=>{
 const day=read('css/components/interactive-day.css');
 assert.match(day,/@keyframes companionFairyFly/);
 assert.match(day,/prefers-reduced-motion:reduce\)\{\.interactive-fairy\{animation:none/);
 const core=read('css/core/style.css');
 assert.match(core,/@keyframes fairyFloat \{[\s\S]*?rotate\(-6deg\)/);
});
