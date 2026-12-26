const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = (p) => fs.readFileSync(p, 'utf8');

function extractFunction(source, name) {
  const start = source.indexOf('function ' + name + '(');
  assert.notEqual(start, -1, name + ' exists');
  const open = source.indexOf('{', start);
  let depth = 0, end = -1;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    if (source[i] === '}' && --depth === 0) { end = i + 1; break; }
  }
  return source.slice(start, end);
}

// Chapter 7 stuck report (test account, 2026-12-17): a player who finishes
// chapter 6 without the Old Man side quest saw no continue button and no
// explanation, and a legacy save that already owns the Magic Mirror could
// not even start that side quest (requires_missing_items), so chapter 7
// stayed locked forever.
test('legacy save past Agahnim with Magic Mirror regains the Old Man event, possession alone does not', () => {
  const game = read('js/core/game-state.js');
  const ctx = vm.createContext({});
  vm.runInContext(extractFunction(game, 'zeldaReachedSwordShieldSection') + extractFunction(game, 'normalizeZeldaSwordShieldState') + extractFunction(game, 'normalizeZeldaCanonGateState') + extractFunction(game, 'migrateZeldaChapterProgress') + ';globalThis.migrate=migrateZeldaChapterProgress;', ctx);

  const stuck = {
    schemaVersion: 12,
    unlockedItems: ['Magic Mirror', 'Master Sword'],
    completedOptionalSteps: [],
    completedMissionSteps: ['book_ch06_sec_05'],
    completedChapters: [1, 2, 3, 4, 5, 6],
    completedStoryEvents: ['agahnim_first_defeated'],
    battleState: { defeatedBosses: ['agahnim_1'] },
  };
  const rescued = ctx.migrate(JSON.parse(JSON.stringify(stuck)));
  assert.ok(
    Array.from(rescued.completedStoryEvents).includes('old_man_route_completed'),
    'schema-12 save already past chapter 6 with the Mirror must not stay locked out of chapter 7'
  );

  const possessionOnly = {
    schemaVersion: 12,
    unlockedItems: ['Magic Mirror'],
    completedOptionalSteps: [],
    completedMissionSteps: [],
    completedChapters: [1, 2, 3],
    completedStoryEvents: [],
    battleState: { defeatedBosses: [] },
  };
  const untouched = ctx.migrate(JSON.parse(JSON.stringify(possessionOnly)));
  assert.equal(
    Array.from(untouched.completedStoryEvents).includes('old_man_route_completed'),
    false,
    'item possession alone must never infer the Old Man completion (no sequence break)'
  );
});

test('chapter gate explains a missing unlock requirement instead of disappearing', () => {
  const game = read('js/core/game-state.js');
  const gate = extractFunction(game, 'renderChapterAccessGate');
  // The blocked-next state must be shown with the specific requirement and
  // a route to the side quests, for every unlock-event chapter.
  assert.match(gate, /missingUnlockEvents/);
  assert.match(gate, /old_man_route_completed/);
  assert.match(gate, /Γέροντα/);
  assert.match(gate, /ΑΠΟΣΤΟΛΕΣ/);
  const account = read('js/account/account-sync.js');
  assert.match(account, /chapterGateContinueBtn[\s\S]{0,400}data-tab="missions"|chapterGateContinueBtn[\s\S]{0,400}missions/);
});

test('chapter gate buttons respect hidden state and touch size', () => {
  const css = read('css/theme/style-01-system.css');
  assert.match(css, /\.chapter-access-actions\[hidden\],#chapterAccessMemberActions\[hidden\]\{display:none!important\}/);
  assert.match(css, /#chapterGateContinueBtn\{width:100%;min-height:48px/);
});


test('completed chapter with an unlocked next chapter advances automatically without a gate popup',()=>{
 const game=read('js/core/game-state.js');
 const gate=extractFunction(game,'renderChapterAccessGate');
 assert.match(gate,/if\(showNext&&!worldTravelState\?\.recovery&&typeof goToZeldaQuest===\"function\"\)/);
 assert.match(gate,/gate\.hidden=true;[\s\S]*?void goToZeldaQuest\(nextIndex\);[\s\S]*?return;/);
 assert.match(gate,/const showBlocked=isEnd&&complete&&hasNext&&!nextUnlocked/);
});
