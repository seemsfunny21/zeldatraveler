const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const source = read('js/inventory/quests-inventory.js');
const helper = source.match(/\/\/ STEP-FORMULA-HELPER-START([\s\S]*?)\/\/ STEP-FORMULA-HELPER-END/)[1];
const moduleBox = { exports: {} };
new Function('module', 'exports', helper)(moduleBox, moduleBox.exports);
const { calculateStepFormula, stepFormulaAdaptiveGoal } = moduleBox.exports;

test('step estimate is a Settings button opening compact horizontal rows', () => {
  const html = read('index.html');
  const settings = html.indexOf('id="tab-settings"');
  const button = html.indexOf('data-settings-open="estimate"');
  const dialog = html.indexOf('id="ztSettingsStepFormulaDialog"');
  const card = html.indexOf('id="stepFormulaCard"');
  assert.ok(settings < button && button < dialog && dialog < card);
  assert.match(html, /Εκτίμηση βημάτων/);
  assert.match(html, /ΕΛΑΧΙΣΤΑ[\s\S]*ΝΟΡΜΑΛ[\s\S]*ΜΕΓΙΣΤΑ/);
  assert.doesNotMatch(html.slice(html.indexOf('id="tab-missions"'), settings), /stepFormulaCard/);
  assert.match(read('js/account/account-dialogs.js'), /estimate: "ztSettingsStepFormulaDialog"/);
  assert.match(read('css/theme/style-01-system.css'), /step-formula-grid\{display:grid;grid-template-columns:1fr/);
  assert.match(read('css/theme/style-01-system.css'), /\.step-formula-card[\s\S]*#3a2817[\s\S]*#c9a24d/);
  assert.match(source, /renderStepFormula\(\);\n    const preserveMissionsScroll/);
});

test('seemsfunny-like pace exceeds one million normally without requiring it', () => {
  const result = calculateStepFormula({
    alreadySteps: 87559,
    todaySteps: 20615,
    currentGoal: 12000,
    average7: 14000,
    history: [14000, 14000, 14000, 14000, 14000, 14000, 14000],
    remainingSections: 70,
    currentSectionRemaining: 0,
    mandatoryCost: 4000,
    optionalCost: 120000,
    recoveryUncovered: 0
  });
  assert.ok(result.minimum.total > 450000 && result.minimum.total < 650000, result.minimum);
  assert.ok(result.normal.total > 1000000, result.normal);
  assert.ok(result.full.total > result.minimum.total, result.full);
  assert.equal(result.normal.days, 70);
});

test('side quests and bonuses share the extra pool without double counting', () => {
  const covered = calculateStepFormula({
    alreadySteps: 0, todaySteps: 0, currentGoal: 5000, average7: 7000,
    history: [7000], remainingSections: 2, currentSectionRemaining: 5000,
    mandatoryCost: 2000, optionalCost: 4000
  });
  // Full walks goal+2,000 for two days: the 4,000 optional cost is already
  // inside those extra steps and must not be added again.
  assert.equal(covered.full.remaining, 15200);
  const uncovered = calculateStepFormula({
    alreadySteps: 0, todaySteps: 0, currentGoal: 5000, average7: 5000,
    history: [5000], remainingSections: 1, currentSectionRemaining: 5000,
    mandatoryCost: 2000, optionalCost: 6000, recoveryUncovered: 100
  });
  assert.equal(uncovered.minimum.remaining, 7100);
  assert.equal(uncovered.full.remaining, 11100);
});

test('adaptive goal and completed story are bounded', () => {
  assert.equal(stepFormulaAdaptiveGoal([20000, 20000, 20000], 5000), 12000);
  assert.equal(stepFormulaAdaptiveGoal([1000, 1000], 5000), 1000);
  const done = calculateStepFormula({ alreadySteps: 900000, remainingSections: 0 });
  assert.deepEqual(done.minimum, { remaining: 0, total: 900000, days: 0, extraPool: 0 });
});
