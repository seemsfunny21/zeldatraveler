const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = f => fs.readFileSync(path.join(process.cwd(), f), 'utf8');

const BOSSES = ['armos-knights','lanmolas','moldorm','agahnim-1','helmasaur-king','arrghus','mothula','blind','kholdstare','vitreous','trinexx','agahnim-2','ball-chain-trooper','ganon'];

test('boss neutral video before card (non ch1-3) / outcome video after attack (ch1-3), fullscreen with sound fallback', () => {
  const html = read('index.html');
  assert.match(html, /id="bossVideoScreen" class="boss-video-screen" hidden/);
  assert.match(html, /<video id="bossVideo"[^>]*muted playsinline/);
  assert.doesNotMatch(html.slice(html.indexOf('id="bossVideoScreen"'), html.indexOf('id="bossEncounterPopup"')), /poster=/);
  assert.match(html, /id="bossVideoSound"[^>]*>🔊 Ήχος</);
  const js = read('js/core/story-engine.js');
  for (const id of ['armos_knights','lanmolas','moldorm','agahnim_1','helmasaur_king','arrghus','mothula','blind','kholdstare','vitreous','trinexx','agahnim_2','ball_chain_trooper','ganon']) {
    assert.match(js, new RegExp(id + ':'));
  }
  assert.match(js, /playBossVideoThen\(activeBoss,\(\)=>\{renderBossPanel\(\);show\(\);\}\)/);
  assert.match(js, /!OUTCOME_VIDEO_BOSSES\.has\(activeBoss\.id\)/);
  assert.match(js, /playBossOutcomeVideoThen\(foughtBoss,!!won,resolve\)/);
  assert.match(js, /tryPlay\(true\)/, 'sound attempted first');
  assert.match(js, /video\.muted=!withSound/, 'muted fallback');
  assert.match(js, /boss-video-muted/, 'sound button when muted');
  assert.match(js, /screen\.onclick=finish/, 'tap skips');
  assert.match(js, /prefers-reduced-motion: reduce/);
  assert.match(js, /saveData/);
  assert.match(js, /setTimeout\(finish,9000\)/, 'never blocks the battle');
  const css = read('css/core/style.css');
  assert.match(css, /\.boss-video-screen\{position:fixed;inset:0;z-index:9999;background:#000\}/);
  assert.match(css, /\.boss-video\{[^}]*object-fit:cover[^}]*opacity:0\}/, 'black until playing');
  assert.match(css, /\.boss-video-playing \.boss-video\{opacity:1\}/);
  assert.match(read('sw.js'), /CACHE_VERSION = '20270101-battle-options-chronicle'/);
});

test('fourteen boss video assets are real mp4s with audio, carried as base64 text', () => {
  for (const slug of BOSSES) {
    const text = read('assets/boss-' + slug + '-video.txt') + read('assets/boss-' + slug + '-video-2.txt');
    const buf = Buffer.from(text.replace(/\s+/g, ''), 'base64');
    assert.ok(buf.length > 500000 && buf.length < 2500000, slug + ' size ' + buf.length);
    assert.equal(buf.toString('ascii', 4, 8), 'ftyp', slug);
    assert.ok(buf.includes(Buffer.from('mp4a')), slug + ' audio track');
  }
});
