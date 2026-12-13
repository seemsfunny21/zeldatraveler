const test = require('node:test');
const assert = require('node:assert/strict');
const reminders = require('../js/features/sidequest-reminders.js');

const pending = [
  { id: 'heart-1', title: 'Piece of Heart', rewards: ['Piece of Heart'] },
  { id: 'bottle-1', title: 'Bottle', rewards: ['Bottle'] }
];

test('does not remind before the first chapter is completed', () => {
  const result = reminders.evaluate({ ready: true, storyReady: false, pending }, {}, Date.now());
  assert.equal(result.shouldShow, false);
  assert.equal(result.reason, 'context-not-ready');
});

test('does not remind for fewer than two available reward-bearing side quests', () => {
  const result = reminders.evaluate({ ready: true, storyReady: true, pending: pending.slice(0, 1) }, {}, Date.now());
  assert.equal(result.shouldShow, false);
  assert.equal(result.reason, 'not-enough-pending-quests');
});

test('shows a reminder when at least two useful side quests remain', () => {
  const result = reminders.evaluate({ ready: true, storyReady: true, pending }, {}, Date.now());
  assert.equal(result.shouldShow, true);
  assert.equal(result.pendingCount, 2);
});

test('does not interrupt an active side quest', () => {
  const result = reminders.evaluate({ ready: true, storyReady: true, activeSideQuest: true, pending }, {}, Date.now());
  assert.equal(result.shouldShow, false);
});

test('respects the three-day reminder cooldown', () => {
  const now = Date.now();
  const state = { nextEligibleAt: new Date(now + reminders.REMINDER_INTERVAL_MS).toISOString() };
  const result = reminders.evaluate({ ready: true, storyReady: true, pending }, state, now);
  assert.equal(result.shouldShow, false);
  assert.equal(result.reason, 'cooldown');
});

test('reminder state is sanitized and does not accept malformed dates', () => {
  const state = reminders.normalizeState({ nextEligibleAt: 'not-a-date', lastSignature: 7 });
  assert.equal(state.nextEligibleAt, null);
  assert.equal(state.lastSignature, '');
});
