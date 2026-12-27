'use strict';
// BATTLE-HISTORY-HELPER-START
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

  // Final heart layout from the start: always 20 places in two rows of
  // ten. Red = current, black = unlocked but lost; hearts not found yet
  // are invisible reserved slots, so the arrangement never jumps as
  // hearts are earned (Items layout unchanged).
  function heartsHtml(current, max) {
    const cur = Math.max(0, Math.min(20, Math.floor(Number(current) || 0)));
    const mx = Math.max(cur, Math.min(20, Math.floor(Number(max) || cur)));
    const heart = i => i < mx
      ? '<span class="' + (i < cur ? 'heart-full' : 'heart-empty') + '" aria-hidden="true">♥</span>'
      : '<span class="heart-slot" aria-hidden="true">♥</span>';
    const row = start => '<span class="zt-hearts-row">' + Array.from({length:10}, (_, i) => heart(start + i)).join('') + '</span>';
    return row(0) + row(10);
  }

  // Battle hearts: only the hearts Link actually has are visible (red =
  // current, black = unlocked but lost). The remaining places of the
  // final 2x10 layout are invisible reserved slots, so earning hearts
  // fills the same space and never shifts the battle layout.
  function battleHeartsHtml(current, max) {
    const cur = Math.max(0, Math.min(20, Math.floor(Number(current) || 0)));
    const mx = Math.max(cur, Math.min(20, Math.floor(Number(max) || cur)));
    const heart = i => i < mx
      ? '<span class="' + (i < cur ? 'heart-full' : 'heart-empty') + '" aria-hidden="true">♥</span>'
      : '<span class="heart-slot" aria-hidden="true">♥</span>';
    const row = start => '<span class="zt-hearts-row">' + Array.from({length:10}, (_, i) => heart(start + i)).join('') + '</span>';
    return row(0) + row(10);
  }

  const api = {
    heartsHtml,
    battleHeartsHtml,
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
// BATTLE-HISTORY-HELPER-END
/* Το παλιό απλό intro κλείνει ακριβώς όταν ο Link φτάσει στο δεξί τέλος
   του πλαισίου. Η διαδρομή κρατά τουλάχιστον 2,7 δευτερόλεπτα (και
   τουλάχιστον 2 δευτερόλεπτα ορατότητας), περιμένει πλήρη φόρτωση και
   static data, και αν η φόρτωση αργήσει ο Link επιβραδύνει πριν το τέλος
   αντί να φτάσει νωρίς, να κοπεί ή να επαναληφθεί. Το όριο ασφαλείας
   των 12 δευτερολέπτων εμποδίζει κόλλημα στην οθόνη φόρτωσης. */
window.__ztLogoIntroDone = (() => {
  const minimumMs = 2000;
  const traversalMs = 2700;
  const fallbackMs = 12000;
  const endInsetPx = 62;
  const now = () => (
    typeof performance !== "undefined" && typeof performance.now === "function"
      ? performance.now()
      : 0
  );
  const delay = ms => new Promise(resolve => {
    window.setTimeout(resolve, Math.max(0, ms));
  });
  let progress = 0;
  let finishRequested = false;
  let finalStartedAt = null;
  let finalFrom = 0;
  let finalEndsAt = null;
  let completed = false;
  let resolveDone;
  const done = new Promise(resolve => { resolveDone = resolve; });
  const paint = () => {
    const runner = document.querySelector(".zt-boot-runner");
    if (!runner) return;
    runner.style.left = "calc((100% - " + endInsetPx + "px) * " + progress.toFixed(4) + ")";
    runner.dataset.ztBootProgress = progress.toFixed(4);
  };
  const progressBeforeFinish = elapsed => elapsed <= traversalMs
    ? (elapsed / traversalMs) * 0.92
    : Math.min(0.96, 0.92 + 0.04 * (1 - Math.exp(-(elapsed - traversalMs) / 2500)));
  const complete = () => {
    if (completed) return;
    completed = true;
    progress = 1;
    paint();
    window.__ztLogoIntroRunnerProgress = 1;
    window.__ztLogoIntroRunCompletedAt = now();
    document.dispatchEvent(new Event("ztLogoIntroRunComplete"));
    let released = false;
    const release = () => { if (!released) { released = true; resolveDone(); } };
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => requestAnimationFrame(release));
      window.setTimeout(release, 120);
    } else {
      window.setTimeout(release, 32);
    }
  };
  const tick = () => {
    if (completed) return;
    const elapsed = now();
    if (finalEndsAt !== null) {
      const span = Math.max(1, finalEndsAt - finalStartedAt);
      const ratio = Math.min(1, Math.max(0, (elapsed - finalStartedAt) / span));
      progress = finalFrom + (1 - finalFrom) * ratio;
      paint();
      if (ratio >= 1) {
        window.clearInterval(timer);
        complete();
      }
      return;
    }
    progress = Math.max(progress, progressBeforeFinish(elapsed));
    paint();
  };
  const timer = window.setInterval(tick, 16);
  tick();
  const minimumVisible = delay(minimumMs - now());
  const pageLoaded = document.readyState === "complete"
    ? Promise.resolve()
    : new Promise(resolve => window.addEventListener("load", resolve, { once: true }));
  const loadedOrFallback = Promise.race([
    pageLoaded,
    delay(fallbackMs - 400 - now())
  ]);
  const ready = Promise.all([minimumVisible, loadedOrFallback]);
  const finish = () => {
    if (!finishRequested) {
      finishRequested = true;
      ready.then(() => {
        if (completed || finalEndsAt !== null) return;
        const elapsed = now();
        finalStartedAt = elapsed;
        finalFrom = Math.max(progress, progressBeforeFinish(elapsed));
        progress = finalFrom;
        const remainingMs = Math.max(350, (1 - finalFrom) * traversalMs);
        finalEndsAt = Math.max(traversalMs, elapsed + remainingMs);
        if (elapsed >= traversalMs && finalEndsAt - elapsed > 900) finalEndsAt = elapsed + 900;
        tick();
        window.setTimeout(() => {
          window.clearInterval(timer);
          complete();
        }, Math.max(0, finalEndsAt - now()) + 80);
      });
    }
    return done;
  };
  window.__ztFinishLogoIntro = finish;
  window.setTimeout(finish, Math.max(0, fallbackMs - 400 - now()));
  return done;
})();

  const QUEST_INDEX_URL = "./data/runtime/quest_index_v2.json";


  const BATTLE_DATA_URL = "./data/runtime/battle_system_v1.json";
  const STORY_BOOK_URL = "./story/a_link_to_the_past.txt";
  let BATTLE_DATA = { rules: {}, bosses: [] };
  let STORY_SCENES = [];
  let activeBoss = null;
  // Quota/private-mode safe writes: a full or unavailable localStorage must
  // never crash gameplay mid-action (SPEC §3.6/§3.7). The in-memory state
  // stays authoritative for the session and the next successful write
  // persists it; reads below already fall back without deleting saves.
  try {
    const originalSetItem = localStorage.setItem.bind(localStorage);
    localStorage.setItem = (key, value) => {
      try { originalSetItem(key, value); }
      catch (_) {
        // Never lose progress silently: warn once, keep playing, retry next save.
        if(!window.__zeldaStorageWriteFailed){
          window.__zeldaStorageWriteFailed=true;
          console.warn("Zelda local storage write failed; progress may not persist on this device.");
          const status=document.getElementById("activitySyncStatus");
          if(status)status.textContent="Προειδοποίηση: η τοπική αποθήκευση απέτυχε. Η πρόοδος κρατιέται στη μνήμη και θα ξαναδοκιμαστεί.";
        }
      }
    };
  } catch (_) { /* localStorage itself unavailable */ }
  // SPEC §16.4: offline λειτουργία. Guarded so the Android WebView and
  // older browsers without service workers simply skip registration;
  // local progress in localStorage is unaffected either way. (Inline
  // scripts are forbidden by CI, so registration lives in this first
  // classic script.)
  if ("serviceWorker" in navigator && window.isSecureContext) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).then(reg => reg.update()).catch(() => {});
    });
  }
  // Safe localStorage JSON readers shared by the classic scripts loaded after
  // this one. Corrupt or wrong-type values fall back without deleting the
  // stored value, so existing saves are never wiped by a parse failure.
  function readStoredJson(key,fallback){
    try{
      const raw=localStorage.getItem(key);
      if(raw===null)return fallback;
      const value=JSON.parse(raw);
      if(Array.isArray(fallback))return Array.isArray(value)?value:fallback;
      return value&&typeof value==="object"&&!Array.isArray(value)?value:fallback;
    }catch(_){return fallback;}
  }
  function readStoredObject(key){return readStoredJson(key,{});}
  function readStoredArray(key){return readStoredJson(key,[]);}
  function readStoredNumber(key,min=0,max=100000) {
    const value=Number(localStorage.getItem(key));
    return Number.isFinite(value)?Math.max(min,Math.min(max,Math.floor(value))):0;
  }
  function readStoredDateMap(key,booleanValues=false) {
    const value=readStoredObject(key);
    return Object.fromEntries(Object.entries(value).filter(([date,item])=>
      /^\d{4}-\d{2}-\d{2}$/.test(date)&&(booleanValues?item===true:Number.isFinite(Number(item))&&Number(item)>=0)
    ).map(([date,item])=>[date,booleanValues?true:Math.min(100000,Math.floor(Number(item)))]));
  }
  const defaultBattleState={hearts:3,maxHearts:3,fairies:0,usedFairies:0,heartPieces:0,bottles:0,rupees:0,magicPower:100,maxMagic:100,potions:{red:0,green:0,blue:0},bombs:0,maxBombs:10,arrows:0,maxArrows:30,bees:0,goldenBees:0,defeatedBosses:[],retryFromHome:false,deferred:false};
  let battleState=Object.assign({},defaultBattleState,readStoredObject("zeldaTravelerBattleState"));
  const storySceneImage = document.getElementById("storySceneImage");
  const storySceneImg = document.getElementById("storySceneImg");
  const storySceneFallback = document.getElementById("storySceneFallback");
  const storySceneCaption = document.getElementById("storySceneCaption");

  battleState.maxHearts=Math.max(3,Math.min(20,Number(battleState.maxHearts)||Number(battleState.hearts)||3));
  battleState.hearts=Math.max(1,Math.min(battleState.maxHearts,Number(battleState.hearts)||3));
  battleState.maxMagic=Math.max(1,Math.min(100,Number(battleState.maxMagic)||100));
  battleState.magicPower=Math.max(0,Math.min(battleState.maxMagic,Number(battleState.magicPower??battleState.maxMagic)||0));
  battleState.potions=Object.fromEntries(["red","green","blue"].map(key=>[key,Math.max(0,Math.min(4,Number(battleState.potions&&typeof battleState.potions==="object"&&!Array.isArray(battleState.potions)?battleState.potions[key]:0)||0))]));
  battleState.fairies=Math.max(0,Math.min(4,Number(battleState.fairies)||0));
  battleState.usedFairies=Math.max(0,Math.min(1000,Number(battleState.usedFairies)||0));
  battleState.heartPieces=Math.max(0,Math.min(3,Number(battleState.heartPieces)||0));
  battleState.bottles=Math.max(0,Math.min(4,Number(battleState.bottles)||0));
  battleState.rupees=Math.max(0,Math.min(1000000,Number(battleState.rupees)||0));
  if(!Array.isArray(battleState.defeatedBosses))battleState.defeatedBosses=[];
  battleState.maxBombs=Math.max(10,Math.min(50,Number(battleState.maxBombs)||10));
  battleState.maxArrows=Math.max(30,Math.min(70,Number(battleState.maxArrows)||30));
  battleState.bombs=Math.max(0,Math.min(battleState.maxBombs,Number(battleState.bombs)||0));
  battleState.arrows=Math.max(0,Math.min(battleState.maxArrows,Number(battleState.arrows)||0));
  battleState.bees=Math.max(0,Math.min(4,Number(battleState.bees)||0));
  battleState.goldenBees=Math.max(0,Math.min(1,Number(battleState.goldenBees)||0));
  battleState.defeatedBosses=Array.isArray(battleState.defeatedBosses)?battleState.defeatedBosses.filter(id=>typeof id==="string"&&id.trim()&&id.length<=120):[];
  battleState.retryFromHome=!!battleState.retryFromHome;
  battleState.deferred=!!battleState.deferred;
  if(typeof battleState.retryBossId!=="string"||battleState.retryBossId.length>120)delete battleState.retryBossId;
  if(!Number.isFinite(Number(battleState.retryChapter))||Number(battleState.retryChapter)<1||Number(battleState.retryChapter)>14)delete battleState.retryChapter;
  function saveBattleState(){ localStorage.setItem("zeldaTravelerBattleState", JSON.stringify(battleState)); queueGameStateSave(); }
  function bossForChapter(chapter, bossId){
    const bosses = BATTLE_DATA.bosses || [];
    if (bossId) return bosses.find(b => b.id === bossId && !battleState.defeatedBosses.includes(b.id)) || null;
    return bosses.find(b => b.chapter === chapter && !battleState.defeatedBosses.includes(b.id)) || null;
  }
  let storySceneIndex = readStoredNumber("zeldaTravelerStorySceneIndex",0,10000);
  let storySceneSteps = readStoredNumber("zeldaTravelerStorySceneSteps",0,1000000);
  // Backfill proof: the calendar date this exact section first became
  // current. A recorded past day before this date can never advance it.
  let storySceneOpenedDate = /^\d{4}-\d{2}-\d{2}$/.test(localStorage.getItem("zeldaTravelerStorySceneOpenedDate")||"")
    ? localStorage.getItem("zeldaTravelerStorySceneOpenedDate") : "";
  let storySceneOpenedId = String(localStorage.getItem("zeldaTravelerStorySceneOpenedId")||"").slice(0,180);
  let backfillEmergencyRollback20261218 = localStorage.getItem("zeldaTravelerBackfillEmergencyRollback20261218")==="true";
  function markStorySceneOpened(date,sceneId){
    storySceneOpenedDate=/^\d{4}-\d{2}-\d{2}$/.test(String(date||""))?String(date):zeldaLocalDate();
    storySceneOpenedId=String(sceneId||"").slice(0,180);
    localStorage.setItem("zeldaTravelerStorySceneOpenedDate",storySceneOpenedDate);
    localStorage.setItem("zeldaTravelerStorySceneOpenedId",storySceneOpenedId);
  }
  window.markStorySceneOpened=markStorySceneOpened;
  let latestZeldaTodaySteps = 0;
  let campaignStartDate = localStorage.getItem("zeldaTravelerCampaignStartDate") || "";
  let activeSideQuestId = String(localStorage.getItem("zeldaTravelerActiveSideQuestId") || "").trim().slice(0,120);
  let activeSideQuestType = ["mission","checklist","event"].includes(localStorage.getItem("zeldaTravelerActiveSideQuestType")) ? localStorage.getItem("zeldaTravelerActiveSideQuestType") : "";
  let sideQuestProgressById = {};
  let sideQuestTravelProgressById = {};
  sideQuestTravelProgressById = Object.fromEntries(Object.entries(readStoredObject("zeldaTravelerSideQuestTravelProgress")).filter(([key,value])=>typeof key==="string"&&value&&typeof value==="object"&&!Array.isArray(value)&&Number.isFinite(Number(value.progress))&&Number.isFinite(Number(value.required))).map(([key,value])=>[key,{from:String(value.from||"").slice(0,80),to:String(value.to||"").slice(0,80),required:Math.max(0,Math.min(100000,Math.floor(Number(value.required)))),progress:Math.max(0,Math.min(100000,Math.floor(Number(value.progress))))}]));
  let currentAdventureLocation = localStorage.getItem("zeldaTravelerCurrentLocation") || "";
  let storyChoiceSelections = {};
  storyChoiceSelections = Object.fromEntries(Object.entries(readStoredObject("zeldaTravelerStoryChoices")).filter(([id,value])=>typeof id==="string"&&id.length<=180&&typeof value==="string"&&value.length<=240));
  sideQuestProgressById = Object.fromEntries(Object.entries(readStoredObject("zeldaTravelerSideQuestProgress")).filter(([key,value])=>typeof key==="string"&&Number.isFinite(Number(value))&&Number(value)>=0).map(([key,value])=>[key,Math.min(100000,Math.floor(Number(value)))]));
  // Stay unauthenticated until zeldaPlayerMe validates the stored token.
  let activeZeldaPlayerId = "legacy";
  const zeldaAppliedKey = suffix => "zeldaTravelerActivityApplied:" + activeZeldaPlayerId + ":" + suffix;
  const CAMPAIGN_MIN_WALKING_DAY_STEPS = 2000;
  let zeldaWalkingDates = {};
  zeldaWalkingDates = readStoredDateMap(zeldaAppliedKey("walkingDays"),true);
  let latestZeldaActivityRows = [];
  let zeldaAppliedByDate = {};
  let zeldaResetBaselineByDate = {};
  zeldaResetBaselineByDate = readStoredDateMap(zeldaAppliedKey("resetBaselineByDate"));
  let zeldaStoryAdvancedByDate = {};
  zeldaStoryAdvancedByDate = readStoredDateMap(zeldaAppliedKey("storyAdvancedByDate"),true);
  let zeldaSideQuestOnlyDates = {};
  zeldaSideQuestOnlyDates = readStoredDateMap(zeldaAppliedKey("sideQuestOnlyDates"),true);
  // SPEC §6.7: death costs one game day. The consumed date is recorded here:
  // the story cannot advance on that date and it does not count as a walking
  // day toward the 30-day campaign, while items/progress are preserved.
  let zeldaDeathLostDays = readStoredDateMap(zeldaAppliedKey("deathLostDays"),true);
  // User decision 2026-12-13: steps from recent days that did not pass the
  // main story mission are not lost; up to 2,000 per day stay reserved in
  // this pool for the daily bonus / side quest instead of being discarded.
  let zeldaBonusPoolByDate = readStoredDateMap(zeldaAppliedKey("bonusPoolByDate"));
  // One shared 2,000-real-step allowance per calendar day across every
  // optional quest. This ledger prevents chaining quests from reopening the
  // same daily pool after each completion.
  let zeldaSideQuestStepsByDate = readStoredDateMap(zeldaAppliedKey("sideQuestStepsByDate"));
  // Excess steps above the locked 12,000 daily allocation accumulate in a separate, persistent side-quest bank.
  let zeldaSideQuestExtraStepsByDate = readStoredDateMap(zeldaAppliedKey("sideQuestExtraStepsByDate"));
  let zeldaSideQuestExtraStepsLegacyUsedByDate = readStoredDateMap(zeldaAppliedKey("sideQuestExtraStepsLegacyUsedByDate"));
  let zeldaSideQuestExtraStepsTotal = readStoredNumber(zeldaAppliedKey("sideQuestExtraStepsTotal"),0,1000000000);
  let zeldaSideQuestExtraStepsConsumed = readStoredNumber(zeldaAppliedKey("sideQuestExtraStepsConsumed"),0,1000000000);
  let zeldaSideQuestExtraStepsStartDate = /^\d{4}-\d{2}-\d{2}$/.test(localStorage.getItem(zeldaAppliedKey("sideQuestExtraStepsStartDate"))||"") ? localStorage.getItem(zeldaAppliedKey("sideQuestExtraStepsStartDate")) : "";
  function sideQuestExtraStepsAvailable(){return Math.max(0,zeldaSideQuestExtraStepsTotal-zeldaSideQuestExtraStepsConsumed);}
  function calculateSideQuestExtraStepCredit(totalSteps,legacyUsed=0,alreadyCredited=0){
    const excess=Math.max(0,Math.floor(Number(totalSteps)||0)-DAILY_COUNTED_CAP_STEPS);
    const protectedLegacy=Math.min(SIDE_QUEST_MAX_STEPS,Math.max(0,Math.floor(Number(legacyUsed)||0)));
    const eligible=Math.max(0,excess-protectedLegacy);
    return Math.max(0,eligible-Math.max(0,Math.floor(Number(alreadyCredited)||0)));
  }
  function sideQuestBudgetUsed(date){
    const key=String(date||"");
    if(Object.prototype.hasOwnProperty.call(zeldaSideQuestStepsByDate,key))return Math.min(SIDE_QUEST_MAX_STEPS,Math.max(0,Math.floor(Number(zeldaSideQuestStepsByDate[key])||0)));
    // One-time migration: the old pool records the unspent part of the daily
    // allowance. If the date was already processed without a pool, fail closed.
    if(Object.prototype.hasOwnProperty.call(zeldaBonusPoolByDate,key))return Math.max(0,SIDE_QUEST_MAX_STEPS-bonusPoolAmount(zeldaBonusPoolByDate[key]));
    return Object.prototype.hasOwnProperty.call(zeldaAppliedByDate,key)?SIDE_QUEST_MAX_STEPS:0;
  }
  function sideQuestBudgetRemaining(date){return Math.max(0,SIDE_QUEST_MAX_STEPS-sideQuestBudgetUsed(date));}
  function addDaysToDateString(date, days) {
    const parsed = new Date(String(date) + "T12:00:00Z");
    if (Number.isNaN(parsed.getTime())) return String(date);
    parsed.setUTCDate(parsed.getUTCDate() + Math.floor(Number(days) || 0));
    return parsed.toISOString().slice(0, 10);
  }
  function deathLostDayCandidate(today, advancedByDate, lostDays) {
    let candidate = String(today);
    while ((advancedByDate || {})[candidate] === true || (lostDays || {})[candidate] === true) {
      candidate = addDaysToDateString(candidate, 1);
    }
    return candidate;
  }
  function isDeathLostDay(date) { return zeldaDeathLostDays[String(date)] === true; }
  function registerDeathDayLoss() {
    const lostDate = deathLostDayCandidate(zeldaLocalDate(), zeldaStoryAdvancedByDate, zeldaDeathLostDays);
    zeldaDeathLostDays[lostDate] = true;
    localStorage.setItem(zeldaAppliedKey("deathLostDays"), JSON.stringify(zeldaDeathLostDays));
    if (typeof queueGameStateSave === "function") queueGameStateSave();
    return lostDate;
  }
  try {
    zeldaAppliedByDate = readStoredDateMap(zeldaAppliedKey("byDate"));
    if (!Object.keys(zeldaAppliedByDate).length) {
      const legacyDay=localStorage.getItem(zeldaAppliedKey("day"))||"";
      const legacySteps=Math.max(0,Number(localStorage.getItem(zeldaAppliedKey("steps"))||0));
      if(legacyDay&&legacySteps) zeldaAppliedByDate[legacyDay]=legacySteps;
    }
  } catch (_) { zeldaAppliedByDate = {}; }
  let zeldaActivitySyncBusy = false;
  // Locked step math (Άγγελος, 2026-12-20): one game day counts at most
  // 12,000 steps = 5,000 story + 2,000 bonus + 5,000 exploration, and the
  // adventure is 71 story sections, so 71 x 12,000 = 852,000 counted steps.
  const CAMPAIGN_BASE_STAGE_STEPS = 5000;
  const DAILY_STORY_GOAL_STEPS = 5000;
  const DAILY_BONUS_STEPS = 2000;
  const DAILY_EXPLORATION_STEPS = 5000;
  const DAILY_COUNTED_CAP_STEPS = DAILY_STORY_GOAL_STEPS + DAILY_BONUS_STEPS + DAILY_EXPLORATION_STEPS;
  const STORY_SECTION_COUNT = 71;
  const CAMPAIGN_TOTAL_STEPS = STORY_SECTION_COUNT * DAILY_COUNTED_CAP_STEPS; // 852,000
  const CAMPAIGN_MIN_DAYS = 30;
  // SPEC §5: one optional exploration choice costs at most 2,000 extra steps
  // in total, travel included.
  const SIDE_QUEST_MAX_STEPS = 2000;
  function bonusPoolAmount(leftover) {
    return Math.min(SIDE_QUEST_MAX_STEPS, Math.max(0, Math.floor(Number(leftover) || 0)));
  }
  // Personal difficulty range: lower activity is accommodated, while consistently
  // higher activity raises the challenge without making it grow without limit.
  const CAMPAIGN_MIN_STAGE_STEPS = 1000;
  const CAMPAIGN_MAX_STAGE_STEPS = 12000;
  function getCampaignDayNumber() {
    return Object.keys(zeldaWalkingDates || {}).filter(date =>
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      date >= (campaignStartDate || zeldaLocalDate()) &&
      date <= zeldaLocalDate() &&
      zeldaWalkingDates[date] === true &&
      zeldaDeathLostDays[date] !== true
    ).length;
  }
  function getAdaptiveStepMultiplier() {
    const today = zeldaLocalDate();
    // Use up to the last seven completed days, never today's partial total.
    // A seven-day rolling average smooths out unusually active or quiet days.
    const history = (latestZeldaActivityRows || [])
      .filter(row => row && row.activity_date >= (campaignStartDate || today) && row.activity_date < today && zeldaSideQuestOnlyDates[String(row.activity_date)]!==true)
      .sort((a,b) => String(b.activity_date).localeCompare(String(a.activity_date)))
      .slice(0,7);
    if (!history.length) return 1;

    const average = history.reduce(
      (sum,row) => sum + Math.max(0,Math.floor(Number(row.steps)||0)-Math.max(0,Math.floor(Number(zeldaResetBaselineByDate[String(row.activity_date)])||0))), 0
    ) / history.length;

    // A player averaging 2,000 steps gets an 1,800-step stage so
    // normal daily activity can move the story forward. The target returns
    // smoothly to the 5,000-step baseline at 5,000/day, then rises for
    // more active players: 13,000 -> 9,800 and 15,000 -> 11,000.
    let raw;
    if (average <= 2000) {
      raw = Math.max(CAMPAIGN_MIN_STAGE_STEPS, average * 0.9);
    } else if (average <= CAMPAIGN_BASE_STAGE_STEPS) {
      raw = 1800 + (average - 2000) * (3200 / 3000);
    } else {
      raw = Math.min(CAMPAIGN_MAX_STAGE_STEPS,
        CAMPAIGN_BASE_STAGE_STEPS + (average - CAMPAIGN_BASE_STAGE_STEPS) * 0.6);
    }

    const target = Math.max(CAMPAIGN_MIN_STAGE_STEPS,
      Math.min(CAMPAIGN_MAX_STAGE_STEPS, Math.round(raw / 50) * 50));
    return target / CAMPAIGN_BASE_STAGE_STEPS;
  }
  // Freeze the adaptive difficulty for the lifetime of a story section. This
  // prevents a refreshed activity history or a new calendar day from changing
  // the required steps underneath progress already earned in that section.
  let storySceneStepMultiplier = null;
  function getCurrentStorySceneStepMultiplier() {
    if (!Number.isFinite(Number(storySceneStepMultiplier)) || Number(storySceneStepMultiplier) <= 0) {
      storySceneStepMultiplier = getAdaptiveStepMultiplier();
      localStorage.setItem("zeldaTravelerStorySceneStepMultiplier", String(storySceneStepMultiplier));
    }
    return Math.max(0.2, Math.min(2.4, Number(storySceneStepMultiplier)));
  }
  // Locked math: story/side-quest step targets are fixed, never scaled by
  // an adaptive pace multiplier. The name stays for existing call sites
  // (quests-inventory side-quest budget); it now returns the target as-is.
  // Consistency incentives (+15/+20/+30% exploration credit in
  // daily-bonus.js) are separate and remain.
  function scaleAdaptiveStepTarget(value) {
    const base = Math.max(0, Math.floor(Number(value) || 0));
    return base;
  }
  // Link is a normal daily player on the hardest difficulty. His only
  // special rule: every day starts from zero and is automatically filled
  // with a best-player total; yesterday's steps never carry over.
  const LINK_QA_PLAYER_ID = "3aaf79d3-8097-48a9-9a6b-0785855ca696";
  function isLinkQaPlayer() {
    try { return localStorage.getItem("zeldaTravelerActivePlayerId") === LINK_QA_PLAYER_ID; }
    catch (_) { return false; }
  }
  window.isLinkQaPlayer = isLinkQaPlayer;
  const LINK_DAILY_STEPS = 20000;
  window.LINK_DAILY_STEPS = LINK_DAILY_STEPS;
  function linkDailyActivityRows(today) {
    return isLinkQaPlayer() ? [{activity_date:today,steps:LINK_DAILY_STEPS}] : null;
  }
  window.linkDailyActivityRows = linkDailyActivityRows;

  function getSceneStepTarget(scene) {
    if (!scene) return 0;
    // Fixed story target (5,000 for every section), never adaptive.
    if (Array.isArray(scene.step_stages) && scene.step_stages.length) {
      return scene.step_stages.reduce((sum, stage) => sum + Math.max(0, Math.floor(Number(stage.target) || 0)), 0);
    }
    return Math.max(0, Math.floor(Number(scene.step_target) || 0));
  }
  function getSceneStepStage(scene, progress) {
    const stages = Array.isArray(scene?.step_stages) ? scene.step_stages : [];
    if (!stages.length) return null;
    let offset = 0;
    for (const stage of stages) {
      const target = Math.max(0, Math.floor(Number(stage.target) || 0));
      if (progress < offset + target) {
        return { title: stage.title || "Επόμενο βήμα", target, progress: Math.max(0, Math.min(target, progress - offset)), remaining: Math.max(0, offset + target - progress) };
      }
      offset += target;
    }
    return { title: stages[stages.length - 1].title || "Ολοκληρώθηκε", target: 0, progress: 0, remaining: 0 };
  }
  // Locked math: the daily story goal is a fixed 5,000 steps for every
  // player and every day (no adaptive goal). The other 7,000 counted
  // steps of the day are the 2,000 bonus and 5,000 exploration.
  function getDailyStepGoal() {
    return DAILY_STORY_GOAL_STEPS;
  }
  // Adventure progress is reconstructed from story progress, never from
  // raw activity history (Άγγελος, 2026-12-20): the section the player
  // has reached counts as that adventure day, worth one full counted
  // day (12,000 = 5,000 story + 2,000 bonus + 5,000 exploration). A
  // player at section 1.3 (1.1 and 1.2 completed, 1.3 current) therefore
  // shows exactly 3 x 12,000 = 36,000 / 852,000, whatever today's steps
  // or the raw history (e.g. 93,599) say. Edges stay exact: 0 before
  // the adventure starts (no completed section and no steps today) and
  // 852,000 at the end (71 sections x 12,000, never 72 x 12,000: the
  // current section is the last counted day, completing it adds no
  // extra day). Pure read: no save/item/heart/rupee is touched, and
  // re-running it always yields the same number (idempotent).
  function adventureProgressSteps(todayEarnedSteps, advancedToday) {
    if (!Array.isArray(STORY_SCENES) || !STORY_SCENES.length) return null;
    const sceneIds = new Set(STORY_SCENES.map(scene => String(scene && scene.id)));
    let completed = 0;
    try {
      const done = typeof completedMissionSteps !== "undefined" ? completedMissionSteps : null;
      if (done && typeof done.forEach === "function") {
        done.forEach(id => { if (sceneIds.has(String(id))) completed += 1; });
      }
    } catch (_) { /* completed set not ready yet: show today only */ }
    completed = Math.min(STORY_SECTION_COUNT, completed);
    const todayEarned = Math.max(0, Math.floor(Number(todayEarnedSteps) || 0));
    if (completed >= STORY_SECTION_COUNT) return CAMPAIGN_TOTAL_STEPS;
    // Before the first section is reached with any steps, show 0; once
    // the adventure has started, the current section is the counted day.
    const started = completed > 0 || todayEarned > 0 || advancedToday === true;
    if (!started) return 0;
    const adventureDays = Math.min(STORY_SECTION_COUNT, completed + 1);
    return Math.min(CAMPAIGN_TOTAL_STEPS, adventureDays * DAILY_COUNTED_CAP_STEPS);
  }
  let lastZeldaWidgetState="";
  // Android widget bridge: real daily goal/progress, chapter and region for
  // the signed-in player only. No token, PIN, name or other sensitive data.
  function sendZeldaWidgetState(){
    const bridge=window.ZeldaNative;
    if(!bridge||typeof bridge.postMessage!=="function")return false;
    let playerId="";
    try{playerId=localStorage.getItem("zeldaTravelerActivePlayerId")||"";}catch(_){}
    // Per-player only: never publish the previous player's map/battle/story
    // while a freshly signed-in account is still loading its cloud state.
    if(!playerId||localStorage.getItem("zeldaTravelerStateOwnerIdV1")!==playerId||
       window.ZeldaAccountSyncState?.isCloudStateReady?.()!==true)return false;
    const today=zeldaLocalDate();
    const baseline=Math.max(0,Math.floor(Number(zeldaResetBaselineByDate[today])||0));
    const todaySteps=Math.max(0,Math.floor(Number(latestZeldaTodaySteps)||0)-baseline);
    const chapter=Math.max(1,Math.min(14,Number(QUESTS?.[activeQuestIndex]?.chapter)||1));
    const region=String((typeof getCurrentAdventureLocation==="function"?getCurrentAdventureLocation():"")||currentAdventureLocation||"Link's House").slice(0,80);
    const visited=(typeof readStoredArray==="function"?readStoredArray("zeldaTravelerVisitedLocationsV1"):[])
      .filter(x=>typeof x==="string"&&x.length<=80).slice(-80);
    const nodes=window.ZeldaWorldMapNodes?.list?.()||[];
    const node=nodes.find(item=>(item.name===region||item.destination_name===region)&&item.world===(chapter>=7?"dark":"light"))||
      nodes.find(item=>item.name===region||item.destination_name===region)||null;
    const mapWorld=node?.world==="dark"?"dark":"light";
    const mapX=Array.isArray(node?.point)?Math.max(0,Math.min(100,Number(node.point[0])||0)):50;
    const mapY=Array.isArray(node?.point)?Math.max(0,Math.min(100,Number(node.point[1])||0)):50;
    const bonusClaimed=[...new Set((dailyAdventureState?.[today]?.extraStepRewardsApplied||[])
      .map(Number).filter(value=>[500,1000,1500,2000].includes(value)))].sort((a,b)=>a-b);
    const pending=(typeof worldTravelState!=="undefined"&&worldTravelState?.pendingEncounter&&!worldTravelState.pendingEncounter.resolved)
      ?worldTravelState.pendingEncounter:null;
    const bossPopup=document.getElementById("bossEncounterPopup");
    const bossActive=!!bossPopup?.open;
    const battleActive=!!pending||bossActive;
    const battleEnemy=String(pending?.name||(bossActive&&typeof activeBoss!=="undefined"?activeBoss?.name:"")||"").slice(0,80);
    const chanceText=pending?document.getElementById("travelEncounterChance")?.textContent:
      bossActive?document.getElementById("bossPopupChance")?.textContent:"";
    const battleChance=battleActive?Math.max(0,Math.min(100,parseInt(chanceText,10)||0)):-1;
    const battleTarget=pending?"map":bossActive?"chronicle":"chronicle";
    const scene=(typeof STORY_SCENES!=="undefined"&&Array.isArray(STORY_SCENES))
      ?STORY_SCENES.filter(item=>item.chapter===chapter)[storySceneIndex]:null;
    const chronicleTitle=String(scene?.title||document.getElementById("storySceneTitle")?.textContent||"").slice(0,100);
    const chronicleExcerpt=String(scene?.story||"").replace(/\s+/g," ").trim().slice(0,240);
    const payload={
      playerId,
      dailyGoalSteps:getDailyStepGoal(),
      todaySteps,
      chapter,
      region,
      visited,
      mapWorld,
      mapX,
      mapY,
      bonusClaimed,
      battleActive,
      battleEnemy,
      battleChance,
      battleTarget,
      chronicleTitle,
      chronicleExcerpt,
      updatedAt:new Date().toISOString()
    };
    const dedupKey=JSON.stringify({...payload,updatedAt:""});
    if(dedupKey===lastZeldaWidgetState)return true;
    lastZeldaWidgetState=dedupKey;
    const message="saveWidgetState:"+JSON.stringify(payload);
    bridge.postMessage(message);
    return true;
  }
  window.sendZeldaWidgetState=sendZeldaWidgetState;
  window.clearZeldaWidgetState=()=>{lastZeldaWidgetState="";try{window.ZeldaNative?.postMessage?.("clearWidgetState");}catch(_){}};
  function renderTodayStepProgress(){
    const total=Math.max(0,Math.floor(Number(latestZeldaTodaySteps)||0));
    const label=document.getElementById("todayStepsTotal");
    const fill=document.getElementById("todayStepsProgressFill");
    const baseline=Math.max(0,Math.floor(Number(zeldaResetBaselineByDate[zeldaLocalDate()])||0));
    const earned=Math.max(0,total-baseline);
    const counted=Math.min(earned,12000);
    if(label) label.textContent=counted.toLocaleString("el-GR")+" / 12.000";
    if(fill) fill.style.width=(counted/12000*100)+"%";
  }
  function renderCampaignProgress(rows) {
    if (!campaignStartDate) {
      campaignStartDate = zeldaLocalDate();
      localStorage.setItem("zeldaTravelerCampaignStartDate", campaignStartDate);
      queueGameStateSave();
    }
    const today = zeldaLocalDate();
    const campaignRows = (rows || []).filter(row => row.activity_date >= campaignStartDate && row.activity_date <= today);
    const stepsEarnedSinceReset = row => Math.max(0, Math.floor(Number(row.steps) || 0) - Math.max(0, Math.floor(Number(zeldaResetBaselineByDate[String(row.activity_date)]) || 0)));
    let walkingDaysChanged = false;
    for (const row of campaignRows) {
      const date = String(row.activity_date);
      if(zeldaSideQuestOnlyDates[date]===true){
        if(zeldaWalkingDates[date]===true){delete zeldaWalkingDates[date];walkingDaysChanged=true;}
        continue;
      }
      if (stepsEarnedSinceReset(row) >= CAMPAIGN_MIN_WALKING_DAY_STEPS && zeldaWalkingDates[date] !== true) {
        zeldaWalkingDates[date] = true;
        walkingDaysChanged = true;
      }
    }
    if (walkingDaysChanged) {
      localStorage.setItem(zeldaAppliedKey("walkingDays"), JSON.stringify(zeldaWalkingDates));
      queueGameStateSave();
    }
    const activeDays = getCampaignDayNumber();
    const adaptiveTarget = getDailyStepGoal(); // fixed 5,000 story goal
    const todayRow = campaignRows.find(row => String(row.activity_date) === today);
    const todayEarned = todayRow ? stepsEarnedSinceReset(todayRow) : Math.max(0, Math.floor(Number(latestZeldaTodaySteps)||0) - Math.max(0, Math.floor(Number(zeldaResetBaselineByDate[today])||0)));
    if (window.ZeldaEquipment && typeof window.ZeldaEquipment.recordDailyStatus === "function") {
      window.ZeldaEquipment.recordDailyStatus(today, todayEarned >= adaptiveTarget);
    }
    if (window.ZeldaDailyBonus && typeof window.ZeldaDailyBonus.syncHistory === "function") {
      // Last-week consistency streak counts synced step history, including
      // days the app was never opened (user decision 2026-12-13).
      window.ZeldaDailyBonus.syncHistory(
        campaignRows.map(row => ({ date: String(row.activity_date), earnedSteps: stepsEarnedSinceReset(row) })),
        today, adaptiveTarget);
    }
    if (window.ZeldaDailyBonus && typeof window.ZeldaDailyBonus.update === "function") {
      window.ZeldaDailyBonus.update(today, todayEarned, adaptiveTarget);
    }
    if (window.ZeldaWorldTravel && typeof window.ZeldaWorldTravel.updateFromRows === "function") {
      window.ZeldaWorldTravel.updateFromRows(campaignRows);
    }
    const adaptiveLabel = document.getElementById("adaptiveStepTarget");
    if (adaptiveLabel) adaptiveLabel.textContent = adaptiveTarget.toLocaleString("el-GR") + " βήματα";
    // Adventure progress counts the reached section as its adventure
    // day (see adventureProgressSteps), never raw activity history.
    // Until STORY_SCENES loads, show a dash
    // instead of a wrong total.
    const sectionTotal = adventureProgressSteps(todayEarned, zeldaStoryAdvancedByDate[today] === true);
    // Add today's counted activity on top of the reached-section baseline.
    // Daily contribution is capped at the same 12,000-step campaign limit.
    const total = sectionTotal === null ? null : Math.min(CAMPAIGN_TOTAL_STEPS, sectionTotal + Math.min(DAILY_COUNTED_CAP_STEPS, todayEarned));
    const label = document.getElementById("campaignStepsTotal");
    const fill = document.getElementById("campaignProgressFill");
    const day = document.getElementById("campaignDayLabel");
    if (label) label.textContent = (total === null ? "—" : total.toLocaleString("el-GR")) + " / " + CAMPAIGN_TOTAL_STEPS.toLocaleString("el-GR");
    if (fill) fill.style.width = ((total || 0) / CAMPAIGN_TOTAL_STEPS * 100) + "%";
    if (day) day.textContent = "Ημέρες περπατήματος: " + Math.min(CAMPAIGN_MIN_DAYS, activeDays) + " / " + CAMPAIGN_MIN_DAYS;
    renderTodayStepProgress();
    const extraTotal=Math.max(0,Math.floor(Number(zeldaSideQuestExtraStepsTotal)||0));
    const extraConsumed=Math.min(extraTotal,Math.max(0,Math.floor(Number(zeldaSideQuestExtraStepsConsumed)||0)));
    const extraAvailable=sideQuestExtraStepsAvailable();
    const extraLabel=document.getElementById("sideQuestExtraStepsTotal");
    const extraAvailableLabel=document.getElementById("sideQuestExtraStepsAvailable");
    const extraFill=document.getElementById("sideQuestExtraStepsProgressFill");
    if(extraLabel)extraLabel.textContent=extraTotal.toLocaleString("el-GR")+" βήματα";
    if(extraAvailableLabel)extraAvailableLabel.textContent=extraAvailable.toLocaleString("el-GR")+" διαθέσιμα";
    if(extraFill)extraFill.style.width=(Math.min(2000,extraAvailable)/2000*100)+"%";
    if(typeof renderStepFormula==="function")renderStepFormula();
    sendZeldaWidgetState();
  }
