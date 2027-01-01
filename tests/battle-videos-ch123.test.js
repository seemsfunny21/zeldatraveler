const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const read=f=>fs.readFileSync(path.join(process.cwd(),f),'utf8');

// Άγγελος approved: «Φτιάξε όλα, ξεκίνα κεφάλαια 1–3».
test('ch1-3 roster: outcome-first 5s win/defeat video replaces Shakes presentation',()=>{
 const story=read('js/core/story-engine.js'),travel=read('js/world/world-travel.js'),guide=read('docs/HOW_TO.md');
 assert.match(story,/OUTCOME_VIDEO_ENEMIES=new Set\(\["octorok","moblin","leever","zora"\]\)/);
 assert.match(story,/OUTCOME_VIDEO_BOSSES=new Set\(\["ball_chain_trooper","armos_knights","lanmolas","moldorm"\]\)/);
 assert.match(story,/const OUTCOME_VIDEO_MS=5000;/);
 assert.match(story,/maxDurationMs:OUTCOME_VIDEO_MS/);
 assert.match(story,/capTimer=window\.setTimeout\(finish,opts\.maxDurationMs\)/);
 // Asset naming: enemy-<id>-win/defeat-video(.txt/-2.txt), boss-<slug>-win/defeat-video
 assert.match(story,/ENEMY_VIDEO_FILES\[id\]\+"-"\+.won/);assert.match(story,/"win":"defeat"/);
 assert.match(story,/BOSS_VIDEO_FILES\[id\]\+"-"\+.won/);
 assert.match(story,/"\.\/assets\/"\+prefix\+"-"\+slug\+"-video\.txt"/);
 assert.match(story,/"\.\/assets\/"\+prefix\+"-"\+slug\+"-video-2\.txt"/);
 const assets=read('assets/README.md');
 for(const name of ['enemy-<id>-win-video.txt','enemy-<id>-defeat-video.txt','boss-<slug>-win-video.txt','boss-<slug>-defeat-video.txt'])assert.ok(assets.includes(name),name);
 // Missing outcome asset -> neutral fallback -> photo/result, never blocks.
 assert.match(story,/fallbackSlug:ENEMY_VIDEO_FILES\[enemyId\]/);
 assert.match(story,/fallbackSlug:BOSS_VIDEO_FILES\[boss\.id\]/);
 assert.match(story,/fetchSlug\(slug\)\.then\(playTexts\)\.catch/);
 assert.match(story,/window\.setTimeout\(finish,12000\)/);
 assert.match(story,/screen\.onclick=finish/,'tap skips');
 assert.match(story,/prefers-reduced-motion: reduce/);
 // Road: outcome branch instead of rounds animation; neutral pre-video only non-roster.
 assert.match(travel,/const outcomeFight=action==="fight"&&!!window\.ZeldaEnemyVideo\?\.isOutcome\?\.\(enemy\.id\)/);
 assert.match(travel,/const animateFight=action==="fight"&&!outcomeFight/);
 assert.match(travel,/window\.ZeldaEnemyVideo\.playOutcome\(enemy\.id,won,resolve\)/);
 assert.match(travel,/!window\.ZeldaEnemyVideo\.isOutcome\(pending\.id\)/);
 assert.match(travel,/outcomeVideoBattleId=enemy\.battleId\|\|enemy\.id/);
 // Boss: outcome branch, card closed under video, neutral pre-video only non-roster.
 assert.match(story,/OUTCOME_VIDEO_BOSSES\.has\(foughtBoss\.id\)/);
 assert.match(story,/playBossOutcomeVideoThen\(foughtBoss,!!won,resolve\)/);
 assert.match(story,/!OUTCOME_VIDEO_BOSSES\.has\(activeBoss\.id\)/);
 // Other chapters keep existing behaviour: rounds still wired for non-roster.
 assert.match(travel,/rounds:Array\.isArray\(enemy\.battleRounds\)/);
 assert.match(story,/rounds:lastBossBattleRounds/);
 assert.match(guide,/κεφάλαια 1–4/);assert.match(guide,/βίντεο 5 δευτερολέπτων/);
 assert.match(guide,/Octorok, Moblin, Zora, Leever/);
 assert.match(guide,/Ball & Chain Trooper, Armos Knights, Lanmolas, Moldorm/);
 assert.match(guide,/υπόλοιπα κεφάλαια/);assert.match(guide,/Shakes & Fidget/);
 assert.match(read('sw.js'),/CACHE_VERSION = '20270101-battle-options-chronicle'/);
});

