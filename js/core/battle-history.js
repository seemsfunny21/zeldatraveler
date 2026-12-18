// Shared battle-history bookkeeping.
//
// Every battle gets one unique battleId when it is created. Resolving the
// same battleId twice is rejected, so a double tap, a restored dialog or a
// cloud/local reconciliation can never apply damage or write history twice.
// Each resolved battle records enough detail for the player to verify what
// happened: order, time, enemy, result, win chance, damage, hearts before
// and after, and whether Link was sent home.
(function (global) {
  "use strict";

  let counter = 0;

  function createBattleId(prefix) {
    counter += 1;
    const randomPart = global.crypto && typeof global.crypto.randomUUID === "function"
      ? global.crypto.randomUUID()
      : Date.now().toString(36) + "-" + counter.toString(36) + "-" +
        Math.floor(Math.random() * 0xffffffff).toString(36);
    return String(prefix || "battle") + "-" + randomPart;
  }

  function nextBattleSequence(history) {
    let highest = 0;
    (Array.isArray(history) ? history : []).forEach(entry => {
      const sequence = Math.floor(Number(entry && entry.sequence));
      if (Number.isFinite(sequence) && sequence > highest) highest = sequence;
    });
    return highest + 1;
  }

  function hasResolvedBattle(history, battleId) {
    if (!battleId) return false;
    return (Array.isArray(history) ? history : []).some(
      entry => entry && typeof entry === "object" && entry.battleId === battleId
    );
  }

  // Travel-encounter damage: Link goes home only when the hit empties his
  // hearts. Two 1-heart losses from 3 hearts leave 1 heart and no trip home.
  function applyBattleDamage(hearts, damage) {
    const before = Math.max(0, Math.floor(Number(hearts) || 0));
    const hit = Math.max(0, Math.floor(Number(damage) || 0));
    const remaining = before - hit;
    if (hit > 0 && remaining <= 0) {
      return { heartsBefore: before, damage: hit, heartsAfter: 1, wentHome: true };
    }
    return { heartsBefore: before, damage: hit, heartsAfter: Math.max(0, remaining), wentHome: false };
  }

  function buildBattleHistoryEntry(history, fields) {
    const entry = { ...(fields || {}) };
    if (!entry.battleId) entry.battleId = createBattleId(entry.type === "boss" ? "boss" : "battle");
    entry.sequence = nextBattleSequence(history);
    if (!entry.recordedAt) entry.recordedAt = new Date().toISOString();
    return entry;
  }

  // Returns the recorded entry, or null when this battleId was already
  // resolved and recorded (duplicate resolution attempt).
  function recordBattleHistory(history, fields) {
    if (!Array.isArray(history)) return null;
    const entry = buildBattleHistoryEntry(history, fields);
    if (hasResolvedBattle(history, entry.battleId)) return null;
    history.push(entry);
    return entry;
  }

  const api = {
    createBattleId,
    nextBattleSequence,
    hasResolvedBattle,
    applyBattleDamage,
    buildBattleHistoryEntry,
    recordBattleHistory
  };
  global.ZeldaBattleHistory = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
