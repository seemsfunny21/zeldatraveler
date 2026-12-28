import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('ΜΑΧΗ in Chronicle opens horizontal boss card, attack there, not Missions',()=>{
 const story=read('js/core/story-engine.js'),css=read('css/core/style.css'),html=read('index.html');
 assert.match(story,/bossPopupFightBtn[\s\S]{0,120}?fightBoss\("popup"\)/);
 assert.match(story,/bossFightBtn"\)\.addEventListener\("click",openBossBattle\)/);
 assert.match(story,/function openBossBattle\(\)[\s\S]*?showModal/);
 assert.doesNotMatch(story,/bossPopupFightBtn[\s\S]{0,220}?data-tab=\\"missions\\"/);
 assert.match(css,/#tab-chronicle #bossPanel:not\(\[hidden\]\)\{[\s\S]*?transform:none!important/);
 assert.doesNotMatch(html.slice(html.indexOf('id="tab-missions"'),html.indexOf('id="tab-settings"')),/id="bossPanel"/);
 assert.match(css,/#travelEncounterCard \.battle-main-actions\{position:sticky/);
 assert.match(html,/boss-item-tray/);
});
test('boss battle items are selectable, affect chance and are consumed once',()=>{
 const story=read('js/core/story-engine.js');
 assert.match(story,/data-boss-item/);
 assert.match(story,/selectedBossItems/);
 assert.match(story,/chance\+=item\.bonus/);
 assert.match(story,/thrownItems\.includes\("bomb"\)/);
 assert.match(story,/selectedBossItems\.clear\(\)/);
});
test('second choice shows exact extra steps for every player including Link',()=>{
 const story=read('js/core/story-engine.js'),bonus=read('js/features/daily-bonus.js');
 assert.match(story,/ΘΕΛΕΙ .* ΕΠΙΠΛΕΟΝ ΒΗΜΑΤΑ · ΕΧΕΙΣ .* · ΛΕΙΠΟΥΝ/);
 assert.doesNotMatch(story,/ΔΟΚΙΜΑΣΤΙΚΟΣ LINK · 0/);
 assert.doesNotMatch(bonus,/data-qa-extra/);
});
