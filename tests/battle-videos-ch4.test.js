const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const read=f=>fs.readFileSync(path.join(process.cwd(),f),'utf8');

// Άγγελος: «Φτιάξε και το κεφάλαιο 4 με βίντεο τις μάχες».
test('ch4: Moldorm boss + road roster outcome 5s win/defeat videos',()=>{
 const story=read('js/core/story-engine.js'),guide=read('docs/HOW_TO.md');
 // Road enemies available by chapter 4 keep outcome form; Moldorm joins bosses.
 assert.match(story,/OUTCOME_VIDEO_ENEMIES=new Set\(\["octorok","moblin","leever","zora"\]\)/);
 assert.match(story,/OUTCOME_VIDEO_BOSSES=new Set\(\["ball_chain_trooper","armos_knights","lanmolas","moldorm"\]\)/);
 assert.match(story,/moldorm:"moldorm"/);
 assert.match(story,/const OUTCOME_VIDEO_MS=5000;/);
 // Outcome assets exist in both base64 parts and decode to mp4 (ftyp).
 for(const name of ['enemy-zora-win','enemy-zora-defeat','boss-moldorm-win','boss-moldorm-defeat']){
  const b64=(read(`assets/${name}-video.txt`)+read(`assets/${name}-video-2.txt`)).replace(/\s+/g,'');
  const buf=Buffer.from(b64,'base64');
  assert.ok(buf.length>100000&&buf.length<900000,`${name} size ${buf.length}`);
  assert.equal(buf.subarray(4,8).toString('ascii'),'ftyp',name);
 }
 // Fallback + prep return + guide/marker.
 assert.match(story,/fallbackSlug:BOSS_VIDEO_FILES\[boss\.id\]/);
 assert.match(story,/playBossOutcomeVideoThen\(foughtBoss,!!won,resolve\)/);
 assert.match(guide,/κεφάλαια 1–4/);assert.match(guide,/Lanmolas, Moldorm/);
 assert.match(read('sw.js'),/CACHE_VERSION = '20270101-battle-options-chronicle'/);
});
