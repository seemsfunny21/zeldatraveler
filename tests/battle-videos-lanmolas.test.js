const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const read=f=>fs.readFileSync(path.join(process.cwd(),f),'utf8');

// Άγγελος: «Ναι, φτιάξε πρώτα Lanmolas νίκη και ήττα» / «Εγκρίνω Lanmolas τοπική εκτέλεση».
// Outcome videos edited from the existing neutral Lanmolas video (weekly generation limit exhausted).
test('lanmolas: boss outcome 5s win/defeat videos wired with fallback',()=>{
 const story=read('js/core/story-engine.js'),guide=read('docs/HOW_TO.md');
 assert.match(story,/OUTCOME_VIDEO_BOSSES=new Set\(\["ball_chain_trooper","armos_knights","lanmolas","moldorm"\]\)/);
 assert.match(story,/lanmolas:"lanmolas"/);
 assert.match(story,/const OUTCOME_VIDEO_MS=5000;/);
 for(const name of ['boss-lanmolas-win','boss-lanmolas-defeat']){
  const b64=(read(`assets/${name}-video.txt`)+read(`assets/${name}-video-2.txt`)).replace(/\s+/g,'');
  const buf=Buffer.from(b64,'base64');
  assert.ok(buf.length>100000&&buf.length<900000,`${name} size ${buf.length}`);
  assert.equal(buf.subarray(4,8).toString('ascii'),'ftyp',name);
 }
 // Neutral fallback still present; defeat returns to prep; guide/marker in sync.
 assert.ok(fs.existsSync(path.join(process.cwd(),'assets/boss-lanmolas-video.txt')));
 assert.match(story,/fallbackSlug:BOSS_VIDEO_FILES\[boss\.id\]/);
 assert.match(story,/playBossOutcomeVideoThen\(foughtBoss,!!won,resolve\)/);
 assert.match(guide,/Lanmolas, Moldorm/);
 assert.match(read('sw.js'),/CACHE_VERSION = '20270101-lanmolas-videos'/);
 assert.match(read('supabase/functions/zelda-account/index.ts'),/20270101-lanmolas-videos/);
});
