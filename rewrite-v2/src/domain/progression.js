export const CAMPAIGN_TOTAL_STEPS = 360_000;
export const CAMPAIGN_MIN_DAYS = 30;
export const BASE_SECTION_STEPS = 5_000;
export const MIN_DAILY_TARGET = 1_000;
export const MAX_DAILY_TARGET = 12_000;
export const MIN_WALKING_DAY = 2_000;

export function adaptiveDailyTarget(history = []) {
  const values = history.filter(Number.isFinite).slice(-7);
  if (!values.length) return BASE_SECTION_STEPS;
  const avg = values.reduce((a,b)=>a+b,0)/values.length;
  let raw;
  if (avg <= 2_000) raw = Math.max(MIN_DAILY_TARGET, avg * .9);
  else if (avg <= 5_000) raw = 1_800 + (avg - 2_000) * (3_200 / 3_000);
  else raw = Math.min(MAX_DAILY_TARGET, 5_000 + (avg - 5_000) * .6);
  return Math.max(MIN_DAILY_TARGET, Math.min(MAX_DAILY_TARGET, Math.round(raw / 50) * 50));
}
export function targetFromMultiplier(multiplier = 1) {
  const safe = Math.max(0.2, Math.min(2.4, Number(multiplier)||1));
  return Math.max(50, Math.round(BASE_SECTION_STEPS * safe / 50) * 50);
}
export function sectionTarget(history = []) {
  const multiplier = adaptiveDailyTarget(history) / BASE_SECTION_STEPS;
  return targetFromMultiplier(multiplier);
}
export function campaignProgress(totalSteps) {
  const total = Math.max(0, Math.min(CAMPAIGN_TOTAL_STEPS, Math.floor(Number(totalSteps)||0)));
  return { total, percent: total / CAMPAIGN_TOTAL_STEPS * 100, remaining: CAMPAIGN_TOTAL_STEPS - total };
}
export function localDateAthens() {
  return new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Athens"}).format(new Date());
}
function validDate(date) {
  if (typeof date !== "string" || date.length !== 10) return false;
  const parsed = Date.parse(date+"T00:00:00Z");
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0,10) === date;
}
export function activeWalkingDays(days = {}, startDate = null) {
  const today = localDateAthens();
  return Object.entries(days).filter(([date,value]) => validDate(date) && date <= today && (!startDate || date >= startDate) && Number(value) >= MIN_WALKING_DAY).length;
}
export function canEnterFinalChapter(days = {}, startDate = null) {
  return activeWalkingDays(days,startDate) >= CAMPAIGN_MIN_DAYS;
}
export function addDailySteps(state, date, amount) {
  if (!validDate(date) || date > localDateAthens() || (state.campaignStartDate && date < state.campaignStartDate)) throw new Error("Μη έγκυρη ημερομηνία εκστρατείας.");
  const steps = Math.floor(Number(amount));
  if (!Number.isFinite(steps) || steps <= 0 || steps > 100_000) throw new Error("Μη έγκυρος αριθμός βημάτων.");
  const daily = {...state.dailyStepsByDate};
  const accepted = Math.min(steps, Math.max(0,100_000-(daily[date]||0)), Math.max(0,CAMPAIGN_TOTAL_STEPS-state.totalSteps));
  if (!accepted) throw new Error("Το ημερήσιο όριο καταχώρισης έχει συμπληρωθεί.");
  daily[date] = (daily[date]||0) + accepted;
  return {...state, dailyStepsByDate:daily, totalSteps:Math.min(CAMPAIGN_TOTAL_STEPS, state.totalSteps+accepted)};
}
export function currentSectionProgress(state) {
  return Math.max(0, Math.min(sectionTarget(state.completedDayHistory), state.sectionProgress));
}

export function applyActivityBatch(state, records = []) {
  const applied = new Set(state.appliedActivityIds || []);
  const daily = {...state.dailyStepsByDate};
  let accepted = 0;
  const acceptedIds = [];
  for (const row of records) {
    const id = String(row?.id || row?.recordId || "").trim();
    const date = String(row?.date || row?.activity_date || "");
    const steps = Math.floor(Number(row?.steps));
    if (!id || id.length > 200 || applied.has(id)) continue;
    if (!validDate(date) || date > localDateAthens() || (state.campaignStartDate && date < state.campaignStartDate) || !Number.isFinite(steps) || steps <= 0 || steps > 100_000) continue;
    applied.add(id); acceptedIds.push(id);
    const delta = Math.min(steps, Math.max(0,100_000-(daily[date]||0)), Math.max(0,CAMPAIGN_TOTAL_STEPS-state.totalSteps-accepted));
    daily[date] = (daily[date] || 0) + delta;
    accepted += delta;
  }
  return {
    state: {...state,dailyStepsByDate:daily,totalSteps:Math.min(CAMPAIGN_TOTAL_STEPS,state.totalSteps+accepted),appliedActivityIds:[...applied].slice(-10000)},
    appliedSteps: accepted,
    appliedIds: acceptedIds
  };
}

export function applyActivityDailyRows(state,rows=[]) {
 const daily={...state.dailyStepsByDate},applied={...(state.appliedActivityStepsByDate||{})};
 let appliedSteps=0;const appliedByDate={};
 const ordered=[...rows].sort((a,b)=>String(a.activity_date||"").localeCompare(String(b.activity_date||"")));
 for(const row of ordered){
  const date=String(row.activity_date||row.date||"");
  const total=Math.floor(Number(row.steps));
  if(!validDate(date)||date>localDateAthens()||(state.campaignStartDate&&date<state.campaignStartDate)||!Number.isFinite(total)||total<0||total>100_000)continue;
  const previous=Math.max(0,Number(applied[date])||0);
  if(total<=previous)continue;
  const delta=total-previous;
  const accepted=Math.min(delta,Math.max(0,100_000-(daily[date]||0)),Math.max(0,CAMPAIGN_TOTAL_STEPS-state.totalSteps-appliedSteps));
  applied[date]=total;
  if(!accepted)continue;
  daily[date]=(daily[date]||0)+accepted;
  appliedByDate[date]=(appliedByDate[date]||0)+accepted;
  appliedSteps+=accepted;
 }
 return {state:{...state,dailyStepsByDate:daily,appliedActivityStepsByDate:applied,totalSteps:Math.min(CAMPAIGN_TOTAL_STEPS,state.totalSteps+appliedSteps)},appliedSteps,appliedByDate};
}
