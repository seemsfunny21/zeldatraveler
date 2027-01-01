const test=require("node:test"),assert=require("node:assert"),fs=require("node:fs"),path=require("node:path");
const root=path.join(__dirname,"..");
const css=fs.readFileSync(path.join(root,"css/components/animations-all.css"),"utf8");
const jsAll=fs.readFileSync(path.join(root,"js/interface/style-preview.js"),"utf8");
const js=jsAll.slice(jsAll.indexOf("Animations everywhere"));
const index=fs.readFileSync(path.join(root,"index.html"),"utf8");
const sw=fs.readFileSync(path.join(root,"sw.js"),"utf8");
test("animations layer loaded and precached with new cache version",()=>{
  assert.match(index,/animations-all\.css\?v=20270101-battle-options-chronicle/);
  assert.doesNotMatch(index,/animations-all\.js/);
  assert.match(sw,/20270101-battle-options-chronicle/);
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
test("night/evening map overlay is static, never flickers whole map",()=>{
  // Regression 2026-12-29 phone: zt-night overrode weather background but
  // inherited its opacity/transform animation (sun-glow/fog-drift), so the
  // dark overlay over the whole map appeared/disappeared every few seconds.
  assert.match(css,/\.zt-map-fx\.zt-night\{[^}]*animation:none/);
  assert.match(css,/\.zt-map-fx\.zt-evening\{[^}]*animation:none/);
  // ensureMapFx runs on every body mutation; reassigning the same class
  // must not restart the weather animation.
  assert.match(js,/if\(fx\.className!==nextClass\)fx\.className=nextClass/);
  const nodes=fs.readFileSync(path.join(root,"js/world/world-map-nodes.js"),"utf8");
  assert.match(nodes,/function setLayerHtml\(layer,html\)\{if\(layer&&layer\._ztHtml!==html\)/);
  assert.match(nodes,/root\.lastElementChild!==marker/);
});