test('auto-select each battle only while raising chance to 95 cap; sequential consumption kept',()=>{
 const travel=read('js/world/world-travel.js'),story=read('js/core/story-engine.js'),guide=read('docs/HOW_TO.md');
 // Road: every new encounter auto-selects (quantities too), only on a real rise.
 assert.match(travel,/Every new battle auto-selects again/);
 assert.match(travel,/if\(config&&\(Number\(pending\.autoLoadoutVersion\)\|\|0\)<1\)/);
 assert.doesNotMatch(travel,/if\(createdQuantities\)\{\s*for\(const action of \["arrow","bomb"\]\)/);
 assert.match(travel,/chanceFor\(trial,trialQuantities\)<=chanceFor\(chosen,pending\.selectedQuantities\)/);
 assert.match(travel,/for\(const item of \["magic","bee","goldenbee"\]\.filter/);
 // Boss: auto once per attempt, key reset after a fight so the next attempt re-selects.
 assert.match(story,/bossAutoLoadoutKey!==autoKey/);
 assert.match(story,/for\(const id of \["boomerang","arrow","bomb","magic","bee","goldenbee"\]\.filter/);
 assert.match(story,/selectedBossItems\.clear\(\);\s*bossAutoLoadoutKey="";/);
 // Sequential consumption plan still decides thrown items for both forms.
 assert.match(travel,/planRounds\(\{/);assert.match(story,/planRounds\(\{/);
 assert.match(guide,/αυτόματη επιλογή γίνεται ξανά σε κάθε νέα μάχη/);
 assert.match(guide,/σειριακή κατανάλωση/);
});

test('boss defeat (ch1-4) returns to prep ΜΑΧΗ/ΠΡΟΕΤΟΙΜΑΣΙΑ choice',()=>{
 const story=read('js/core/story-engine.js'),guide=read('docs/HOW_TO.md');
 assert.match(story,/Boss defeat returns to the preparation choice/);
 assert.match(story,/fightBtn\.textContent="ΜΑΧΗ"/);
 assert.match(story,/prepBtn\.textContent="ΠΡΟΕΤΟΙΜΑΣΙΑ"/);
 assert.match(guide,/Μετά από ήττα σε αυτούς τους αρχηγούς επιστρέφεις στην προετοιμασία/);
 assert.match(guide,/\*\*ΜΑΧΗ\*\* \/ \*\*ΠΡΟΕΤΟΙΜΑΣΙΑ\*\*/);
});

test('battle reminder notification removed end-to-end on web; owed stay map avatars',()=>{
 const travel=read('js/world/world-travel.js'),guide=read('docs/HOW_TO.md');
 assert.doesNotMatch(travel,/setBattleReminderCount/);
 assert.doesNotMatch(travel,/syncNativeBattleReminders/);
 assert.doesNotMatch(travel,/scheduleBrowserBattleReminder/);
 assert.match(travel,/clearLegacyBattleReminder\(\)/);
 assert.match(travel,/owed enemies stay as map pins, no timed popup or reminder/);
 assert.match(guide,/Δεν υπάρχει ειδοποίηση υπενθύμισης για εκκρεμείς μάχες/);
 assert.match(guide,/ειδοποιήσεις αναβάθμισης της εφαρμογής παραμένουν/);
});
