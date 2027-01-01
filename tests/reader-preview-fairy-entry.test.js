const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');

test('chronicle points to the small transparent gold fairy flying left-right in the title gap',()=>{
  assert.match(read('index.html'),/Αν θέλεις να αλλάξει η εμφάνιση, πάτησε στη νεράιδα/);
  assert.match(read('index.html'),/id="storyReaderToggle"[^>]*><img src="\.\/images\/fairy-gold\.svg"/);
  assert.doesNotMatch(read('index.html'),/navifinal\.gif/);
  const css=read('css/theme/style-01-system.css');
  assert.match(css,/storyGoldFairyFly/);assert.match(css,/translate\(-38px/);assert.match(css,/translate\(38px/);
  assert.match(css,/\.story-reader-toggle\{width:min\(100%,210px\)!important;height:68px!important;overflow:visible/);
  assert.match(css,/\.story-reader-toggle img\{width:56px!important;height:64px!important/);
  assert.match(read('images/fairy-gold.svg'),/data:image\/webp;base64,/);
  assert.match(read('sw.js'),/fairy-gold\.svg/);assert.doesNotMatch(read('sw.js'),/navifinal/);
});

test('reading preview buttons work after the dialog moves to body',()=>{
  const js=read('js/account/account-sync.js');
  assert.match(js,/document\.addEventListener\("click"/);
  assert.match(js,/button\.closest\("#ztSettingsReadingDialog"\)/);
  assert.doesNotMatch(js,/!root\.contains\(button\)/);
  const css=read('css/theme/style-01-system.css');
  for(const size of ['small','normal','large','xlarge'])
    assert.match(css,new RegExp('body\\.reader-size-'+size+' \\.zt-settings-dialog \\.reader-preview-content'));
  for(const spacing of ['normal','relaxed','wide','airy'])
    assert.match(css,new RegExp('body\\.reader-spacing-'+spacing+' \\.zt-settings-dialog'));
  assert.match(css,/body\.reader-theme-night \.zt-settings-dialog \.reader-preview-page/);
  assert.match(css,/body\.reader-font-sans \.zt-settings-dialog/);
});

test('guest entry buttons never overlap legacy PIN fields',()=>{
  const css=read('css/theme/style-01-system.css');
  assert.match(css,/\.zt-settings-dialog \.zelda-account-form\{[^}]*grid-template-columns:minmax\(0,1fr\)!important/s);
  assert.match(css,/\.zt-settings-dialog \.account-legacy-fields\{display:none!important\}/);
});

test('no first-visit tour; guide opens only from Settings',()=>{
  const js=read('js/interface/style-preview.js');
  assert.doesNotMatch(js,/zt-first-visit|ΚΑΤΑΛΑΒΑ|zeldaTravelerFirstVisitGuide/);
  assert.match(js,/data-settings-open="guide"/);
});

test('cache version bumped for reader preview batch',()=>{
  assert.match(read('sw.js'),/20270101-gold-fairy/);
  assert.match(read('index.html'),/style-01-system\.css\?v=20270101-gold-fairy/);
});

test('widget bridge sends real goal chapter region per player without sensitive data',()=>{
  const js=read('js/core/activity-steps.js');
  assert.match(js,/saveWidgetState:/);
  assert.match(js,/dailyGoalSteps:getDailyStepGoal\(\)/);
  assert.match(js,/chapter,/);
  assert.match(js,/region,/);
  assert.match(js,/zeldaTravelerActivePlayerId/);
  assert.doesNotMatch(js,/saveWidgetState:[^;]*(token|pin|password)/i);
  assert.match(js,/window\.sendZeldaWidgetState=sendZeldaWidgetState/);
});
