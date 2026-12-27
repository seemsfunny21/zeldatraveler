const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const html=read('index.html'),js=read('js/core/story-engine.js'),css=read('css/core/style.css'),guide=read('docs/HOW_TO.md');

test('fairy cycles original comfort reading original',()=>{
  assert.match(js,/setStoryReaderMode\(\(storyReaderMode\+1\)%3\)/);
  assert.match(js,/reader-comfort-mode",storyReaderMode===1/);
  assert.match(js,/reader-reading-mode",storyReaderMode===2/);
  assert.match(js,/Επιστροφή στην αρχική εμφάνιση Χρονικού/);
  assert.match(html,/Τρίτο πάτημα: ανάγνωση παραγράφου με αργό auto-scroll/);
});

test('reading mode is one large paragraph per screen',()=>{
  for(const id of ['storyReadingPanel','storyReadingViewport','storyReadingParagraph','storyReadingCounter','storyReadingProgressBar'])
    assert.match(html,new RegExp('id="'+id+'"'));
  assert.match(js,/splitStoryReadingParagraphs/);
  assert.match(js,/split\(\/\\n\\s\*\\n\/\)/);
  assert.match(css,/story-reading-viewport\{[^}]*min-height:min\(46dvh,500px\)/s);
  assert.match(css,/story-reading-paragraph\{[^}]*font-size:clamp\(21px,5\.4vw,27px\)/s);
});

test('auto-scroll speed pause previous next and reduced motion',()=>{
  for(const id of ['storyReadingPrev','storyReadingSlower','storyReadingPause','storyReadingFaster','storyReadingNext','storyReadingSpeed'])
    assert.match(html,new RegExp('id="'+id+'"'));
  assert.match(js,/STORY_READING_SPEEDS=\[0\.5,0\.75,1,1\.25,1\.5,2\]/);
  assert.match(js,/requestAnimationFrame\(tick\)/);
  assert.match(js,/viewport\.scrollTop=startScroll/);
  assert.match(js,/setStoryReadingPaused\(!storyReadingPaused\)/);
  assert.match(js,/prefers-reduced-motion: reduce/);
  assert.match(js,/visibilitychange/);
});

test('reading refresh keeps boss action and choices reachable',()=>{
  assert.match(js,/refreshStoryReadingParagraphs\(\[sceneNarrative,choiceFollowup\]/);
  assert.match(js,/storyReadingAction/);
  assert.match(js,/storyChoicesPanel"\)\?\.scrollIntoView/);
  assert.match(guide,/μία παράγραφο ανά οθόνη με μεγάλα γράμματα και αργό auto-scroll/);
});

test('cache and health version bumped',()=>{
  assert.match(read('sw.js'),/20261227-chronicle-reading/);
  assert.match(read('supabase/functions/zelda-account/index.ts'),/20261227-chronicle-reading/);
  assert.match(html,/animations-all\.css\?v=20261227-chronicle-reading/);
});
