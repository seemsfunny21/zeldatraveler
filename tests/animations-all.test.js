const test=require("node:test"),assert=require("node:assert"),fs=require("node:fs"),path=require("node:path");
const root=path.join(__dirname,"..");
const css=fs.readFileSync(path.join(root,"css/components/animations-all.css"),"utf8");
const jsAll=fs.readFileSync(path.join(root,"js/interface/style-preview.js"),"utf8");
const js=jsAll.slice(jsAll.indexOf("Animations everywhere"));
const index=fs.readFileSync(path.join(root,"index.html"),"utf8");
const sw=fs.readFileSync(path.join(root,"sw.js"),"utf8");
test("animations layer loaded and precached with new cache version",()=>{
  assert.match(index,/animations-all\.css\?v=20261227-remove-reading-large-default/);
  assert.doesNotMatch(index,/animations-all\.js/);
  assert.match(sw,/20261227-remove-reading-large-default/);
  assert.match(sw,/animations-all\.css/);
});
test("map Link weather water fire animations",()=>{
  for(const s of ["zt-link-bob","zt-water-shimmer","zt-fire-flicker","zt-weather-rain","zt-weather-fog","zt-weather-wind","zt-night"])assert.ok(css.includes(s),s);
  assert.match(js,/weatherInfo/);assert.match(js,/mapViewport/);
});
test("chronicle scene and text animations",()=>{
  assert.ok(css.includes("zt-scene-kenburns"));assert.ok(css.includes("zt-text-in"));
  assert.match(js,/storyLine1/);assert.match(js,/storyChoicesPanel/);
});
test("items new glow heart pop missions stamp reward shop rupees bottle",()=>{
  for(const s of ["zt-new-item-glow","zt-heart-pop","zt-stamp-in","zt-reward-pop","zt-rupee-fly","zt-bottle-fill"])assert.ok(css.includes(s),s);
  assert.match(js,/data-buy-ware/);assert.match(js,/data-bottle-content/);assert.match(js,/sidequest-card/);
});
test("battle victory defeat animations, visual only",()=>{
  assert.ok(css.includes("zt-win-glow"));assert.ok(css.includes("zt-lose-shake"));assert.ok(css.includes("zt-coin-burst"));
  assert.match(js,/battle-result/);
  assert.doesNotMatch(js,/battleState|localStorage\.setItem|fetch\(|supabase/i);
});
test("reduced motion disables animations",()=>{
  assert.match(css,/prefers-reduced-motion: reduce/);
  assert.match(js,/prefers-reduced-motion/);
});
