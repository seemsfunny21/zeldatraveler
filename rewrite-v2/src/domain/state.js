export const SAVE_KEY = "zeldaTravelerRewriteV2";
export function createInitialState() {
  return {
    schemaVersion: 1, playerName: "Link", activeTab: "chronicle", campaignStartDate: new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Athens"}).format(new Date()),
    sectionIndex: 0, sectionProgress: 0, sectionStepMultiplier: null, totalSteps: 0,
    dailyStepsByDate: {}, appliedActivityStepsByDate: {}, dailyAdventureByDate: {}, dailyBonusNotices: [], travelersCharm: null, completedDayHistory: [], appliedActivityIds: [],
    choicesBySection: {}, completedSections: [], completedChapters: [], campaignCompleted: false,
    unlockedItems: [], rupees: 0, hearts: 3, maxHearts: 3, heartPieces: 0, bombCount: 0, arrowCount: 0, bees: 0, goldenBees: 0, fairies: 0, magicPower: 100, maxMagic: 100, bottleCount: 0, maxBombs: 30, maxArrows: 30, bottledGoods: [],
    location: "Link's House", previewLocation: null, isFreeRoam: false, travelRoute: null, pendingEncounter: null, recovery: null, encounterHistory: [], world: "light",
    activeSideQuest: null, sideQuestProgress: {}, completedSideQuests: [], completedStoryEvents: [], collectedRewards: [],
    defeatedBosses: [], battleLog: [], lostDays: 0, settings: {fontSize:"small",fontFamily:"classic",readingBackground:"parchment",lineSpacing:"normal",textStyles:[]}, seenIntroTabs:[],
    eventLog: [], createdAt: new Date().toISOString()
  };
}
export function validateState(value) {
  if (!value || typeof value !== "object" || value.schemaVersion !== 1) return createInitialState();
  const base = createInitialState();
  const safe = {...base,...value};
  safe.sectionIndex = Math.max(0,Math.min(71,Math.floor(Number(safe.sectionIndex)||0)));
  if (typeof safe.campaignStartDate !== "string" || safe.campaignStartDate.length !== 10) safe.campaignStartDate = base.campaignStartDate;
  safe.sectionProgress = Math.max(0,Math.floor(Number(safe.sectionProgress)||0));
  safe.totalSteps = Math.max(0,Math.min(360000,Math.floor(Number(safe.totalSteps)||0)));
  for (const key of ["unlockedItems","completedSections","completedChapters","completedSideQuests","completedStoryEvents","collectedRewards","bottledGoods","encounterHistory","appliedActivityIds","defeatedBosses","battleLog","eventLog","completedDayHistory","seenIntroTabs","dailyBonusNotices"]) {
    if (!Array.isArray(safe[key])) safe[key]=[];
  }
  for (const key of ["dailyStepsByDate","appliedActivityStepsByDate","dailyAdventureByDate","sideQuestProgress","sideQuestTravelProgressById","sideQuestSourceById","choicesBySection","sideQuestProgress","settings"]) {
    if (!safe[key] || typeof safe[key] !== "object" || Array.isArray(safe[key])) safe[key]={};
  }
  safe.rupees=Math.max(0,Math.floor(Number(safe.rupees)||0));
  for(const key of ["bombCount","arrowCount","bees","goldenBees","fairies","magicPower","bottleCount","lostDays","heartPieces"])safe[key]=Math.max(0,Math.floor(Number(safe[key])||0));
  safe.hearts=Math.max(0,Math.floor(Number(safe.hearts)||0));
  safe.maxHearts=Math.max(3,Math.floor(Number(safe.maxHearts)||3));
  return safe;
}
export function loadState(storage = globalThis.localStorage,key = SAVE_KEY) {
  try { return validateState(JSON.parse(storage?.getItem(key)||"null")); }
  catch { return createInitialState(); }
}
export function saveState(state, storage = globalThis.localStorage,key = SAVE_KEY) {
  try { storage?.setItem(key,JSON.stringify(state)); return true; }
  catch { return false; }
}
export function logEvent(state, type, detail = {}) {
  return {...state,eventLog:[...state.eventLog,{id:crypto.randomUUID?.()||String(Date.now()),at:new Date().toISOString(),type,detail}].slice(-500)};
}
