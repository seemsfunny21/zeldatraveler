const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const html=read('index.html'),js=read('js/core/story-engine.js'),css=read('css/core/style.css'),guide=read('docs/HOW_TO.md'),account=read('js/account/account-sync.js');

test('fairy keeps only original and comfort appearances',()=>{
  assert.match(js,/setStoryReaderComfortMode\(!document\.body\.classList\.contains\("reader-comfort-mode"\)\)/);
  assert.match(js,/savedReaderMode=localStorage\.getItem\(STORY_READER_MODE_KEY\)==="1"/);
  assert.doesNotMatch(html,/storyReadingPanel|storyReadingViewport|Τρίτο πάτημα|auto-scroll/);
  assert.doesNotMatch(js,/reader-reading-mode|storyReading|STORY_READING|refreshStoryReadingParagraphs/);
  assert.doesNotMatch(css,/reader-reading-mode|story-reading-panel|story-reading-viewport/);
  assert.doesNotMatch(guide,/λειτουργία ανάγνωσης|ανάγνωση παραγράφου|auto-scroll/);
});

test('reading settings default to largest existing size',()=>{
  assert.match(account,/size: "xlarge"/);
  assert.match(account,/SIZE_DEFAULT_MIGRATION_KEY = "zeldaTravelerReaderSizeXlargeDefaultV1"/);
  assert.match(account,/prefs\.size = "xlarge"/);
  assert.match(html,/<option value="xlarge" selected>Πολύ μεγάλο<\/option>/);
  assert.match(guide,/πολύ μεγάλο μέγεθος \(το μεγαλύτερο\)/);
  assert.match(guide,/μόνο ανάμεσα στις δύο εμφανίσεις, αρχική και άνετη/);
});

test('cache and health version bumped',()=>{
  assert.match(read('sw.js'),/20261227-chronicle-magic-3-paragraphs/);
  assert.match(read('supabase/functions/zelda-account/index.ts'),/20261227-chronicle-magic-3-paragraphs/);
  assert.match(html,/animations-all\.css\?v=20261227-chronicle-magic-3-paragraphs/);
});
