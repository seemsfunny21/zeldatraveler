const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');

test('chronicle points to the flying white fairy',()=>{
  assert.match(read('index.html'),/Πάτησε στην άσπρη νεράιδα που πετάει για να αλλάξει η διάταξη και το μέγεθος του κειμένου\./);
  assert.match(read('index.html'),/id="storyReaderToggle"[^>]*><img src="\.\/gifs\/navifinal\.gif"/);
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

test('first-visit guide tap anywhere marks seen per player',()=>{
  const js=read('js/interface/style-preview.js');
  assert.match(js,/zeldaTravelerActivePlayerId/);
  assert.match(js,/storageKey \+ playerKey\(\) \+ ":" \+ tab/);
  assert.match(js,/storageKey \+ playerKey\(\) \+ ":" \+ tab/);
  assert.match(js,/if \(!event\.target\.closest\("\.zt-first-visit-close"\)\) close\(true\)/);
});

test('cache version bumped for reader preview batch',()=>{
  assert.match(read('sw.js'),/20261219-no-first-entry-reminder/);
  assert.match(read('index.html'),/style-01-system\.css\?v=20261219-no-first-entry-reminder/);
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
