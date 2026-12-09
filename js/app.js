  const QUEST_INDEX_URL = "./data/quest_index_v2.json";
  const ACTIVITY_SYNC_URL = "https://zrbmsziipzabnniqcpav.supabase.co/functions/v1/activity-sync";
  const ZELDA_PLAYER_TOKEN_KEY = "zeldaTravelerPlayerTokenV1";
  // Zelda uses its own player token; the Supabase publishable key belongs in
  // the apikey header, never in Authorization (which carries the player token).
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_yh7HLMlh_EtnTOxLjqE8ZA_h7n6xSpQ";
  async function zeldaActivityRequest(action,payload={},token=""){
    const headers={"Content-Type":"application/json","apikey":SUPABASE_PUBLISHABLE_KEY};
    if(token) headers.Authorization="Bearer "+token;
    const response=await fetch(ACTIVITY_SYNC_URL,{
      method:"POST",headers,cache:"no-store",
      body:JSON.stringify({action,...payload})
    });
    let data={};
    try{data=await response.json();}catch(_){}
    if(!response.ok||data.error){
      const error=new Error(data.error||"Δεν ήταν δυνατή η επικοινωνία με τον λογαριασμό Zelda.");
      error.status=response.status;error.payload=data;throw error;
    }
    return data;
  }
  // Expose the request helper explicitly for all account and sync handlers.
  window.zeldaActivityRequest = zeldaActivityRequest;


  const BATTLE_DATA_URL = "./data/battle_system_v1.json";
  const STORY_BOOK_URL = "./story/a_link_to_the_past.txt";
  let BATTLE_DATA = { rules: {}, bosses: [] };
  let STORY_SCENES = [];
  let activeBoss = null;
  let battleState = JSON.parse(localStorage.getItem("zeldaTravelerBattleState") || '{"hearts":3,"fairies":0,"usedFairies":0,"heartPieces":0,"bottles":0,"rupees":0,"defeatedBosses":[],"retryFromHome":false,"deferred":false}');
  const storySceneImage = document.getElementById("storySceneImage");
  const storySceneImg = document.getElementById("storySceneImg");
  const storySceneFallback = document.getElementById("storySceneFallback");
  const storySceneCaption = document.getElementById("storySceneCaption");

  function saveBattleState(){ localStorage.setItem("zeldaTravelerBattleState", JSON.stringify(battleState)); queueGameStateSave(); }
  function bossForChapter(chapter, bossId){
    const bosses = BATTLE_DATA.bosses || [];
    if (bossId) return bosses.find(b => b.id === bossId && !battleState.defeatedBosses.includes(b.id)) || null;
    return bosses.find(b => b.chapter === chapter && !battleState.defeatedBosses.includes(b.id)) || null;
  }
  let storySceneIndex = Math.max(0, Number(localStorage.getItem("zeldaTravelerStorySceneIndex") || 0));
  let storySceneSteps = Math.max(0, Number(localStorage.getItem("zeldaTravelerStorySceneSteps") || 0));
  let latestZeldaTodaySteps = 0;
  let campaignStartDate = localStorage.getItem("zeldaTravelerCampaignStartDate") || "";
  let activeSideQuestId = localStorage.getItem("zeldaTravelerActiveSideQuestId") || "";
  let activeSideQuestType = localStorage.getItem("zeldaTravelerActiveSideQuestType") || "";
  let sideQuestProgressById = {};
  let sideQuestTravelProgressById = {};
  try { sideQuestTravelProgressById = JSON.parse(localStorage.getItem("zeldaTravelerSideQuestTravelProgress") || "{}") || {}; } catch (_) { sideQuestTravelProgressById = {}; }
  let currentAdventureLocation = localStorage.getItem("zeldaTravelerCurrentLocation") || "";
  let storyChoiceSelections = {};
  try { storyChoiceSelections = JSON.parse(localStorage.getItem("zeldaTravelerStoryChoices") || "{}") || {}; } catch (_) { storyChoiceSelections = {}; }
  try { sideQuestProgressById = JSON.parse(localStorage.getItem("zeldaTravelerSideQuestProgress") || "{}") || {}; } catch (_) { sideQuestProgressById = {}; }
  let activeZeldaPlayerId = localStorage.getItem("zeldaTravelerActivePlayerId") || "legacy";
  const zeldaAppliedKey = suffix => "zeldaTravelerActivityApplied:" + activeZeldaPlayerId + ":" + suffix;
  const CAMPAIGN_MIN_WALKING_DAY_STEPS = 2000;
  let zeldaWalkingDates = {};
  try { zeldaWalkingDates = JSON.parse(localStorage.getItem(zeldaAppliedKey("walkingDays")) || "{}") || {}; } catch (_) { zeldaWalkingDates = {}; }
  let latestZeldaActivityRows = [];
  let zeldaAppliedByDate = {};
  let zeldaResetBaselineByDate = {};
  try { zeldaResetBaselineByDate = JSON.parse(localStorage.getItem(zeldaAppliedKey("resetBaselineByDate")) || "{}") || {}; } catch (_) { zeldaResetBaselineByDate = {}; }
  try {
    zeldaAppliedByDate = JSON.parse(localStorage.getItem(zeldaAppliedKey("byDate")) || "{}") || {};
    if (!Object.keys(zeldaAppliedByDate).length) {
      const legacyDay=localStorage.getItem(zeldaAppliedKey("day"))||"";
      const legacySteps=Math.max(0,Number(localStorage.getItem(zeldaAppliedKey("steps"))||0));
      if(legacyDay&&legacySteps) zeldaAppliedByDate[legacyDay]=legacySteps;
    }
  } catch (_) { zeldaAppliedByDate = {}; }
  let zeldaActivitySyncBusy = false;
  const CAMPAIGN_BASE_STAGE_STEPS = 5000;
  // Personal difficulty range: lower activity is accommodated, while consistently
  // higher activity raises the challenge without making it grow without limit.
  const CAMPAIGN_MIN_STAGE_STEPS = 1000;
  const CAMPAIGN_MAX_STAGE_STEPS = 12000;
  function getCampaignDayNumber() {
    return Object.keys(zeldaWalkingDates || {}).filter(date =>
      /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      date >= (campaignStartDate || zeldaLocalDate()) &&
      date <= zeldaLocalDate() &&
      zeldaWalkingDates[date] === true
    ).length;
  }
  function getAdaptiveStepMultiplier() {
    const today = zeldaLocalDate();
    // Use up to the last three completed days, never today's partial total.
    // The rolling average prevents one unusually active/rest day from changing
    // the difficulty too sharply.
    const history = (latestZeldaActivityRows || [])
      .filter(row => row && row.activity_date >= (campaignStartDate || today) && row.activity_date < today)
      .sort((a,b) => String(b.activity_date).localeCompare(String(a.activity_date)))
      .slice(0,3);
    if (!history.length) return 1;

    const average = history.reduce(
      (sum,row) => sum + Math.max(0,Math.floor(Number(row.steps)||0)), 0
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
  function scaleAdaptiveStepTarget(value) {
    const base = Math.max(0,Number(value)||0);
    if (!base) return 0;
    const scaled = Math.round(base * getAdaptiveStepMultiplier() / 50) * 50;
    return Math.max(1,scaled);
  }
  function getSceneStepTarget(scene) {
    if (!scene) return 0;
    if (Array.isArray(scene.step_stages) && scene.step_stages.length) {
      return scene.step_stages.reduce((sum, stage) => sum + scaleAdaptiveStepTarget(stage.target), 0);
    }
    return scaleAdaptiveStepTarget(scene.step_target);
  }
  function getSceneStepStage(scene, progress) {
    const stages = Array.isArray(scene?.step_stages) ? scene.step_stages : [];
    if (!stages.length) return null;
    let offset = 0;
    for (const stage of stages) {
      const target = scaleAdaptiveStepTarget(stage.target);
      if (progress < offset + target) {
        return { title: stage.title || "Επόμενο βήμα", target, progress: Math.max(0, Math.min(target, progress - offset)), remaining: Math.max(0, offset + target - progress) };
      }
      offset += target;
    }
    return { title: stages[stages.length - 1].title || "Ολοκληρώθηκε", target: 0, progress: 0, remaining: 0 };
  }
  function renderTodayStepProgress(){
    const total=Math.max(0,Math.floor(Number(latestZeldaTodaySteps)||0));
    const label=document.getElementById("todayStepsTotal");
    const fill=document.getElementById("todayStepsProgressFill");
    const baseline=Math.max(0,Math.floor(Number(zeldaResetBaselineByDate[zeldaLocalDate()])||0));
    const earned=Math.max(0,total-baseline);
    if(label) label.textContent=Math.min(earned,5000).toLocaleString("el-GR")+" / 5.000";
    if(fill) fill.style.width=(Math.min(earned,5000)/5000*100)+"%";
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
    const total = Math.min(360000, campaignRows.reduce((sum, row) => sum + stepsEarnedSinceReset(row), 0));
    let walkingDaysChanged = false;
    for (const row of campaignRows) {
      const date = String(row.activity_date);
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
    const adaptiveTarget = Math.round(CAMPAIGN_BASE_STAGE_STEPS * getAdaptiveStepMultiplier());
    const adaptiveLabel = document.getElementById("adaptiveStepTarget");
    if (adaptiveLabel) adaptiveLabel.textContent = adaptiveTarget.toLocaleString("el-GR") + " βήματα";
    const nextChapterButton = document.getElementById("nextQuestBtn");
    if (nextChapterButton) nextChapterButton.disabled = !isZeldaChapterUnlocked(activeQuestIndex + 1);
    const label = document.getElementById("campaignStepsTotal");
    const fill = document.getElementById("campaignProgressFill");
    const day = document.getElementById("campaignDayLabel");
    if (label) label.textContent = total.toLocaleString("el-GR") + " / 360.000";
    if (fill) fill.style.width = (total / 360000 * 100) + "%";
    if (day) day.textContent = "Ημέρες περπατήματος: " + Math.min(30, activeDays) + " / 30";
    renderTodayStepProgress();
  }

  const SIDEQUEST_TRAVEL_STEPS=2000;
  function normalizeTravelLocation(location){
    const value=String(location||"").toLocaleLowerCase("el-GR");
    if(/lost woods/.test(value)) return "Lost Woods";
    if(/kakariko/.test(value)) return "Kakariko Village";
    if(/magic shop/.test(value)) return "Magic Shop";
    if(/death mountain|dark death mountain/.test(value)) return "Death Mountain";
    if(/desert/.test(value)) return "Desert of Mystery";
    if(/eastern/.test(value)) return "Eastern Hyrule";
    if(/hyrule castle|castle/.test(value)) return "Hyrule Castle";
    if(/sanctuary/.test(value)) return "Sanctuary";
    if(/link.?s house|σπίτι/.test(value)) return "Link's House";
    if(/dark world/.test(value)) return "Dark World";
    if(/ice lake|ice palace/.test(value)) return "Ice Palace";
    if(/swamp/.test(value)) return "Great Swamp";
    if(/village of outcasts|thieves/.test(value)) return "Village of Outcasts";
    if(/skull woods/.test(value)) return "Skull Woods";
    if(/misery mire/.test(value)) return "Misery Mire";
    if(/turtle rock/.test(value)) return "Turtle Rock";
    if(/ganon|pyramid of power/.test(value)) return "Ganon's Tower";
    return String(location||"").trim().split(/[→/—-]/)[0].trim();
  }
  function getChapterTravelLocation(chapter,sectionIndex=0){
    const n=Number(chapter)||1;
    if(n===1) return sectionIndex>=5?"Sanctuary":sectionIndex===0?"Link's House":"Hyrule Castle";
    return ({2:"Kakariko Village",3:"Desert of Mystery",4:"Death Mountain",5:"Hyrule Castle",6:"Dark World",7:"Great Swamp",8:"Skull Woods",9:"Village of Outcasts",10:"Ice Palace",11:"Misery Mire",12:"Death Mountain",13:"Ganon's Tower"})[n]||"";
  }

  // Switch maps at the canonical story transition into the Dark World (chapter 6).
  function updateWorldMapForProgress(){
    const chapter=Number(QUESTS[activeQuestIndex]?.chapter)||1;
    const darkWorld=chapter>=6;
    const mapImage=document.getElementById("worldMapImage");
    if(mapImage){
      const nextSrc=darkWorld?"./images/darkmap.jpg":"./assets/zelda_map.jpg";
      if(!mapImage.getAttribute("src")?.endsWith(nextSrc.split("/").pop())) mapImage.src=nextSrc;
      mapImage.dataset.world=darkWorld?"dark":"light";
      mapImage.alt=darkWorld?"Σκοτεινός χάρτης της Hyrule":"Φωτεινός χάρτης της Hyrule";
    }
    let location=normalizeTravelLocation(currentAdventureLocation||getChapterTravelLocation(chapter,storySceneIndex));
    if(chapter===1) location=storySceneIndex===0?"Link's House":storySceneIndex>=5?"Sanctuary":"Hyrule Castle";
    if(chapter===5) location=storySceneIndex===0?"Lost Woods":"Hyrule Castle";
    const chapterLocations={6:"Palace of Darkness",7:"Great Swamp",8:"Skull Woods",9:"Village of Outcasts",10:"Ice Palace",11:"Misery Mire",12:"Death Mountain",13:"Ganon's Tower"};
    if(darkWorld && (!location || location==="Dark World")) location=chapterLocations[chapter]||"Dark World";
    const mapPoints={
      "Link's House":[55,67],"Hyrule Castle":[51,52],"Sanctuary":[59,43],
      "Kakariko Village":[34,48],"Eastern Hyrule":[73,47],
      "Desert of Mystery":[17,76],"Death Mountain":[72,19],"Lost Woods":[36,24],
      "Dark World":[50,53],"Palace of Darkness":[77,62],"Great Swamp":[43,76],
      "Skull Woods":[24,29],"Village of Outcasts":[20,53],"Ice Palace":[78,29],
      "Misery Mire":[18,78],"Ganon's Tower":[52,48]
    };
    const point=mapPoints[location]||mapPoints[darkWorld?(chapterLocations[chapter]||"Dark World"):"Link's House"];
    if(linkMarker && point){
      linkMarker.style.left=point[0]+"%";
      linkMarker.style.top=point[1]+"%";
      linkMarker.hidden=false;
    }
    if(mapPositionStatus){
      mapPositionStatus.textContent=(darkWorld?"ΣΚΟΤΕΙΝΟΣ ΚΟΣΜΟΣ":"ΦΩΤΕΙΝΟΣ ΚΟΣΜΟΣ")+" · ΘΕΣΗ LINK: "+location;
      mapPositionStatus.classList.add("visible");
    }
  }
  function getCurrentAdventureLocation(){
    if(currentAdventureLocation) return currentAdventureLocation;
    const quest=QUESTS[activeQuestIndex];
    return getChapterTravelLocation(Number(quest?.chapter)||1,storySceneIndex);
  }
  function getSideQuestTravelPlan(item){
    const from=normalizeTravelLocation(getCurrentAdventureLocation());
    const to=normalizeTravelLocation(item?.location||"");
    return {from,to,required:from&&to&&from!==to?SIDEQUEST_TRAVEL_STEPS:0};
  }
  function renderStoryChoices(scene){
    const panel=document.getElementById("storyChoicesPanel");
    if(!panel)return;
    const choices=Array.isArray(scene?.choices)?scene.choices:[];
    if(!choices.length){panel.hidden=true;panel.innerHTML="";return;}
    const selected=String(storyChoiceSelections[scene.id]||"");
    panel.hidden=false;
    panel.innerHTML='<div class="story-choices-title">ΕΠΙΛΟΓΕΣ ΓΙΑ ΤΟΝ ΛΙΝΚ</div>'+
      '<div class="story-choice-list">'+choices.map(choice=>'<button type="button" class="story-choice-btn'+(selected===choice.id?' selected':'')+'" data-story-choice="'+escapeHtml(choice.id)+'" data-story-scene="'+escapeHtml(scene.id)+'"><span class="story-choice-mark">'+(selected===choice.id?'✓':'◇')+'</span><span>'+escapeHtml(choice.text)+'</span></button>').join("")+'</div>'+
      '<div class="story-choice-footer"><span>'+(selected?'Η επιλογή σου αποθηκεύτηκε.':'Διάλεξε πώς θα κινηθεί ο Link.')+'</span><button type="button" data-open-sidequests>ΕΞΕΡΕΥΝΗΣΗ SIDE QUESTS</button></div>';
  }
  function handleStoryChoiceClick(event){
    const choice=event.target.closest("[data-story-choice]");
    if(choice){
      const sceneId=choice.dataset.storyScene,choiceId=choice.dataset.storyChoice;
      if(!sceneId||!choiceId)return;
      storyChoiceSelections[sceneId]=choiceId;
      localStorage.setItem("zeldaTravelerStoryChoices",JSON.stringify(storyChoiceSelections));
      queueGameStateSave();
      const current=STORY_SCENES.filter(item=>item.chapter===Number(QUESTS[activeQuestIndex]?.chapter))[storySceneIndex];
      if(current?.id===sceneId){
        renderStoryChoices(current);
        const currentTarget=getSceneStepTarget(current);
        const currentChapterScenes=STORY_SCENES.filter(item=>item.chapter===Number(QUESTS[activeQuestIndex]?.chapter));
        const isChapterEnd=!!current.chapter_end||!!current.final_scene||storySceneIndex>=currentChapterScenes.length-1;
        if(!isChapterEnd&&!current.boss_encounter&&storySceneSteps>=currentTarget){
          advanceStoryScene(false);
          applyPendingZeldaActivitySteps();
        }else renderStoryScene();
      }else renderMissions();
      return;
    }
    if(event.target.closest("[data-open-sidequests]")){
      document.querySelector('.nav-btn[data-tab="missions"]')?.click();
      document.getElementById("sideMissionList")?.scrollIntoView({behavior:"smooth",block:"start"});
    }
  }
  document.getElementById("storyChoicesPanel")?.addEventListener("click",handleStoryChoiceClick);

  function renderStoryScene(){
    if(!QUESTS.length || !STORY_SCENES.length) return;
    const quest=QUESTS[activeQuestIndex];
    const chapterScenes=STORY_SCENES.filter(s=>s.chapter===quest.chapter);
    if(!chapterScenes.length) return;
    storySceneIndex=Math.max(0,Math.min(storySceneIndex,chapterScenes.length-1));
    const scene=chapterScenes[storySceneIndex];
    updateWorldMapForProgress();
    const encounterIds=Array.isArray(scene.boss_ids)&&scene.boss_ids.length?scene.boss_ids:(scene.boss_id?[scene.boss_id]:[]);
    const defeatedBossIds=battleState.defeatedBosses||[];
    const encounterBoss=encounterIds.map(id=>(BATTLE_DATA.bosses||[]).find(b=>b.id===id)).find(b=>b&&!defeatedBossIds.includes(b.id))||null;
    const bossWon=encounterIds.length>0&&encounterIds.every(id=>defeatedBossIds.includes(id));
    const target=getSceneStepTarget(scene);
    const stageInfo=getSceneStepStage(scene,storySceneSteps);
    const isChapterEndScene=!!scene.chapter_end||!!scene.final_scene||storySceneIndex>=chapterScenes.length-1;
    const stepsReady=target===0||storySceneSteps>=target;
    const chapterComplete=isChapterEndScene&&(encounterIds.length?bossWon:stepsReady);
    if(chapterComplete&&!completedChapters.has(Number(quest.chapter))){
      completedChapters.add(Number(quest.chapter));
      completedMissionSteps.add(scene.id);
      awardMissionRewards(scene);
      localStorage.setItem("zeldaTravelerCompletedChapters",JSON.stringify([...completedChapters]));
      localStorage.setItem("zeldaTravelerCompletedMissionSteps",JSON.stringify([...completedMissionSteps]));
      queueGameStateSave();
      renderMissions();
    }
    const storySceneTitle=document.getElementById("storySceneTitle");
    const storySceneLocation=document.getElementById("storySceneLocation");
    if(storySceneTitle) storySceneTitle.textContent=scene.title||"";
    if(storySceneLocation){storySceneLocation.textContent=scene.location||"";storySceneLocation.hidden=!String(scene.location||"").trim();}
    storyLine1.textContent=scene.story||scene.title||"";
    renderStoryChoices(scene);
    storyLine2.textContent=scene.objective||scene.completion_condition||"";
    storyLine2.hidden=!storyLine2.textContent.trim();
    const objectivePanel=document.getElementById("storyObjectivePanel");
    if(objectivePanel) objectivePanel.hidden=!storyLine2.textContent.trim();
    const completionLine=document.getElementById("storyCompletionLine");
    const objectiveText=String(scene.objective||"").trim();
    const completionText=String(scene.completion_condition||"").trim();
    const showCompletion=!!completionText&&!!objectiveText&&completionText!==objectiveText;
    if(completionLine){completionLine.textContent=showCompletion?"ΟΛΟΚΛΗΡΩΣΗ: "+completionText:"";completionLine.hidden=!showCompletion;}
    const chapterFolder=String(scene.chapter||quest.chapter).padStart(2,"0");
    const imagePath=scene.image_file?"./"+scene.image_file.replace(/^\.\//,""):scene.image_number?"./images/chapter-"+chapterFolder+"/"+String(scene.image_number)+".png":"";
    const missingImageText=(scene.title||"Η ΕΝΟΤΗΤΑ").toLocaleUpperCase("el-GR")+" · ΕΙΚΟΝΑ ΕΚΚΡΕΜΕΙ";
    storySceneImg.hidden=true;storySceneFallback.hidden=false;storySceneFallback.textContent=missingImageText;storySceneImage.classList.remove("has-image");
    if(imagePath){
      storySceneImg.onload=()=>{storySceneImg.hidden=false;storySceneFallback.hidden=true;storySceneImage.classList.add("has-image");};
      storySceneImg.onerror=()=>{storySceneImg.hidden=true;storySceneFallback.hidden=false;storySceneFallback.textContent=missingImageText;storySceneImage.classList.remove("has-image");};
      storySceneImg.src=imagePath;
    }
    const choiceRequired=Array.isArray(scene.choices)&&scene.choices.length>0;
    const choiceMade=!choiceRequired||!!storyChoiceSelections[scene.id];
    const ready=!isChapterEndScene&&(scene.boss_encounter?bossWon:stepsReady)&&choiceMade;
    storySceneImage.classList.toggle("is-unlocked",ready);
    storySceneImage.setAttribute("role",isChapterEndScene?"img":"button");
    storySceneImage.setAttribute("tabindex",isChapterEndScene?"-1":"0");
    storySceneImage.setAttribute("aria-label",isChapterEndScene?"Τέλος Κεφαλαίου "+String(quest.chapter).padStart(2,"0"):"Πάτησε για να συνεχίσεις την ιστορία");
    storySceneCaption.textContent=scene.image_caption||scene.title;
    if(scene.location) storySceneCaption.textContent+=" · "+scene.location;
    const chapterSummary=String(scene.chapter_summary||"").trim();
    const chapterSummaryPanel=document.getElementById("storyChapterSummaryPanel");
    const chapterSummaryText=document.getElementById("storyChapterSummary");
    if(chapterSummaryText) chapterSummaryText.textContent=chapterSummary;
    if(chapterSummaryPanel) chapterSummaryPanel.hidden=storySceneIndex!==0||!chapterSummary;
    const gate=document.getElementById("stepGate");
    gate.hidden=isChapterEndScene&&chapterComplete;
    const stageTitle=stageInfo?.title||"";
    document.getElementById("stepGateTitle").textContent=scene.boss_encounter?"ΒΗΜΑΤΑ ΓΙΑ ΤΗΝ ΑΝΑΜΕΤΡΗΣΗ":target?(stageTitle||"ΒΗΜΑΤΑ ΓΙΑ ΤΗ ΣΥΝΕΧΕΙΑ"):"ΠΡΟΟΔΟΣ ΙΣΤΟΡΙΑΣ";
    document.getElementById("stepGateStatus").textContent=scene.boss_encounter?(bossWon?"ΝΙΚΗ":stepsReady?"ΕΤΟΙΜΟΣ":"ΠΡΟΟΔΟΣ"):target?(stepsReady?"ΞΕΚΛΕΙΔΩΣΕ":"ΠΡΟΟΔΟΣ"):"ΧΕΙΡΟΚΙΝΗΤΑ";
    document.getElementById("stepGateRemaining").textContent=scene.boss_encounter?(bossWon?"ΟΛΕΣ ΟΙ ΑΝΑΜΕΤΡΗΣΕΙΣ ΟΛΟΚΛΗΡΩΘΗΚΑΝ":stepsReady?"ΕΤΟΙΜΟΣ ΓΙΑ ΜΑΧΗ":"ΑΠΟΜΕΝΟΥΝ "+Math.max(0,target-storySceneSteps)+" ΒΗΜΑΤΑ"):target?(stepsReady?"ΟΛΟΚΛΗΡΩΘΗΚΕ":"ΑΠΟΜΕΝΟΥΝ "+Math.max(0,target-storySceneSteps)+" ΒΗΜΑΤΑ"):"ΣΥΝΕΧΙΣΕ";
    document.getElementById("stepGateNote").textContent=scene.boss_encounter?(bossWon?"Ολοκληρώθηκαν οι αναμετρήσεις του κεφαλαίου.":stepsReady?"Ολοκλήρωσες τα "+target.toLocaleString("el-GR")+" βήματα. Ξεκίνα την αναμέτρηση.":"Η αναμέτρηση ξεκλειδώνει μετά από "+target.toLocaleString("el-GR")+" βήματα."):target?(stepsReady?(isChapterEndScene?"Ολοκλήρωσες την τελευταία ενότητα του κεφαλαίου.":"Η ενότητα ολοκληρώθηκε. Πάτησε την εικόνα για να συνεχίσεις."):"Πρόοδος "+Math.min(storySceneSteps,target)+" / "+target+" βήματα."):"Η ιστορία συνεχίζεται χωρίς μη επαληθευμένη απόσταση.";
    document.getElementById("storySceneCounter").textContent=(scene.section_label||"ΕΝΟΤΗΤΑ "+(storySceneIndex+1))+" / "+chapterScenes.length;
    const prevButton=document.getElementById("storyPrevBtn");
    const nextButton=document.getElementById("storyNextBtn");
    prevButton.hidden=storySceneIndex===0;
    nextButton.hidden=isChapterEndScene;
    nextButton.disabled=!ready;
    nextButton.setAttribute("aria-label",ready?"Επόμενη ενότητα":"Η επόμενη ενότητα δεν έχει ξεκλειδώσει ακόμη");
    renderBossPanel();
    document.getElementById("nextQuestBtn").disabled=!isZeldaChapterUnlocked(activeQuestIndex+1);
    renderChapterAccessGate(scene);
  }
  function advanceStoryScene(processPending=true){
    const quest=QUESTS[activeQuestIndex];
    const scenes=STORY_SCENES.filter(s=>s.chapter===quest.chapter);
    const current=scenes[storySceneIndex];
    if(!current || current.final_scene) return false;
    const requiredChoices=Array.isArray(current.choices)?current.choices:[];
    if(requiredChoices.length&&!storyChoiceSelections[current.id]) return false;
    const target=getSceneStepTarget(current);
    if(current.boss_encounter){
      const boss=(BATTLE_DATA.bosses||[]).find(b=>b.id===current.boss_id) || bossForChapter(quest.chapter,current.boss_id);
      if(!boss || !(battleState.defeatedBosses||[]).includes(boss.id) || storySceneSteps<target) return false;
    } else if(target>0 && storySceneSteps<target) return false;
    if(storySceneIndex>=scenes.length-1) return false;
    if(target>0) storySceneSteps=Math.max(0,storySceneSteps-target);
    if(current.id){
      completedMissionSteps.add(current.id);
      localStorage.setItem("zeldaTravelerCompletedMissionSteps",JSON.stringify([...completedMissionSteps]));
      awardMissionRewards(current);
    }
    storySceneIndex++;
    currentAdventureLocation=getChapterTravelLocation(Number(quest.chapter)||1,storySceneIndex);
    localStorage.setItem("zeldaTravelerCurrentLocation",currentAdventureLocation);
    localStorage.setItem("zeldaTravelerStorySceneIndex",String(storySceneIndex));
    localStorage.setItem("zeldaTravelerStorySceneSteps",String(storySceneSteps));
    queueGameStateSave();
    renderQuest();
    renderMissions();
    renderInventory();
    renderBossPanel();
    if(processPending) applyPendingZeldaActivitySteps();
    return true;
  }
  storySceneImage.addEventListener("click",advanceStoryScene);
  storySceneImage.addEventListener("keydown",event=>{
    if((event.key==="Enter" || event.key===" ") && advanceStoryScene()) event.preventDefault();
  });
  function calculateBossProbability(boss, useFairy){
    const rules=BATTLE_DATA.rules || {};
    const defeatedCount=(battleState.defeatedBosses || []).length;
    let chance;
    if(defeatedCount < (rules.intro_bosses_count || 2)){
      chance=rules.intro_boss_base_probability || 85;
    } else {
      const current=Math.max(1,Math.min(20,Number(battleState.hearts)||1));
      const missing=Math.max(0,(boss.heart_target||current)-current);
      chance=(rules.fully_prepared_base_probability||90)-missing*(rules.missing_heart_penalty_points||3);
      const checklist=boss.helpful_items||[];
      checklist.forEach(item=>{
        if(item.penalty>0 && !hasUnlockedItem(item.id)) chance-=item.penalty;
      });
    }
    if(useFairy && battleState.fairies>0) chance+=(rules.fairy_bonus_points_each||5);
    return Math.max(rules.minimum_probability||10,Math.min(rules.maximum_probability||95,Math.round(chance)));
  }

  function renderBossPanel(){
    const panel=document.getElementById("bossPanel");
    if(!QUESTS.length || !BATTLE_DATA.bosses.length){panel.hidden=true;return;}
    const quest=QUESTS[activeQuestIndex];
    const currentScene=STORY_SCENES.filter(s=>s.chapter===quest.chapter)[storySceneIndex];
    if(!currentScene || !currentScene.boss_encounter){panel.hidden=true;return;}
    const encounterIds=Array.isArray(currentScene.boss_ids)&&currentScene.boss_ids.length?currentScene.boss_ids:(currentScene.boss_id?[currentScene.boss_id]:[]);
    const defeatedBossIds=battleState.defeatedBosses||[];
    const boss=encounterIds.map(id=>(BATTLE_DATA.bosses||[]).find(b=>b.id===id)).find(b=>b&&!defeatedBossIds.includes(b.id)) || (!encounterIds.length?bossForChapter(quest.chapter):null);
    if(!boss){panel.hidden=true;return;}
    activeBoss=boss;
    panel.hidden=false;
    const bossImg=document.getElementById("bossImage");
    const art=document.getElementById("bossArt");
    art.hidden=true;
    art.style.display="none";
    document.getElementById("bossArtFallback").textContent=boss.name+" · ΣΤΙΓΜΙΟΤΥΠΟ ΕΚΚΡΕΜΕΙ";
    bossImg.hidden=true;
    bossImg.onerror=()=>{bossImg.hidden=true;art.classList.remove("has-image");};
    bossImg.onload=()=>{bossImg.hidden=false;art.classList.add("has-image");};
    bossImg.src=boss.image.replace("../","./");
    document.getElementById("bossCurrentHearts").value=battleState.hearts;
    document.getElementById("bossFairyCount").textContent=battleState.fairies;
    document.getElementById("bossFairySummary").textContent=battleState.fairies;
    document.getElementById("bossHeartSummary").textContent=battleState.hearts+" / "+boss.heart_target;
    const checklist=document.getElementById("bossItemChecklist");
    checklist.innerHTML=(boss.helpful_items||[]).map(item=>{
      const checked=hasUnlockedItem(item.id);
      return '<label class="boss-check"><input type="checkbox" disabled data-boss-item="'+escapeHtml(item.id)+'" '+(checked?'checked':'')+' /> <span>'+escapeHtml(item.name)+(item.penalty>0?' (−'+item.penalty+'%)':'')+(item.required?' · ΑΠΑΙΤΕΙΤΑΙ':'')+'</span></label>';
    }).join("");
    const missing=(boss.helpful_items||[]).filter(i=>!hasUnlockedItem(i.id));
    const missingRequired=missing.filter(i=>i.required);
    document.getElementById("bossItemSummary").textContent=(boss.helpful_items||[]).filter(i=>hasUnlockedItem(i.id)).length+" / "+(boss.helpful_items||[]).length;
    const useFairy=document.getElementById("bossUseFairy").checked && battleState.fairies>0;
    const chance=calculateBossProbability(boss,useFairy);
    document.getElementById("bossProbability").textContent=chance+"%";
    document.getElementById("bossProbabilityFill").style.width=chance+"%";
    const early=(battleState.defeatedBosses||[]).length < (BATTLE_DATA.rules.intro_bosses_count||2);
    document.getElementById("bossDifficultyNote").textContent=early
      ? "Αρχική περίοδος: οι πρώτες δύο νίκες αρχηγών έχουν ίδια βασική δυσκολία για όλους. Οι ελλείψεις προαιρετικού εξοπλισμού δεν επιβάλλουν ποινή."
      : "Η πιθανότητα υπολογίζεται από τις καρδιές που διαθέτεις και τις προαιρετικές ενισχύσεις που λείπουν. Τα απαραίτητα αντικείμενα του αυθεντικού μηχανισμού δεν αντικαθίστανται από ποσοστά.";
    const target=getSceneStepTarget(currentScene);
    const stepsReady=storySceneSteps>=target;
    const canFight=stepsReady&&missingRequired.length===0;
    const fightButton=document.getElementById("bossFightBtn");
    fightButton.disabled=!canFight;
    fightButton.textContent=canFight?"ΞΕΚΙΝΑ ΤΗ ΜΑΧΗ":"ΑΠΑΙΤΕΙΤΑΙ ΠΡΟΕΤΟΙΜΑΣΙΑ";
    const message=document.getElementById("bossMessage");
    if(!canFight){
      const reason=missingRequired.length
        ? "Λείπει απαραίτητος εξοπλισμός: "+missingRequired.map(item=>item.name).join(" · ")+". Ολοκλήρωσε πρώτα την αντίστοιχη αποστολή."
        : "Απομένουν "+Math.max(0,target-storySceneSteps)+" βήματα προσέγγισης πριν ανοίξει η μάχη.";
      message.textContent=reason;
      message.classList.add("visible");
    } else {
      message.classList.remove("visible");
    }
    document.getElementById("bossFairyMinus").disabled=battleState.fairies<=0;
    document.getElementById("bossFairyPlus").disabled=battleState.fairies>=4;
  }
  function refreshBossChance(){
    if(activeBoss) renderBossPanel();
  }

  document.getElementById("bossCurrentHearts").addEventListener("change",e=>{
    battleState.hearts=Math.max(1,Math.min(20,Number(e.target.value)||1));saveBattleState();renderBossPanel();
  });
  document.getElementById("bossFairyPlus").addEventListener("click",()=>{battleState.fairies=Math.min(4,battleState.fairies+1);saveBattleState();renderBossPanel();});
  document.getElementById("bossFairyMinus").addEventListener("click",()=>{battleState.fairies=Math.max(0,battleState.fairies-1);saveBattleState();renderBossPanel();});
  document.getElementById("bossUseFairy").addEventListener("change",renderBossPanel);
  // Boss equipment is read-only here. Items are earned through completed story or side quests.
  document.getElementById("bossPrepareBtn").addEventListener("click",()=>{
    battleState.deferred=true;saveBattleState();
    const message=document.getElementById("bossMessage");
    message.textContent="Η αναμέτρηση αναβλήθηκε. Μπορείς να συνεχίσεις την εξερεύνηση, να αναζητήσεις καρδιές και αντικείμενα και να επιστρέψεις όταν είσαι έτοιμος.";
    message.classList.add("visible");
    document.querySelector('[data-tab="missions"]').click();
  });
  document.getElementById("bossFightBtn").addEventListener("click",()=>{
    if(!activeBoss) return;
    const foughtBoss=activeBoss;
    const quest=QUESTS[activeQuestIndex];
    const currentScene=STORY_SCENES.filter(scene=>scene.chapter===quest.chapter)[storySceneIndex];
    const target=getSceneStepTarget(currentScene);
    const missingRequired=(foughtBoss.helpful_items||[]).filter(item=>item.required&&!hasUnlockedItem(item.id));
    if(storySceneSteps<target||missingRequired.length){
      renderBossPanel();
      return;
    }
    const useFairy=document.getElementById("bossUseFairy").checked && battleState.fairies>0;
    const chance=calculateBossProbability(foughtBoss,useFairy);
    if(useFairy){
      battleState.fairies=Math.max(0,battleState.fairies-1);
      battleState.usedFairies=(battleState.usedFairies||0)+1;
      document.getElementById("bossUseFairy").checked=false;
    }
    const won=Math.random()*100<chance;
    const message=document.getElementById("bossMessage");
    if(won){
      if(!battleState.defeatedBosses.includes(foughtBoss.id)) battleState.defeatedBosses.push(foughtBoss.id);
      battleState.retryFromHome=false;
      delete battleState.retryBossId;
      delete battleState.retryChapter;
      saveBattleState();
      message.textContent="ΝΙΚΗ! Ο Link νίκησε τον "+foughtBoss.name+". Πάτησε την εικόνα της ιστορίας για να συνεχίσεις.";
      message.classList.add("visible");
      renderStoryScene();
      renderBossPanel();
      renderInventory();
    }else{
      battleState.retryFromHome=true;
      battleState.retryBossId=foughtBoss.id;
      battleState.retryChapter=foughtBoss.chapter;
      // The failed encounter sends Link home. The boss approach must be earned again;
      // earlier completed quests, items and heart upgrades remain intact.
      storySceneSteps=0;
      localStorage.setItem("zeldaTravelerStorySceneSteps","0");
      saveBattleState();
      queueGameStateSave();
      renderStoryScene();
      renderBossPanel();
      const retryScene=STORY_SCENES.find(scene=>scene.chapter===foughtBoss.chapter&&(scene.boss_id===foughtBoss.id||(scene.boss_ids||[]).includes(foughtBoss.id)));
      const retryTarget=getSceneStepTarget(retryScene);
      message.textContent="ΗΤΤΑ. Ο Link επέστρεψε στο σπίτι του. Οι προηγούμενες αποστολές, τα αντικείμενα και οι καρδιές διατηρούνται. Για νέα προσπάθεια πρέπει να συγκεντρώσει ξανά "+retryTarget.toLocaleString("el-GR")+" βήματα προσέγγισης.";
      message.classList.add("visible");
    }
  });
  // Keep the source book untouched, but omit game-stat explanations from the
  // player-facing story. Pickups and rewards remain available in the inventory.
  function cleanStoryNarrative(sourceText){
    const hiddenMechanics = [
      /\b(?:\d+|τρεις|τέσσερις|πέντε|έξι|επτά|οκτώ|εννέα|δέκα|έντεκα|δώδεκα|δεκατρείς|δεκατέσσερις)\s+καρδι(?:ές|ών)\b/i,
      /καρδι(?:ές|ών)\s+(?:αντοχής|του λινκ|του ήρωα|σου)/i,
      /(?:γεμάτ|άδει|χάσ|αναπληρ|διατηρ|κατάστασ|ενέργ|πιθανότητ).{0,65}καρδι|καρδι.{0,65}(?:γεμάτ|άδει|χάσ|αναπληρ|διατηρ|κατάστασ|ενέργ|πιθανότητ)/i,
      /χωρίς να χάσ(?:ει|ει ούτε|ει καμία|ει ούτε μισή).{0,35}καρδ/i,
      /καρδιά.{0,45}(?:αντοχής|αναπληρ|αύξησε|ανέβασε|δύναμη του λινκ)|(?:αύξησε|ανέβασε).{0,45}καρδι/i,
      /fair(?:y|ies)\b|fairies\b/i,
      /πιθανότητ.{0,80}(?:επιβίω|του λινκ|εξοπλισμ)|πιθανότητες του λινκ/i,
      /αναβάθμ|ενισχυμένη φαρέτρα|μείωνε.{0,45}ζημι|μείωνε.{0,45}κάθε ζημιά|μέγιστη άμυνα/i,
      /αύξαν(?:ε|οντας).{0,55}πιθανότητ|αύξησε.{0,55}πιθανότητ/i,
      /έλεγξε.{0,35}καρδι(?:ές|ών)|βεβαιώσου.{0,35}καρδι(?:ές|ών)/i,
      /\b\d+\s+βήμα(?:τα|τος)\b/i,
      /(?:πορεία|διαδρομή|είσοδος).{0,55}\b(?:πενήντα|εκατό|\d+)\s+βήμα/i,
      /\b(?:πενήντα|εκατό|διακόσια|τριάντα|\d+)\s+βημάτων?\b/i,
      /μετρά\s+νοερά.{0,45}βήμα/i,
      /κάθε βήμα.{0,60}(?:μετρή|αποστολ|πρόοδο)/i
    ];
    return String(sourceText||"").split(/(?<=[.!?])(?=\s|$)/).filter(part=>{
      const trimmed=part.trim();
      if(!trimmed) return true;
      return !hiddenMechanics.some(pattern=>pattern.test(trimmed));
    }).join("").replace(/[ \t]+\n/g,"\n").replace(/\n{3,}/g,"\n\n").trim();
  }

  function cleanStoryChoiceText(value){
    let text=String(value||"").trim()
      .replace(/\s*\((?:\d+\s+)?βήματα?[^)]*\)/gi,"")
      .replace(/\s*\(Side Quest\)/gi,"")
      .replace(/και ξεκίνα την πορεία των \d+ βημάτων προς/gi,"και πάρε τον δρόμο προς")
      .replace(/και ξεκίνα τα \d+ βήματα προς/gi,"και κατευθύνσου προς")
      .replace(/και ξεκίνα τα \d+ βήματα για το/gi,"και αναζήτησε το")
      .replace(/και ξεκίνα τα \d+ βήματα της εισόδου/gi,"και πέρασε στο εσωτερικό")
      .replace(/και ξεκίνα τα \d+ βήματα της δοκιμασίας/gi,"και δοκίμασε τη δύναμή σου στη δοκιμασία")
      .replace(/και ξεκίνα τα \d+ βήματα της επιστροφής προς/gi,"και πάρε τον δρόμο της επιστροφής προς")
      .replace(/\s*\(\d+\s+βήματα[^)]*\)/gi,"")
      .replace(/\s*\(Side Quest\)/gi,"")
      .replace(/ξεκίνα τα \d+ βήματα προς τον/gi,"προχώρησε προς τον")
      .replace(/ξεκίνα τα \d+ βήματα προς την/gi,"προχώρησε προς την")
      .replace(/ξεκίνα τα \d+ βήματα της εισόδου/gi,"πέρασε στο εσωτερικό")
      .replace(/ξεκίνα τα \d+ βήματα για το/gi,"αναζήτησε το")
      .replace(/\s+/g," ").trim();
    if(/(?:έλεγξε|βεβαιώσου|γέμισε).{0,100}(?:καρδι|fair(?:y|ies)|εφόδι|μπουκάλ)/i.test(text))
      return "Πάρε μια στιγμή να συγκεντρωθείς και ετοιμάσου για όσα σε περιμένουν.";
    if(/(?:καρδιές|καρδιά).{0,50}(?:κρυμμέν|μαζέψ|βρεις)|(?:κρυμμέν|μαζέψ|βρεις).{0,50}καρδι/i.test(text))
      text=text.replace(/καρδι(?:ές|ών)/gi,"θησαυρούς");
    text=text.replace(/\s*\([^)]*Side Quest[^)]*\)/gi,"");
    return text;
  }

  function parseStoryBookSections(bookText){
    const lines=String(bookText||"").replace(/\r/g,"").split("\n");
    const chapterTitles={};
    lines.forEach(line=>{
      const match=line.trim().match(/^ΚΕΦΑΛΑΙΟ\s+(\d+):\s*(.+)$/);
      if(match) chapterTitles[Number(match[1])]=line.trim();
    });
    const headings=lines.map((line,index)=>({line:line.trim(),index}))
      .filter(item=>/^Ενότητα\s+\d+\.\d+:/i.test(item.line));
    const bossByChapter={1:["ball_chain_trooper"],2:["armos_knights"],3:["lanmolas"],4:["moldorm"],6:["agahnim_1"],7:["helmasaur_king"],8:["arrghus"],9:["mothula"],10:["kholdstare"],11:["vitreous"],12:["trinexx"],13:["agahnim_2","ganon"]};
    const rewardsBySection={
      "1.3":["Fighter's Sword","Fighter's Shield"],"1.4":["Boomerang"],"1.5":["Big Key"],"1.6":["Zelda rescued"],
      "2.3":["Bow"],"2.5":["Pendant of Courage","Heart Container"],
      "3.1":["Book of Mudora"],"3.3":["Power Glove"],"3.5":["Pendant of Power","Heart Container"],
      "4.3":["Hookshot"],"4.5":["Pendant of Wisdom","Heart Container"],
      "5.3":["Master Sword"],"5.5":["Dark World unlocked"],"6.3":["Magic Hammer"],"6.5":["Dark World unlocked"],
      "7.3":["Silver Arrows"],"7.5":["Crystal 1","Heart Container"],"8.3":["Blue Mail"],"8.5":["Crystal 2","Heart Container"],
      "9.3":["Fire Rod"],"9.5":["Crystal 3","Heart Container"],"10.3":["Red Mail"],"10.5":["Crystal 4","Heart Container"],
      "11.3":["Cane of Somaria"],"11.5":["Crystal 5","Heart Container"],"12.3":["Mirror Shield"],"12.5":["Crystal 6","Heart Container","Zelda rescued"],
      "13.3":["Silver Arrows","Golden Sword"],"13.5":["The End"]
    };
    const chapterOneImages={1:"images/chapter-01/1.png",2:"images/chapter-01/2.png",3:"images/chapter-01/3.png",4:"images/chapter-01/6.png",5:"images/chapter-01/8.png",6:"images/chapter-01/7.png"};
    const chapters=[];
    for(let chapter=1;chapter<=13;chapter++){
      const group=headings.filter(item=>Number(item.line.match(/^Ενότητα\s+(\d+)/)[1])===chapter);
      if(!group.length) throw new Error("Λείπουν οι ενότητες του κεφαλαίου "+chapter+" από το βιβλίο.");
      const scenes=group.map((heading,index)=>{
        const next=headings.find(item=>item.index>heading.index);
        const end=next?next.index:lines.length;
        const body=lines.slice(heading.index+1,end)
          .filter(line=>!/^ΚΕΦΑΛΑΙΟ\s+\d+:/i.test(line.trim())&&!/^[-=]{3,}$/.test(line.trim())&&!/^ΤΕΛΟΣ ΤΗΣ ΙΣΤΟΡΙΑΣ/i.test(line.trim()));
        while(body.length&&!body[0].trim()) body.shift();
        while(body.length&&!body[body.length-1].trim()) body.pop();
        const match=heading.line.match(/^Ενότητα\s+(\d+)\.(\d+):/);
        const sectionNumber=match[1]+"."+match[2];
        const last=index===group.length-1;
        const bossIds=last?(bossByChapter[chapter]||[]):[];
        const rawSectionText=body.join("\n").trim();
        const choiceMatch=rawSectionText.match(/ΕΠΙΛΟΓΕΣ ΓΙΑ ΤΟΝ ΛΙΝΚ:\s*([\s\S]*)$/i);
        const choiceBlock=choiceMatch?choiceMatch[1]:"";
        const choices=[...choiceBlock.matchAll(/^\s*\d+\.\s*(.+?)\s*$/gm)].map((match,choiceIndex)=>({id:String(choiceIndex+1),text:cleanStoryChoiceText(match[1])}));
        const narrativeText=choiceMatch?rawSectionText.slice(0,choiceMatch.index).trim():rawSectionText;
        const scene={
          id:"book_ch"+String(chapter).padStart(2,"0")+"_sec_"+String(index+1).padStart(2,"0"),
          chapter,
          section_number:sectionNumber,
          section_label:"Ενότητα "+sectionNumber,
          title:heading.line,
          source_story:rawSectionText,
          story:cleanStoryNarrative(narrativeText),
          choices,
          objective:"",
          step_target:5000,
          step_stages:[{title:"Πρόοδος ενότητας",target:5000}],
          boss_encounter:bossIds.length>0,
          chapter_end:last,
          image_caption:heading.line
        };
        if(bossIds.length){scene.boss_ids=bossIds;scene.boss_id=bossIds[0];}
        if(rewardsBySection[sectionNumber])scene.rewards=rewardsBySection[sectionNumber];
        if(chapter===1&&chapterOneImages[index+1])scene.image_file=chapterOneImages[index+1];
        return scene;
      });
      chapters.push({chapter,title:chapterTitles[chapter]||("ΚΕΦΑΛΑΙΟ "+chapter),scenes});
    }
    return chapters;
  }
  async function loadBattleAndScenes(){
    try{
      const [battleResponse,storyResponse]=await Promise.all([fetch(BATTLE_DATA_URL,{cache:"no-cache"}),fetch(STORY_BOOK_URL,{cache:"no-cache"})]);
      if(!battleResponse.ok) throw new Error("battle data HTTP "+battleResponse.status);
      if(!storyResponse.ok) throw new Error("story book HTTP "+storyResponse.status);
      BATTLE_DATA=await battleResponse.json();
      const sceneData={chapters:parseStoryBookSections(await storyResponse.text())};
      STORY_SCENES=(sceneData.chapters||[]).flatMap(ch=>(ch.scenes||[]).map(scene=>({...scene,chapter:ch.chapter,chapter_title:ch.title,chapter_summary:ch.chapter_summary,location:ch.location,world:ch.world})));
      QUESTS.forEach(quest=>{
        const bookChapter=(sceneData.chapters||[]).find(ch=>Number(ch.chapter)===Number(quest.chapter));
        if(bookChapter){
          quest.book_title=bookChapter.title;
          quest.banner=bookChapter.title;
          quest.target_name=bookChapter.title.replace(/^ΚΕΦΑΛΑΙΟ\s+\d+\s*:\s*/,"");
          quest.mission_description="Οι κύριες αποστολές αυτού του κεφαλαίου είναι οι "+bookChapter.scenes.length+" ενότητες του αυθεντικού βιβλίου.";
          quest.completion_condition="Ολοκλήρωσε όλες τις ενότητες του κεφαλαίου και την τελική αναμέτρηση, όπου υπάρχει.";
        }
      });
      renderInventory();
      renderMissions();
      renderQuest();
      renderStoryScene();renderBossPanel();
    }catch(error){console.error("Zelda Traveler battle/story load error",error);}
  }
  window.ZeldaTraveler=window.ZeldaTraveler||{};
  window.ZeldaTraveler.getBattleState=()=>JSON.parse(JSON.stringify(battleState));
  window.ZeldaTraveler.getStorySceneProgress=()=>({sceneIndex:storySceneIndex,steps:storySceneSteps});
  window.ZeldaTraveler.getCurrentStoryScene=()=>{const q=QUESTS[activeQuestIndex];const s=q?STORY_SCENES.filter(x=>x.chapter===q.chapter)[Math.min(storySceneIndex,Math.max(0,STORY_SCENES.filter(x=>x.chapter===q.chapter).length-1))]:null;return s?JSON.parse(JSON.stringify(s)):null;};
  function zeldaLocalDate(){
    const parts=new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Athens",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());
    const part=name=>parts.find(item=>item.type===name)?.value||"00";
    return part("year")+"-"+part("month")+"-"+part("day");
  }
  function applyPendingZeldaActivitySteps(){
    if(!QUESTS.length||!STORY_SCENES.length)return;
    if(!campaignStartDate){campaignStartDate=zeldaLocalDate();localStorage.setItem("zeldaTravelerCampaignStartDate",campaignStartDate);}
    const today=zeldaLocalDate();
    const rows=[...(latestZeldaActivityRows||[])].filter(row=>row&&row.activity_date>=campaignStartDate&&row.activity_date<=today).sort((a,b)=>String(a.activity_date).localeCompare(String(b.activity_date)));
    for(const row of rows){
      const date=String(row.activity_date),total=Math.max(0,Math.floor(Number(row.steps)||0));
      let appliedToday=Math.max(0,Number(zeldaAppliedByDate[date])||0),remaining=Math.max(0,total-appliedToday);
      if(!remaining)continue;
      if(activeSideQuestId&&activeSideQuestType){
        const sideQuest=findSideQuest(activeSideQuestType,activeSideQuestId);
        if(!sideQuest){activeSideQuestId="";activeSideQuestType="";localStorage.setItem("zeldaTravelerActiveSideQuestId","");localStorage.setItem("zeldaTravelerActiveSideQuestType","");}
        else{
          const key=sideQuestProgressKey(activeSideQuestType,activeSideQuestId),plan=getSideQuestTravelPlan(sideQuest);
          const travel=sideQuestTravelProgressById[key]||{from:plan.from,to:plan.to,required:plan.required,progress:0};
          const travelTarget=Math.max(0,Number(travel.required)||0),travelProgress=Math.max(0,Number(travel.progress)||0);
          if(travelProgress<travelTarget){
            const travelAmount=Math.min(remaining,travelTarget-travelProgress);
            travel.progress=travelProgress+travelAmount;sideQuestTravelProgressById[key]=travel;
            remaining-=travelAmount;appliedToday+=travelAmount;
            if(travel.progress>=travelTarget&&travel.to){currentAdventureLocation=travel.to;localStorage.setItem("zeldaTravelerCurrentLocation",currentAdventureLocation);}
            localStorage.setItem("zeldaTravelerSideQuestTravelProgress",JSON.stringify(sideQuestTravelProgressById));
            localStorage.setItem(zeldaAppliedKey("byDate"),JSON.stringify({...zeldaAppliedByDate,[date]:appliedToday}));
            queueGameStateSave();renderMissions();
            if(!remaining)continue;
          }
          const target=getSideQuestTarget(sideQuest),progress=Math.max(0,Number(sideQuestProgressById[key])||0),available=Math.max(0,target-progress);
          if(!available)return;
          const amount=Math.min(remaining,available);
          sideQuestProgressById[key]=progress+amount;appliedToday+=amount;zeldaAppliedByDate[date]=appliedToday;
          localStorage.setItem("zeldaTravelerSideQuestProgress",JSON.stringify(sideQuestProgressById));
          localStorage.setItem(zeldaAppliedKey("byDate"),JSON.stringify(zeldaAppliedByDate));
          queueGameStateSave();renderMissions();
          if(amount<remaining||progress+amount>=target)return;
          continue;
        }
      }
      const quest=QUESTS[activeQuestIndex];if(!quest)return;
      const scenes=STORY_SCENES.filter(scene=>scene.chapter===quest.chapter),scene=scenes[storySceneIndex];
      if(!scene||scene.final_scene)return;
      const target=getSceneStepTarget(scene);if(!target)return;
      const available=Math.max(0,target-storySceneSteps);if(!available)return;
      const amount=Math.min(remaining,available);
      const previousQuestIndex=activeQuestIndex,previousSceneIndex=storySceneIndex;
      if(!window.ZeldaTraveler.addSteps(amount))return;
      zeldaAppliedByDate[date]=appliedToday+amount;
      localStorage.setItem(zeldaAppliedKey("byDate"),JSON.stringify(zeldaAppliedByDate));
      queueGameStateSave();
      if(amount<remaining){
        if(activeQuestIndex!==previousQuestIndex||storySceneIndex!==previousSceneIndex) continue;
        return;
      }
    }
  }

  function renderZeldaAccount(player){
    const form=document.getElementById("zeldaAccountForm"),active=document.getElementById("zeldaAccountActive"),status=document.getElementById("zeldaAccountStatus");
    if(player){activeZeldaPlayerId=String(player.id);localStorage.setItem("zeldaTravelerActivePlayerId",activeZeldaPlayerId);localStorage.setItem("zeldaTravelerActivePlayerName",String(player.name||"Παίκτης"));form.hidden=true;active.hidden=false;document.getElementById("zeldaPlayerWelcome").textContent="Συνδεδεμένος παίκτης: "+(player.name||"Παίκτης");status.textContent="Ο λογαριασμός σου είναι ενεργός. Η πρόοδος και τα βήματά σου συνδέονται με αυτόν τον λογαριασμό.";}
    else{activeZeldaPlayerId="legacy";localStorage.removeItem("zeldaTravelerActivePlayerId");localStorage.removeItem("zeldaTravelerActivePlayerName");form.hidden=false;active.hidden=true;if(!status.dataset.error)status.textContent="Η πρόοδός σου αποθηκεύεται σε αυτή τη συσκευή. Κάνε εγγραφή ή σύνδεση για ασφαλή αποθήκευση και συγχρονισμό σε άλλες συσκευές.";}
    if(goalDisplay)goalDisplay.textContent=getZeldaDisplayName();
    renderMissions();
    renderChapterAccessGate(STORY_SCENES.filter(scene=>scene.chapter===Number(QUESTS[activeQuestIndex]?.chapter || 1))[storySceneIndex]);
  }
  const READER_PREFS_KEY="zeldaTravelerReaderPreferencesV1";
  const defaultReaderPrefs={bold:true,size:"normal",font:"serif",theme:"parchment",spacing:"relaxed"};
  function readReaderPrefs(){
    try{return {...defaultReaderPrefs,...JSON.parse(localStorage.getItem(READER_PREFS_KEY)||"{}")};}
    catch(_){return {...defaultReaderPrefs};}
  }
  function applyReaderPrefs(prefs=readReaderPrefs()){
    const body=document.body;
    body.classList.toggle("reader-bold",!!prefs.bold);
    body.classList.toggle("reader-underline",!!prefs.underline);
    ["small","normal","large","xlarge"].forEach(value=>body.classList.toggle("reader-size-"+value,prefs.size===value));
    body.classList.toggle("reader-font-sans",prefs.font==="sans");
    ["parchment","night","contrast"].forEach(value=>body.classList.toggle("reader-theme-"+value,prefs.theme===value));
    ["normal","relaxed","wide"].forEach(value=>body.classList.toggle("reader-spacing-"+value,prefs.spacing===value));
  }
  function initializeReaderPreferences(){
    const prefs=readReaderPrefs();
    const controls={
      bold:document.getElementById("readerBold"),
      underline:document.getElementById("readerUnderline"),
      size:document.getElementById("readerTextSize"),
      font:document.getElementById("readerFont"),
      theme:document.getElementById("readerTheme"),
      spacing:document.getElementById("readerSpacing")
    };
    controls.bold.checked=!!prefs.bold;
    controls.underline.checked=!!prefs.underline;
    controls.size.value=prefs.size;
    controls.font.value=prefs.font;
    controls.theme.value=prefs.theme;
    controls.spacing.value=prefs.spacing;
    const syncChoiceButtons=()=>{
      document.querySelectorAll("[data-reader-target]").forEach(button=>{
        const active=controls[({readerTextSize:"size",readerFont:"font",readerTheme:"theme",readerSpacing:"spacing"})[button.dataset.readerTarget]]?.value===button.dataset.value;
        button.classList.toggle("selected",!!active);
        button.setAttribute("aria-pressed",active?"true":"false");
      });
    };
    const save=()=>{
      const next={bold:controls.bold.checked,underline:controls.underline.checked,size:controls.size.value,font:controls.font.value,theme:controls.theme.value,spacing:controls.spacing.value};
      localStorage.setItem(READER_PREFS_KEY,JSON.stringify(next));
      applyReaderPrefs(next);
      syncChoiceButtons();
    };
    document.querySelectorAll("[data-reader-target]").forEach(button=>{
      button.addEventListener("click",()=>{
        const map={readerTextSize:"size",readerFont:"font",readerTheme:"theme",readerSpacing:"spacing"};
        const control=controls[map[button.dataset.readerTarget]];
        if(!control)return;
        control.value=button.dataset.value;
        save();
      });
    });
    Object.values(controls).forEach(control=>{
      control.addEventListener("input",save);
      control.addEventListener("change",save);
    });
    document.getElementById("readerReset").addEventListener("click",()=>{
      localStorage.removeItem(READER_PREFS_KEY);
      controls.bold.checked=defaultReaderPrefs.bold;
      controls.underline.checked=defaultReaderPrefs.underline;
      controls.size.value=defaultReaderPrefs.size;
      controls.font.value=defaultReaderPrefs.font;
      controls.theme.value=defaultReaderPrefs.theme;
      controls.spacing.value=defaultReaderPrefs.spacing;
      applyReaderPrefs(defaultReaderPrefs);
      syncChoiceButtons();
    });
    applyReaderPrefs(prefs);
    syncChoiceButtons();
  }
  initializeReaderPreferences();

  function updateZeldaCredentialField(){
    const mode=document.getElementById("zeldaCredentialType").value,input=document.getElementById("zeldaPlayerPin"),label=document.getElementById("zeldaCredentialLabel");
    if(mode==="pin"){label.textContent="PIN (4–8 ψηφία)";input.inputMode="numeric";input.pattern="[0-9]*";input.maxLength=8;input.minLength=4;input.placeholder="4–8 ψηφία";}
    else{label.textContent="Κωδικός πρόσβασης (6–20 χαρακτήρες)";input.removeAttribute("inputmode");input.removeAttribute("pattern");input.maxLength=20;input.minLength=6;input.placeholder="6–20 χαρακτήρες";}
  }
  document.getElementById("zeldaCredentialType").addEventListener("change",updateZeldaCredentialField);
  const ZELDA_SAVED_PLAYERS_KEY = "zeldaTravelerSavedPlayersV1";
  function getSavedZeldaPlayers(){
    try{
      const names=JSON.parse(localStorage.getItem(ZELDA_SAVED_PLAYERS_KEY)||"[]");
      return Array.isArray(names)?names.filter(name=>typeof name==="string").slice(0,12):[];
    }catch(_){return [];}
  }
  function rememberZeldaPlayer(name){
    const normalized=String(name||"").trim().normalize("NFC");
    if(!normalized)return;
    const names=getSavedZeldaPlayers().filter(item=>item.toLocaleLowerCase("el-GR")!==normalized.toLocaleLowerCase("el-GR"));
    names.unshift(normalized);
    localStorage.setItem(ZELDA_SAVED_PLAYERS_KEY,JSON.stringify(names.slice(0,12)));
    renderSavedZeldaPlayers();
  }
  function renderSavedZeldaPlayers(){
    const list=document.getElementById("zeldaSavedPlayers");
    if(!list)return;
    list.replaceChildren(...getSavedZeldaPlayers().map(name=>{
      const option=document.createElement("option");option.value=name;return option;
    }));
  }
  renderSavedZeldaPlayers();

  async function zeldaAccountSubmit(action){
    const nameInput=document.getElementById("zeldaPlayerName");
    const name=nameInput.value.trim().normalize("NFC");
    const credential=document.getElementById("zeldaPlayerPin").value;
    const credentialType=document.getElementById("zeldaCredentialType").value;
    const status=document.getElementById("zeldaAccountStatus");
    document.getElementById("zeldaPlayerPin").autocomplete=action==="registerZeldaPlayer"?"new-password":"current-password";
    status.dataset.error="";
    if(!/^[\p{L}\p{N}_-]{1,24}$/u.test(name)){
      status.dataset.error="1";
      status.textContent="Το όνομα παίκτη πρέπει να είναι μία λέξη, χωρίς κενά ή σύμβολα.";
      return;
    }
    if(credentialType==="pin"?!/^\d{4,8}$/.test(credential):!/^[\p{L}\p{N}]{6,20}$/u.test(credential)){
      status.dataset.error="1";
      status.textContent=credentialType==="pin"
        ?"Το PIN πρέπει να έχει 4 έως 8 ψηφία."
        :"Ο κωδικός πρέπει να έχει 6 έως 20 γράμματα ή αριθμούς, χωρίς κενά.";
      return;
    }
    nameInput.value=name;
    status.textContent=action==="registerZeldaPlayer"?"Δημιουργία λογαριασμού...":"Έλεγχος στοιχείων...";
    try{
      const data=await window.zeldaActivityRequest(action,{name,credential,credentialType},"");
      if(!/^[0-9a-f]{64}$/.test(data.playerToken||""))throw new Error("Δεν επιστράφηκε έγκυρο κλειδί λογαριασμού.");
      localStorage.setItem(ZELDA_PLAYER_TOKEN_KEY,data.playerToken);
      rememberZeldaPlayer(data.player?.name||name);
      document.getElementById("zeldaPlayerPin").value="";
      renderZeldaAccount(data.player);
      await initializeZeldaCloudState();
      renderQuest();renderInventory();renderMissions();renderStoryScene();renderBossPanel();
      await syncZeldaActivitySteps();
    }
    catch(error){status.dataset.error="1";status.textContent=error.message||"Δεν ολοκληρώθηκε η σύνδεση.";}
  }
  async function initializeZeldaPlayer(){
    const token=localStorage.getItem(ZELDA_PLAYER_TOKEN_KEY);
    if(!token){renderZeldaAccount(null);restoreZeldaGuestProgress();return;}
    try{
      const data=await window.zeldaActivityRequest("zeldaPlayerMe",{},token);
      renderZeldaAccount(data.player);
    }catch(error){
      if(error.status===401){
        localStorage.removeItem(ZELDA_PLAYER_TOKEN_KEY);
        renderZeldaAccount(null);
        restoreZeldaGuestProgress();
        document.getElementById("zeldaAccountStatus").textContent="Η σύνδεση έληξε. Συνδέσου ξανά με το όνομα και το PIN σου.";
        return;
      }
      const cachedId=localStorage.getItem("zeldaTravelerActivePlayerId");
      if(cachedId&&cachedId!=="legacy"){
        renderZeldaAccount({id:cachedId,name:localStorage.getItem("zeldaTravelerActivePlayerName")||"Παίκτης"});
        document.getElementById("zeldaAccountStatus").textContent="Ο λογαριασμός διατηρήθηκε. Δεν ήταν δυνατός ο προσωρινός έλεγχος σύνδεσης· η τοπική πρόοδος παραμένει διαθέσιμη.";
        return;
      }
      document.getElementById("zeldaAccountStatus").textContent="Δεν ήταν δυνατός ο έλεγχος του λογαριασμού. Έλεγξε τη σύνδεση και δοκίμασε ξανά χωρίς να δημιουργήσεις νέο λογαριασμό.";
      return;
    }
    try{
      await initializeZeldaCloudState();
    }catch(error){
      const status=document.getElementById("zeldaAccountStatus");
      if(status) status.textContent="Ο λογαριασμός είναι ενεργός, αλλά ο συγχρονισμός της προόδου απέτυχε προσωρινά. Η τοπική πρόοδος δεν διαγράφηκε και θα γίνει νέα προσπάθεια.";
    }
  }
  updateZeldaCredentialField();
  document.getElementById("chapterGateRegisterBtn").addEventListener("click",()=>openZeldaAccountSettings("register"));
  document.getElementById("chapterGateLoginBtn").addEventListener("click",()=>openZeldaAccountSettings("login"));
  document.getElementById("chapterGateReplayBtn").addEventListener("click",replayZeldaFirstChapter);
  document.getElementById("chapterGateContinueBtn").addEventListener("click",()=>goToZeldaQuest(activeQuestIndex + 1));
  document.getElementById("zeldaRegisterBtn").addEventListener("click",()=>window.openZeldaRegisterWizard?.());
  document.getElementById("zeldaLoginBtn").addEventListener("click",()=>zeldaAccountSubmit("loginZeldaPlayer"));
  document.getElementById("zeldaResetProgressBtn").addEventListener("click", resetZeldaGameProgress);
  document.getElementById("zeldaLogoutBtn").addEventListener("click",async()=>{
    const token=localStorage.getItem(ZELDA_PLAYER_TOKEN_KEY);
    if(token){await saveZeldaCloudStateNow();try{await window.zeldaActivityRequest("logoutZeldaPlayer",{},token);}catch(_){}}
    localStorage.setItem(ZELDA_GUEST_STATE_KEY,JSON.stringify(captureZeldaGameState(false)));
    localStorage.removeItem(ZELDA_PLAYER_TOKEN_KEY);
    zeldaCloudVersion=0;
    renderZeldaAccount(null);
    restoreZeldaGuestProgress();
    latestZeldaTodaySteps=0;stepsDisplay.textContent="—";renderTodayStepProgress();
    const status=document.getElementById("activitySyncStatus");if(status)status.textContent="";
  });
  document.getElementById("zeldaConnectActivityBtn").addEventListener("click",async()=>{
    const token=localStorage.getItem(ZELDA_PLAYER_TOKEN_KEY);if(!token){alert("Συνδέσου πρώτα στον λογαριασμό Zelda.");return;}
    const button=document.getElementById("zeldaConnectActivityBtn");button.disabled=true;button.textContent="Δημιουργία ασφαλούς σύνδεσης...";
    try{const data=await window.zeldaActivityRequest("createZeldaDevicePairCode",{},token);if(!/^[0-9a-f]{64}$/.test(data.pairCode||""))throw new Error("Δεν δημιουργήθηκε έγκυρος κωδικός.");location.href="seemsfunnyactivity://zelda-connect?code="+data.pairCode;button.textContent="Άνοιγμα Activity APK...";}
    catch(error){button.textContent=error.message||"Αποτυχία σύνδεσης";setTimeout(()=>{button.textContent="Σύνδεση Activity APK";button.disabled=false;},2500);}
  });

  async function syncZeldaActivitySteps(){
    if(zeldaActivitySyncBusy) return;
    const playerToken=localStorage.getItem(ZELDA_PLAYER_TOKEN_KEY);
    if(!playerToken)return;
    zeldaActivitySyncBusy=true;
    try{
      const data=await window.zeldaActivityRequest("zeldaPlayerSteps",{},playerToken);
      const today=zeldaLocalDate();
      const activityRows=data.days||[];
      latestZeldaActivityRows=activityRows;
      const row=activityRows.find(item=>item.activity_date===today);
      latestZeldaTodaySteps=Math.max(0,Math.floor(Number(row&&row.steps)||0));
      renderTodayStepProgress();
      stepsDisplay.textContent=latestZeldaTodaySteps.toLocaleString("el-GR");
      renderCampaignProgress(activityRows);
      // Re-render all active objectives after recalculating the player's
      // difficulty from completed days, so lowered/raised targets take effect
      // immediately without losing already-earned progress.
      renderStoryScene();
      renderMissions();
      renderBossPanel();
      const status=document.getElementById("activitySyncStatus");
      if(status) status.textContent="Λογαριασμός Zelda · "+new Date().toLocaleTimeString("el-GR",{hour:"2-digit",minute:"2-digit"});
      applyPendingZeldaActivitySteps();
    }catch(error){
      const status=document.getElementById("activitySyncStatus");
      if(status) status.textContent=error.message||"Αποτυχία λήψης βημάτων από Activity";
      if(error.status===401){localStorage.removeItem(ZELDA_PLAYER_TOKEN_KEY);renderZeldaAccount(null);}
    }finally{zeldaActivitySyncBusy=false;}
  }
  async function initializeZeldaActivity(){
    if(localStorage.getItem(ZELDA_PLAYER_TOKEN_KEY)) await syncZeldaActivitySteps();
    else {
      const status=document.getElementById("activitySyncStatus");
      if(status) status.textContent="";
    }
  }

  window.ZeldaTraveler.addSteps=delta=>{
    const amount=Math.max(0,Math.floor(Number(delta)||0));
    if(!amount || !STORY_SCENES.length) return false;
    const currentChapter=QUESTS[activeQuestIndex] ? QUESTS[activeQuestIndex].chapter : 1;
    const scenes=STORY_SCENES.filter(s=>s.chapter===currentChapter);
    if(!scenes.length) return false;
    const currentScene=scenes[storySceneIndex];
    if(!currentScene || currentScene.final_scene) return false;
    const currentTarget=getSceneStepTarget(currentScene);
    if(!currentTarget) return false;
    storySceneSteps=Math.min(currentTarget,storySceneSteps+amount);
    localStorage.setItem("zeldaTravelerStorySceneIndex",String(storySceneIndex));
    localStorage.setItem("zeldaTravelerStorySceneSteps",String(storySceneSteps));
    queueGameStateSave();
    renderStoryScene();
    // Completing a normal story quest advances directly to the next scene.
    // Boss encounters still require the actual battle to be won.
    const choiceReady=!Array.isArray(currentScene.choices)||!currentScene.choices.length||!!storyChoiceSelections[currentScene.id];
    if(storySceneSteps>=currentTarget && choiceReady && !currentScene.boss_encounter && !currentScene.boss_id && !(Array.isArray(currentScene.boss_ids)&&currentScene.boss_ids.length)) advanceStoryScene(false);
    return true;
  };
  window.ZeldaTraveler.setHearts=value=>{battleState.hearts=Math.max(1,Math.min(20,Number(value)||1));saveBattleState();renderBossPanel();};
  window.ZeldaTraveler.addFairy=()=>{battleState.fairies=Math.min(4,battleState.fairies+1);saveBattleState();renderInventory();renderBossPanel();};
  window.ZeldaTraveler.unlockBossItem=id=>{unlockedItemNames.add(id);localStorage.setItem("zeldaTravelerUnlockedItems",JSON.stringify([...unlockedItemNames]));queueGameStateSave();renderInventory();renderBossPanel();};

  let QUESTS = [];
  let QUEST_DATA = { optional_checklist: [] };
  let activeQuestIndex = 0;

  const stepsDisplay = document.getElementById("stepsDisplay");
  const goalDisplay = document.getElementById("goalDisplay");
  const stageDisplay = document.getElementById("stageDisplay");
  const linkMarker = document.getElementById("linkMarker");
  const routeLine = document.getElementById("routeLine");
  const questBannerText = document.getElementById("questBannerText");
  const storyLine1 = document.getElementById("storyLine1");
  const storyLine2 = document.getElementById("storyLine2");
  const missionTitle = document.getElementById("missionTitle");
  const missionDesc = document.getElementById("missionDesc");
  const unlockedItemsStrip = document.getElementById("unlockedItemsStrip");
  const inventoryArt = document.getElementById("inventoryArt");
  const mainMissionList = document.getElementById("mainMissionList");
  const sideMissionList = document.getElementById("sideMissionList");
  const mapPositionStatus = document.getElementById("mapPositionStatus");
  const unlockedItemNames = new Set(JSON.parse(localStorage.getItem("zeldaTravelerUnlockedItems") || "[]"));
  const completedMissionSteps = new Set(JSON.parse(localStorage.getItem("zeldaTravelerCompletedMissionSteps") || "[]"));
  const completedOptionalSteps = new Set(JSON.parse(localStorage.getItem("zeldaTravelerCompletedOptionalSteps") || "[]"));
  const completedChapters = new Set(JSON.parse(localStorage.getItem("zeldaTravelerCompletedChapters") || "[]").map(Number));
  const completedStoryEvents = new Set(JSON.parse(localStorage.getItem("zeldaTravelerCompletedStoryEvents") || "[]"));

  const ZELDA_GUEST_STATE_KEY = "zeldaTravelerGuestProgressV1";
  let zeldaCloudVersion = 0;
  let zeldaCloudSaveTimer = null;
  let zeldaCloudSaveBusy = false;
  let zeldaCloudSaveQueued = false;
  let applyingZeldaCloudState = false;
  function isZeldaLoggedIn() {
    return !!localStorage.getItem(ZELDA_PLAYER_TOKEN_KEY) && activeZeldaPlayerId !== "legacy";
  }
  function getZeldaDisplayName(){return isZeldaLoggedIn()?(localStorage.getItem("zeldaTravelerActivePlayerName")||"Link"):(localStorage.getItem("zeldaTravelerGuestName")||"Link");}
  function isZeldaChapterUnlocked(index) {
    if (index <= 0) return true;
    if (index >= QUESTS.length) return false;
    const chapter = Number(QUESTS[index]?.chapter) || index + 1;
    // The final chapter is deliberately held until the 30th calendar day.
    if (chapter >= 13 && getCampaignDayNumber() < 30) return false;
    for (let required = 1; required < chapter; required++) {
      if (!completedChapters.has(required)) return false;
    }
    return true;
  }
  const storyEventMissionMap = {
    zelda_delivered_to_sanctuary: "book_ch01_sec_06",
    desert_palace_first_section: "book_ch03_sec_01",
    master_sword_claimed: "book_ch05_sec_03",
    turtle_rock_region_reached: "book_ch12_sec_01",
    turtle_rock_outer_ledge_reached: "book_ch12_sec_02",
    mushroom_delivered: "ch01_step_17"
  };
  function isDerivedZeldaStoryEvent(eventId) {
    return Object.prototype.hasOwnProperty.call(storyEventMissionMap, eventId) || /^boss_.+_defeated$/.test(eventId);
  }
  function hasZeldaStoryEvent(eventId) {
    if (!eventId || completedStoryEvents.has(eventId)) return true;
    if (eventId === "zelda_delivered_to_sanctuary" && completedChapters.has(1)) return true;
    const missionId = storyEventMissionMap[eventId];
    if (missionId && completedMissionSteps.has(missionId)) return true;
    const bossMatch = /^boss_(.+)_defeated$/.exec(eventId);
    return !!(bossMatch && (battleState.defeatedBosses || []).includes(bossMatch[1]));
  }
  function captureZeldaGameState(guestOnly = false) {
    const chapter = Math.max(1, Number(QUESTS[activeQuestIndex]?.chapter) || 1);
    const firstChapterScenes = STORY_SCENES.filter(scene => scene.chapter === 1);
    const sceneIndex = storySceneIndex;
    return {
      schemaVersion: 3,
      chapter,
      activeQuestIndex,
      storySceneIndex: Math.max(0, Number(sceneIndex) || 0),
      storySceneSteps: Math.max(0, Number(storySceneSteps) || 0),
      campaignStartDate: campaignStartDate || zeldaLocalDate(),
      walkingDates: JSON.parse(JSON.stringify(zeldaWalkingDates)),
      activeSideQuestId,
      activeSideQuestType,
      sideQuestProgressById: JSON.parse(JSON.stringify(sideQuestProgressById)),
      sideQuestTravelProgressById: JSON.parse(JSON.stringify(sideQuestTravelProgressById)),
      currentAdventureLocation,
      storyChoiceSelections: JSON.parse(JSON.stringify(storyChoiceSelections)),
      battleState: JSON.parse(JSON.stringify(battleState)),
      unlockedItems: [...unlockedItemNames],
      completedMissionSteps: [...completedMissionSteps],
      completedOptionalSteps: [...completedOptionalSteps],
      completedChapters: [...completedChapters],
      completedStoryEvents: [...completedStoryEvents],
      activityApplied: {
        byDate: JSON.parse(JSON.stringify(zeldaAppliedByDate)),
        resetBaselineByDate: JSON.parse(JSON.stringify(zeldaResetBaselineByDate))
      }
    };
  }
  function writeZeldaGameState(state) {
    if (!state || typeof state !== "object") return;
    applyingZeldaCloudState = true;
    try {
      const firstChapterScenes = STORY_SCENES.filter(scene => scene.chapter === 1);
      const requestedIndex = Math.max(0, Math.floor(Number(state.activeQuestIndex) || 0));
      activeQuestIndex = Math.min(QUESTS.length - 1, requestedIndex);
      storySceneIndex = Math.max(0, Math.floor(Number(state.storySceneIndex) || 0));
      storySceneSteps = Math.max(0, Math.floor(Number(state.storySceneSteps) || 0));
      campaignStartDate = /^\d{4}-\d{2}-\d{2}$/.test(String(state.campaignStartDate || "")) ? String(state.campaignStartDate) : (campaignStartDate || zeldaLocalDate());
      localStorage.setItem("zeldaTravelerCampaignStartDate", campaignStartDate);
      zeldaWalkingDates = state.walkingDates && typeof state.walkingDates === "object" && !Array.isArray(state.walkingDates)
        ? Object.fromEntries(Object.entries(state.walkingDates).filter(([date,value]) => /^\d{4}-\d{2}-\d{2}$/.test(date) && value === true))
        : {};
      localStorage.setItem(zeldaAppliedKey("walkingDays"), JSON.stringify(zeldaWalkingDates));
      activeSideQuestId = typeof state.activeSideQuestId === "string" ? state.activeSideQuestId : "";
      activeSideQuestType = typeof state.activeSideQuestType === "string" ? state.activeSideQuestType : "";
      sideQuestProgressById = state.sideQuestProgressById && typeof state.sideQuestProgressById === "object" && !Array.isArray(state.sideQuestProgressById)
        ? Object.fromEntries(Object.entries(state.sideQuestProgressById).filter(([key,value]) => typeof key === "string" && Number.isFinite(Number(value))).map(([key,value]) => [key,Math.max(0,Math.min(100000,Math.floor(Number(value))))]))
        : {};
      localStorage.setItem("zeldaTravelerActiveSideQuestId", activeSideQuestId);
      localStorage.setItem("zeldaTravelerActiveSideQuestType", activeSideQuestType);
      localStorage.setItem("zeldaTravelerSideQuestProgress", JSON.stringify(sideQuestProgressById));
      sideQuestTravelProgressById = state.sideQuestTravelProgressById && typeof state.sideQuestTravelProgressById === "object" ? state.sideQuestTravelProgressById : {};
      localStorage.setItem("zeldaTravelerSideQuestTravelProgress", JSON.stringify(sideQuestTravelProgressById));
      currentAdventureLocation = typeof state.currentAdventureLocation === "string" ? state.currentAdventureLocation : "";
      localStorage.setItem("zeldaTravelerCurrentLocation", currentAdventureLocation);
      storyChoiceSelections = state.storyChoiceSelections && typeof state.storyChoiceSelections === "object" ? state.storyChoiceSelections : storyChoiceSelections;
      localStorage.setItem("zeldaTravelerStoryChoices", JSON.stringify(storyChoiceSelections));
      if (state.battleState && typeof state.battleState === "object") {
        battleState = {
          hearts: Math.max(1, Math.min(20, Number(state.battleState.hearts) || 3)),
          fairies: Math.max(0, Math.min(4, Number(state.battleState.fairies) || 0)),
          usedFairies: Math.max(0, Number(state.battleState.usedFairies) || 0),
          heartPieces: Math.max(0, Math.min(3, Number(state.battleState.heartPieces) || 0)),
          bottles: Math.max(0, Math.min(4, Number(state.battleState.bottles) || 0)),
          rupees: Math.max(0, Number(state.battleState.rupees) || 0),
          defeatedBosses: Array.isArray(state.battleState.defeatedBosses) ? state.battleState.defeatedBosses.filter(x => typeof x === "string") : [],
          retryFromHome: !!state.battleState.retryFromHome,
          deferred: !!state.battleState.deferred,
          ...(state.battleState.retryBossId ? {retryBossId:String(state.battleState.retryBossId)} : {}),
          ...(state.battleState.retryChapter ? {retryChapter:Number(state.battleState.retryChapter)} : {})
        };
      }
      const replaceSet = (target, values) => {
        target.clear();
        if (Array.isArray(values)) values.filter(x => typeof x === "string").forEach(x => target.add(x));
      };
      replaceSet(unlockedItemNames, state.unlockedItems);
      replaceSet(completedMissionSteps, state.completedMissionSteps);
      replaceSet(completedOptionalSteps, state.completedOptionalSteps);
      replaceSet(completedChapters, state.completedChapters);
      replaceSet(completedStoryEvents, state.completedStoryEvents);
      if (!Array.isArray(state.completedChapters)) {
        for (let i = 0; i < requestedIndex; i++) completedChapters.add(Number(QUESTS[i]?.chapter) || i + 1);
      }
      while (activeQuestIndex > 0 && !isZeldaChapterUnlocked(activeQuestIndex)) activeQuestIndex--;
      if (firstChapterScenes.length && activeQuestIndex === 0) storySceneIndex = Math.min(storySceneIndex, firstChapterScenes.length - 1);
      const currentScenes = STORY_SCENES.filter(scene => scene.chapter === Number(QUESTS[activeQuestIndex]?.chapter || 1));
      if (currentScenes.length) storySceneIndex = Math.min(storySceneIndex, currentScenes.length - 1);
      localStorage.setItem("zeldaTravelerBattleState", JSON.stringify(battleState));
      localStorage.setItem("zeldaTravelerStorySceneIndex", String(storySceneIndex));
      localStorage.setItem("zeldaTravelerStorySceneSteps", String(storySceneSteps));
      localStorage.setItem("zeldaTravelerUnlockedItems", JSON.stringify([...unlockedItemNames]));queueGameStateSave();
      localStorage.setItem("zeldaTravelerCompletedMissionSteps", JSON.stringify([...completedMissionSteps]));queueGameStateSave();
      localStorage.setItem("zeldaTravelerCompletedOptionalSteps", JSON.stringify([...completedOptionalSteps]));
      localStorage.setItem("zeldaTravelerCompletedChapters", JSON.stringify([...completedChapters]));
      localStorage.setItem("zeldaTravelerCompletedStoryEvents", JSON.stringify([...completedStoryEvents]));
      const applied = state.activityApplied || {};
      if(applied.byDate&&typeof applied.byDate==="object"&&!Array.isArray(applied.byDate)){
        zeldaAppliedByDate=Object.fromEntries(Object.entries(applied.byDate).filter(([date,value])=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Number(value))).map(([date,value])=>[date,Math.max(0,Math.floor(Number(value)))]));
      }else{
        zeldaAppliedByDate={};
        if(applied.day&&Number(applied.steps)>0) zeldaAppliedByDate[String(applied.day)]=Math.max(0,Math.floor(Number(applied.steps)));
      }
      localStorage.setItem(zeldaAppliedKey("byDate"),JSON.stringify(zeldaAppliedByDate));
      zeldaResetBaselineByDate = applied.resetBaselineByDate && typeof applied.resetBaselineByDate === "object" && !Array.isArray(applied.resetBaselineByDate)
        ? Object.fromEntries(Object.entries(applied.resetBaselineByDate).filter(([date,value])=>/^\\d{4}-\\d{2}-\\d{2}$/.test(date)&&Number.isFinite(Number(value))).map(([date,value])=>[date,Math.max(0,Math.floor(Number(value)))]))
        : {};
      localStorage.setItem(zeldaAppliedKey("resetBaselineByDate"),JSON.stringify(zeldaResetBaselineByDate));
    } finally {
      applyingZeldaCloudState = false;
    }
    renderQuest();
    renderInventory();
    renderMissions();
    renderStoryScene();
    renderBossPanel();
  }
  function storeZeldaGuestProgress() {
    if (isZeldaLoggedIn() || applyingZeldaCloudState) return;
    const state = captureZeldaGameState(true);
    localStorage.setItem(ZELDA_GUEST_STATE_KEY, JSON.stringify(state));
  }
  function restoreZeldaGuestProgress() {
    let state = null;
    try { state = JSON.parse(localStorage.getItem(ZELDA_GUEST_STATE_KEY) || "null"); } catch (_) {}
    if (state) writeZeldaGameState(state);
    else {
      activeQuestIndex = 0;
      storeZeldaGuestProgress();
    }
    renderQuest();
    renderMissions();
    renderStoryScene();
  }
  async function saveZeldaCloudStateNow() {
    const token = localStorage.getItem(ZELDA_PLAYER_TOKEN_KEY);
    if (!token || !isZeldaLoggedIn() || applyingZeldaCloudState) return;
    if (zeldaCloudSaveBusy) { zeldaCloudSaveQueued = true; return; }
    zeldaCloudSaveBusy = true;
    try {
      const result = await window.zeldaActivityRequest("zeldaSaveGameState", {
        state: captureZeldaGameState(false),
        expectedVersion: zeldaCloudVersion
      }, token);
      zeldaCloudVersion = Number(result.version) || zeldaCloudVersion;
      const status = document.getElementById("zeldaAccountStatus");
      if (status && !status.dataset.error) status.textContent = "Η πρόοδός σου αποθηκεύτηκε και συγχρονίζεται σε όλες τις συσκευές.";
    } catch (error) {
      if (error.status === 409) {
        let latest = error.payload && error.payload.state ? error.payload : null;
        if (!latest) {
          try { latest = await window.zeldaActivityRequest("zeldaGetGameState", {}, token); } catch (_) {}
        }
        if (latest && latest.state) {
          zeldaCloudVersion = Number(latest.version) || 0;
          writeZeldaGameState(latest.state);
          const status = document.getElementById("zeldaAccountStatus");
          if (status) status.textContent = "Υπήρχε νεότερη πρόοδος σε άλλη συσκευή. Φορτώθηκε η πιο πρόσφατη αποθήκευση.";
        }
      } else {
        const status = document.getElementById("zeldaAccountStatus");
        if (status) { status.dataset.error = "1"; status.textContent = "Δεν αποθηκεύτηκε η πρόοδος στο cloud: " + (error.message || "Έλεγξε τη σύνδεσή σου."); }
      }
    } finally {
      zeldaCloudSaveBusy = false;
      if (zeldaCloudSaveQueued) {
        zeldaCloudSaveQueued = false;
        scheduleZeldaCloudSave();
      }
    }
  }
  async function resetZeldaGameProgress() {
    const token = localStorage.getItem(ZELDA_PLAYER_TOKEN_KEY);
    if (!token || !isZeldaLoggedIn()) {
      alert("Για επαναφορά προόδου πρέπει πρώτα να συνδεθείς στον λογαριασμό Zelda.");
      return;
    }
    const confirmed = window.confirm(
      "Να γίνει πλήρης επαναφορά της προόδου Zelda;\n\n" +
      "Θα μηδενιστούν κεφάλαια, σκηνές, αποστολές, αντικείμενα, αρχηγοί και βήματα που έχουν ήδη πιστωθεί στο παιχνίδι.\n\n" +
      "Ο λογαριασμός, η σύνδεση Activity APK και το ιστορικό βημάτων θα διατηρηθούν. Η ενέργεια δεν αναιρείται."
    );
    if (!confirmed) return;

    const button = document.getElementById("zeldaResetProgressBtn");
    const status = document.getElementById("zeldaAccountStatus");
    button.disabled = true;
    button.textContent = "Επαναφορά...";
    try {
      // Refresh today's source total first. It remains in the activity history,
      // but the already-recorded total will not be credited a second time.
      const activityData = await window.zeldaActivityRequest("zeldaPlayerSteps", {}, token);
      const today = zeldaLocalDate();
      const activityRows = activityData.days || [];
      latestZeldaActivityRows = activityRows;
      const todayRow = activityRows.find(item => item.activity_date === today);
      latestZeldaTodaySteps = Math.max(0, Math.floor(Number(todayRow && todayRow.steps) || 0));
      renderTodayStepProgress();
      stepsDisplay.textContent = latestZeldaTodaySteps.toLocaleString("el-GR");
      renderCampaignProgress(activityRows);
      if (zeldaCloudSaveTimer) {
        clearTimeout(zeldaCloudSaveTimer);
        zeldaCloudSaveTimer = null;
      }
      while (zeldaCloudSaveBusy) {
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      zeldaCloudSaveQueued = false;

      activeQuestIndex = 0;
      storySceneIndex = 0;
      storySceneSteps = 0;
      // A full reset must also return Link and the story choices to the opening scene.
      currentAdventureLocation = getChapterTravelLocation(1, 0);
      storyChoiceSelections = {};
      sideQuestTravelProgressById = {};
      localStorage.setItem("zeldaTravelerCurrentLocation", currentAdventureLocation);
      localStorage.setItem("zeldaTravelerStoryChoices", "{}");
      localStorage.setItem("zeldaTravelerSideQuestTravelProgress", "{}");
      battleState = {
        hearts: 3, fairies: 0, usedFairies: 0, heartPieces: 0, bottles: 0, rupees: 0,
        defeatedBosses: [], retryFromHome: false, deferred: false
      };
      unlockedItemNames.clear();
      completedMissionSteps.clear();
      completedOptionalSteps.clear();
      completedChapters.clear();
      completedStoryEvents.clear();
      activeSideQuestId="";
      activeSideQuestType="";
      sideQuestProgressById={};
      campaignStartDate=today;
      zeldaWalkingDates={};
      localStorage.setItem(zeldaAppliedKey("walkingDays"),"{}");
      localStorage.setItem("zeldaTravelerActiveSideQuestId","");
      localStorage.setItem("zeldaTravelerActiveSideQuestType","");
      localStorage.setItem("zeldaTravelerSideQuestProgress","{}");
      localStorage.setItem("zeldaTravelerCampaignStartDate",campaignStartDate);

      localStorage.setItem("zeldaTravelerBattleState", JSON.stringify(battleState));
      localStorage.setItem("zeldaTravelerStorySceneIndex", "0");
      localStorage.setItem("zeldaTravelerStorySceneSteps", "0");
      localStorage.setItem("zeldaTravelerUnlockedItems", "[]");
      localStorage.setItem("zeldaTravelerCompletedMissionSteps", "[]");
      localStorage.setItem("zeldaTravelerCompletedOptionalSteps", "[]");
      localStorage.setItem("zeldaTravelerCompletedChapters", "[]");
      localStorage.setItem("zeldaTravelerCompletedStoryEvents", "[]");

      // Keep Health Connect / Activity history intact and mark every already-synced
      // date as seen, so reset cannot replay old steps into the new game.
      zeldaAppliedByDate=Object.fromEntries(activityRows.map(row=>[String(row.activity_date),Math.max(0,Math.floor(Number(row.steps)||0))]));
      zeldaResetBaselineByDate={...zeldaResetBaselineByDate,[today]:latestZeldaTodaySteps};
      localStorage.setItem(zeldaAppliedKey("byDate"),JSON.stringify(zeldaAppliedByDate));
      localStorage.setItem(zeldaAppliedKey("resetBaselineByDate"),JSON.stringify(zeldaResetBaselineByDate));
      renderCampaignProgress(activityRows);

      renderQuest();
      renderInventory();
      renderMissions();
      renderStoryScene();
      renderBossPanel();
      // Move the viewport back to the beginning as well as resetting game state.
      window.scrollTo({ top: 0, behavior: "smooth" });

      const result = await window.zeldaActivityRequest("zeldaSaveGameState", {
        state: captureZeldaGameState(false),
        expectedVersion: zeldaCloudVersion
      }, token);
      zeldaCloudVersion = Number(result.version) || zeldaCloudVersion;
      status.dataset.error = "";
      status.textContent = "Η πρόοδος μηδενίστηκε και αποθηκεύτηκε στο cloud. Ο λογαριασμός και το ιστορικό βημάτων παραμένουν ανέπαφα.";
    } catch (error) {
      status.dataset.error = "1";
      status.textContent = "Δεν επιβεβαιώθηκε η αποθήκευση της επαναφοράς: " + (error.message || "Έλεγξε τη σύνδεσή σου και δοκίμασε ξανά.");
      if (error.status === 409) {
        try {
          const latest = await window.zeldaActivityRequest("zeldaGetGameState", {}, token);
          if (latest.state) {
            zeldaCloudVersion = Number(latest.version) || 0;
            writeZeldaGameState(latest.state);
            status.textContent = "Υπήρξε αλλαγή προόδου από άλλη συσκευή. Φορτώθηκε η νεότερη αποθήκευση· δοκίμασε ξανά την επαναφορά.";
          }
        } catch (_) {}
      }
    } finally {
      button.disabled = false;
      button.textContent = "Επαναφορά προόδου";
    }
  }

  function scheduleZeldaCloudSave() {
    if (applyingZeldaCloudState) return;
    if (!isZeldaLoggedIn()) { storeZeldaGuestProgress(); return; }
    if (zeldaCloudSaveTimer) clearTimeout(zeldaCloudSaveTimer);
    zeldaCloudSaveTimer = setTimeout(() => {
      zeldaCloudSaveTimer = null;
      saveZeldaCloudStateNow();
    }, 650);
  }
  function queueGameStateSave() { scheduleZeldaCloudSave(); }
  async function initializeZeldaCloudState() {
    const token = localStorage.getItem(ZELDA_PLAYER_TOKEN_KEY);
    if (!token || !isZeldaLoggedIn()) return;
    const remote = await window.zeldaActivityRequest("zeldaGetGameState", {}, token);
    if (remote.state) {
      zeldaCloudVersion = Number(remote.version) || 0;
      writeZeldaGameState(remote.state);
      const status = document.getElementById("zeldaAccountStatus");
      if (status) status.textContent = "Η πρόοδός σου φορτώθηκε από το cloud και είναι διαθέσιμη σε όλες τις συσκευές.";
    } else {
      let guest = null;
      try { guest = JSON.parse(localStorage.getItem(ZELDA_GUEST_STATE_KEY) || "null"); } catch (_) {}
      const initial = guest || captureZeldaGameState(false);
      zeldaCloudVersion = 0;
      writeZeldaGameState(initial);
      await saveZeldaCloudStateNow();
    }
  }
  async function syncZeldaCloudStateIfNewer() {
    const token = localStorage.getItem(ZELDA_PLAYER_TOKEN_KEY);
    if (!token || !isZeldaLoggedIn() || document.visibilityState !== "visible" ||
        zeldaCloudSaveBusy || zeldaCloudSaveTimer) return;
    try {
      const remote = await window.zeldaActivityRequest("zeldaGetGameState", {}, token);
      const version = Number(remote.version) || 0;
      if (remote.state && version > zeldaCloudVersion) {
        zeldaCloudVersion = version;
        writeZeldaGameState(remote.state);
        const status = document.getElementById("zeldaAccountStatus");
        if (status) status.textContent = "Η νεότερη πρόοδος από άλλη συσκευή συγχρονίστηκε.";
      }
    } catch (_) {}
  }
  function replayZeldaFirstChapter() {
    if (isZeldaLoggedIn()) return false;
    activeQuestIndex = 0;
    storySceneIndex = 0;
    storySceneSteps = 0;
    battleState = {hearts:3,fairies:0,usedFairies:0,heartPieces:0,bottles:0,rupees:0,defeatedBosses:[],retryFromHome:false,deferred:false};
    unlockedItemNames.clear();
    completedMissionSteps.clear();
    completedOptionalSteps.clear();
    completedChapters.clear();
    completedStoryEvents.clear();
    activeSideQuestId="";
    activeSideQuestType="";
    sideQuestProgressById={};
    campaignStartDate=zeldaLocalDate();
    zeldaWalkingDates={};
    localStorage.setItem(zeldaAppliedKey("walkingDays"),"{}");
    localStorage.setItem("zeldaTravelerActiveSideQuestId","");
    localStorage.setItem("zeldaTravelerActiveSideQuestType","");
    localStorage.setItem("zeldaTravelerSideQuestProgress","{}");
    localStorage.setItem("zeldaTravelerCampaignStartDate",campaignStartDate);
    localStorage.setItem("zeldaTravelerBattleState", JSON.stringify(battleState));
    localStorage.setItem("zeldaTravelerStorySceneIndex", "0");
    localStorage.setItem("zeldaTravelerStorySceneSteps", "0");
    localStorage.setItem("zeldaTravelerUnlockedItems", "[]");
    localStorage.setItem("zeldaTravelerCompletedMissionSteps", "[]");
    localStorage.setItem("zeldaTravelerCompletedOptionalSteps", "[]");
    localStorage.setItem("zeldaTravelerCompletedChapters", "[]");
    localStorage.setItem("zeldaTravelerCompletedStoryEvents", "[]");
    queueGameStateSave();
    renderQuest();renderInventory();renderMissions();renderStoryScene();renderBossPanel();
    return true;
  }
  function renderChapterAccessGate(scene){
    const gate=document.getElementById("chapterAccessGate");
    if(!gate)return;
    const chapter=Number(QUESTS[activeQuestIndex]?.chapter)||1;
    const scenes=STORY_SCENES.filter(item=>item.chapter===chapter);
    const isEnd=!!scene&&(!!scene.chapter_end||!!scene.final_scene||storySceneIndex>=scenes.length-1);
    const complete=completedChapters.has(chapter);
    const nextIndex=activeQuestIndex+1;
    const hasNext=nextIndex<QUESTS.length;
    const nextUnlocked=hasNext&&isZeldaChapterUnlocked(nextIndex);
    const showNext=isEnd&&complete&&hasNext&&nextUnlocked;
    const showFinalWait=isEnd&&complete&&chapter===12&&hasNext&&!nextUnlocked&&getCampaignDayNumber()<30;
    gate.hidden=!showNext&&!showFinalWait;
    if(gate.hidden)return;
    document.getElementById("chapterAccessTitle").textContent=showFinalWait?"Η ΠΥΛΗ ΤΟΥ GANON ΠΕΡΙΜΕΝΕΙ":"ΟΛΟΚΛΗΡΩΣΕΣ ΤΟ ΚΕΦΑΛΑΙΟ "+String(chapter).padStart(2,"0");
    document.getElementById("chapterAccessText").textContent=showFinalWait
      ?"Η τελική περιπέτεια θα ανοίξει όταν συμπληρωθούν 30 ενεργές ημέρες με τουλάχιστον 2.000 βήματα. Έχεις "+getCampaignDayNumber()+" / 30 ημέρες."
      :"Η αποστολή ολοκληρώθηκε. Μπορείς να συνεχίσεις στο επόμενο κεφάλαιο όποτε είσαι έτοιμος.";
    document.getElementById("chapterAccessGuestActions").hidden=true;
    document.getElementById("chapterAccessMemberActions").hidden=!showNext;
    if(showNext)document.getElementById("chapterGateContinueBtn").textContent="ΣΥΝΕΧΕΙΑ ΣΤΟ ΚΕΦΑΛΑΙΟ "+String(Number(QUESTS[nextIndex]?.chapter)||chapter+1).padStart(2,"0");
  }
  function openZeldaAccountSettings(mode) {
    const settingsButton = document.querySelector('.nav-btn[data-tab="settings"]');
    if (settingsButton) settingsButton.click();
    if (mode === "pin" || mode === "password") {
      document.getElementById("zeldaCredentialType").value = mode;
      updateZeldaCredentialField();
    }
    document.getElementById("zeldaPlayerName").focus();
    document.getElementById("zeldaAccountStatus").textContent = mode === "register"
      ? "Δημιούργησε δωρεάν λογαριασμό για να ξεκλειδώσεις τη συνέχεια."
      : mode === "login"
        ? "Συνδέσου στον λογαριασμό σου για να συνεχίσεις την πρόοδό σου."
        : "Σύνδεση και εγγραφή λογαριασμού Zelda.";
  }
  async function goToZeldaQuest(index) {
    if (index < 0 || index >= QUESTS.length) return false;
    if (!isZeldaChapterUnlocked(index)) {
      const status=document.getElementById("zeldaAccountStatus");
      const chapter=Number(QUESTS[index]?.chapter)||index+1;
      if(status) status.textContent=chapter>=13
        ? "Η τελική περιπέτεια ξεκλειδώνει μετά από 30 διαφορετικές ημέρες με τουλάχιστον 2.000 βήματα. Πρόοδος: "+getCampaignDayNumber()+"/30."
        : "Το επόμενο κεφάλαιο ξεκλειδώνει όταν ολοκληρωθεί η προηγούμενη αποστολή.";
      return false;
    }
    activeQuestIndex = index;
    currentAdventureLocation=getChapterTravelLocation(Number(QUESTS[index]?.chapter)||index+1,0);
    localStorage.setItem("zeldaTravelerCurrentLocation",currentAdventureLocation);
    storySceneIndex = 0;
    storySceneSteps = 0;
    localStorage.setItem("zeldaTravelerStorySceneIndex", "0");
    localStorage.setItem("zeldaTravelerStorySceneSteps", "0");
    renderQuest();
    renderStoryScene();
    renderBossPanel();
    queueGameStateSave();
    return true;
  }

  function renderQuest() {
    if (!QUESTS.length) return;
    if (activeQuestIndex > 0 && !isZeldaChapterUnlocked(activeQuestIndex)) activeQuestIndex = 0;
    const quest = QUESTS[activeQuestIndex];

    const bookScenes=STORY_SCENES.filter(scene=>scene.chapter===quest.chapter);
    const bookTitle=bookScenes[0]?.chapter_title||quest.banner;
    stepsDisplay.textContent = "—";
    goalDisplay.textContent = getZeldaDisplayName();
    stageDisplay.textContent = String(quest.chapter).padStart(2, "0");
    questBannerText.textContent = bookTitle;
    if(!bookScenes.length){
      storyLine1.textContent="Φόρτωση της ενότητας από το βιβλίο…";
      storyLine2.textContent="";
      storyLine2.hidden=true;
      document.getElementById("storyObjectivePanel").hidden=true;
    }

    // Keep Link visible at the starting point; the map adapter can move him when a new position is supplied.
    routeLine.setAttribute("points", "");

    document.getElementById("prevQuestBtn").disabled = activeQuestIndex === 0;
    document.getElementById("nextQuestBtn").disabled = !isZeldaChapterUnlocked(activeQuestIndex + 1);
    renderStoryScene();
    applyPendingZeldaActivitySteps();
  }

  document.getElementById("storyPrevBtn").addEventListener("click",()=>{
    if(storySceneIndex>0){storySceneIndex--;currentAdventureLocation=getChapterTravelLocation(Number(QUESTS[activeQuestIndex]?.chapter)||1,storySceneIndex);localStorage.setItem("zeldaTravelerCurrentLocation",currentAdventureLocation);localStorage.setItem("zeldaTravelerStorySceneIndex",String(storySceneIndex));queueGameStateSave();renderStoryScene();}
  });
  // The visible "Επόμενη" control must use the same progression gate as tapping the scene.
  // Never increment the scene index directly: advanceStoryScene validates required steps
  // (or a defeated boss) before revealing the next part of the story.
  document.getElementById("storyNextBtn").addEventListener("click",()=>{
    advanceStoryScene();
  });

  function getInventoryItemIcon(name){
    const value=String(name||"").toLowerCase();
    const svg=art=>'<svg viewBox="0 0 32 32" role="img" aria-hidden="true" shape-rendering="crispEdges">'+art+'</svg>';
    if(/mirror shield/.test(value))return svg('<path d="M16 2 28 8v9c0 7-5 11-12 14C9 28 4 24 4 17V8z" fill="#c6d6df" stroke="#75501e" stroke-width="2"/><path d="M16 5 25 10v7c0 5-4 9-9 12-5-3-9-7-9-12v-7z" fill="#edf5f5" stroke="#718b9b" stroke-width="1.5"/><path d="M16 7v17M8 16h16" stroke="#82a8bb" stroke-width="1.5"/><path d="m16 11 4 4-4 5-4-5z" fill="#c93639" stroke="#6b1c21" stroke-width="1.5"/><path d="m16 12 2 3-2 3-2-3z" fill="#ffdf91"/>');
    if(/shield/.test(value))return svg('<path d="M16 2 28 8v9c0 7-5 11-12 14C9 28 4 24 4 17V8z" fill="#3c7191" stroke="#573b1d" stroke-width="2"/><path d="M16 5 25 10v7c0 5-4 9-9 12-5-3-9-7-9-12v-7z" fill="#a9c5c6" stroke="#f0d18a" stroke-width="1.5"/><path d="M16 7v18M8 16h16" stroke="#426d79" stroke-width="2"/>');
    if(/sword|blade/.test(value))return svg('<path d="m17 2 5 5-10 15-5-5z" fill="#dce8e7" stroke="#5b6d70" stroke-width="1.5"/><path d="m7 16 9 9-3 3-9-9z" fill="#b88737" stroke="#563813" stroke-width="1.5"/><path d="m4 25 4-4 4 4-4 4z" fill="#6a4120" stroke="#39220e"/>');
    if(/bow|arrow/.test(value))return svg('<path d="M7 3c18 4 18 22 0 26" fill="none" stroke="#8c5425" stroke-width="3"/><path d="M7 3 25 16 7 29" fill="none" stroke="#e0c58a" stroke-width="1.5"/><path d="M7 16h21m-5-4 5 4-5 4" stroke="#6e4824" stroke-width="2" fill="none"/>');
    if(/hookshot/.test(value))return svg('<path d="M5 6h12v5H9v8h8v5H5z" fill="#9aaab0" stroke="#4d5960" stroke-width="2"/><path d="M17 8h6v4h-6m0 4h9v4h-9" fill="none" stroke="#c49a4e" stroke-width="2"/><path d="m23 13 5 3-5 3" fill="none" stroke="#6e4c22" stroke-width="2"/>');
    if(/boomerang/.test(value))return svg('<path d="M4 5c10-2 17 2 24 11-10-2-17 1-24 11 2-9 2-14 0-22z" fill="#e1c276" stroke="#74471e" stroke-width="2"/><path d="M8 9c6 0 10 2 14 6" fill="none" stroke="#fff0bd" stroke-width="2"/>');
    if(/bomb/.test(value))return svg('<circle cx="16" cy="18" r="10" fill="#303b43" stroke="#141b22" stroke-width="2"/><path d="M16 8V4h6" stroke="#9b6829" stroke-width="3" fill="none"/><path d="m22 3 2-2m1 5 4-1" stroke="#f3cb5f" stroke-width="2"/><circle cx="12" cy="14" r="2" fill="#87949b"/>');
    if(/bottle/.test(value))return svg('<path d="M12 3h8v5l3 4v15H9V12l3-4z" fill="#82c5c2" stroke="#41645d" stroke-width="2"/><path d="M11 17h10v8H11z" fill="#d7f0d4"/><path d="M13 3h6v4h-6z" fill="#c48b37" stroke="#62421d"/>');
    if(/boots|pegasus/.test(value))return svg('<path d="M10 3h9v13l7 5v6H5v-6l5-4z" fill="#76502e" stroke="#38220f" stroke-width="2"/><path d="M10 18h10l6 4v3H7v-4z" fill="#c99a4e"/><path d="M12 6h5v8h-5z" fill="#d9c18a"/>');
    if(/glove|mitt/.test(value))return svg('<path d="M8 28 5 16q0-3 3-3l2 5V6q0-3 3-3t3 3v9-11q0-3 3-3t3 3v12-7q0-3 3-3t3 3v13q0 6-7 6z" fill="#d9bd79" stroke="#76501f" stroke-width="2"/>');
    if(/flipper/.test(value))return svg('<path d="M8 4h10v10l8 7q4 5-2 7H8q-5-2-3-7l3-7z" fill="#68a8b8" stroke="#315b6c" stroke-width="2"/><path d="M9 8h7v8l-7 6z" fill="#c1e3df"/>');
    if(/book/.test(value))return svg('<path d="M4 6q7-3 12 2 5-5 12-2v20q-7-3-12 2-5-5-12-2z" fill="#9b4a32" stroke="#52251b" stroke-width="2"/><path d="M16 8v18" stroke="#e6c47b" stroke-width="2"/><path d="m16 11 3 3-3 3-3-3z" fill="#f3d16f"/>');
    if(/lantern|lamp/.test(value))return svg('<path d="M11 4h10v4l4 4v13H7V12l4-4z" fill="#a86e28" stroke="#5c3714" stroke-width="2"/><path d="M11 12h10v10H11z" fill="#ffe17b" stroke="#8c5a1b"/><path d="M16 1v3m-7 22h14" stroke="#67431d" stroke-width="2"/>');
    if(/flute/.test(value))return svg('<path d="M5 23 23 5l4 4L9 27z" fill="#d4b36c" stroke="#704a20" stroke-width="2"/><path d="m11 20 3 3m2-8 3 3m2-8 3 3" stroke="#775022" stroke-width="2"/>');
    if(/mushroom/.test(value))return svg('<path d="M5 15Q6 4 16 4t11 11z" fill="#c94b42" stroke="#753026" stroke-width="2"/><path d="M13 15h7v10q-3 4-7 0z" fill="#e6d3a2" stroke="#86683c" stroke-width="1.5"/><circle cx="11" cy="11" r="2" fill="#fff0c8"/><circle cx="21" cy="9" r="2" fill="#fff0c8"/>');
    if(/blue mail/.test(value))return svg('<path d="M11 4 16 7l5-3 7 7-5 5-2-3v15H11V13l-2 3-5-5z" fill="#347bb5" stroke="#173d6a" stroke-width="2"/><path d="M16 8v19" stroke="#bfe7f3" stroke-width="2"/>');
    if(/red mail/.test(value))return svg('<path d="M11 4 16 7l5-3 7 7-5 5-2-3v15H11V13l-2 3-5-5z" fill="#b94b3f" stroke="#6e2525" stroke-width="2"/><path d="M16 8v19" stroke="#f4c27a" stroke-width="2"/>');
    if(/magic mirror/.test(value))return svg('<circle cx="15" cy="14" r="10" fill="#8dc8d0" stroke="#5d4623" stroke-width="2"/><circle cx="15" cy="14" r="6" fill="#e2f5ef" stroke="#b18b48"/><path d="m22 22 7 7-3 2-7-7" fill="#a16b31" stroke="#573817" stroke-width="1.5"/>');
    if(/shovel/.test(value))return svg('<path d="m17 4 4 3-11 15-4-3z" fill="#9a672e" stroke="#563816" stroke-width="2"/><path d="m5 19 8 6-5 5-5-3z" fill="#a9b5b4" stroke="#586365" stroke-width="2"/>');
    if(/cape|mail|tunic|armor/.test(value))return svg('<path d="M11 4 16 7l5-3 7 7-5 5-2-3v15H11V13l-2 3-5-5z" fill="#477c4b" stroke="#284b2e" stroke-width="2"/><path d="M16 8v19" stroke="#e3c36f" stroke-width="2"/>');
    if(/medallion/.test(value))return svg('<circle cx="16" cy="16" r="12" fill="#d2a544" stroke="#68471b" stroke-width="2"/><path d="m16 6 3 8 7 2-7 3-3 7-3-7-7-3 7-2z" fill="#79a8a2" stroke="#36544c" stroke-width="1.5"/>');
    if(/hammer/.test(value))return svg('<path d="m7 9 7-6 10 10-6 6z" fill="#aab8b8" stroke="#4d5b5c" stroke-width="2"/><path d="m16 16-9 13-4-3 9-13z" fill="#9a672b" stroke="#573916" stroke-width="2"/>');
    if(/rod|cane|magic powder/.test(value))return svg('<path d="m10 28 11-22 4 2-11 22z" fill="#8b55a5" stroke="#47265f" stroke-width="2"/><path d="m18 7 3-5 5 1 1 5-5 3z" fill="#f1d36d" stroke="#78501e" stroke-width="1.5"/>');
    if(/key/.test(value))return svg('<circle cx="11" cy="11" r="6" fill="none" stroke="#b48a3d" stroke-width="4"/><path d="M15 15 28 28m-5-5 3-3m-7 1 3-3" stroke="#9c702e" stroke-width="4" fill="none"/>');
    if(/map/.test(value))return svg('<path d="m3 7 8-3 10 3 8-3v21l-8 3-10-3-8 3z" fill="#e5d19b" stroke="#72501f" stroke-width="2"/><path d="M11 4v21m10-18v21" stroke="#9b7840" stroke-width="1.5"/><path d="m14 18 3-6 3 6-3 3z" fill="#b34336"/>');
    if(/crystal|pendant/.test(value))return svg('<path d="m16 2 11 9-11 19L5 11z" fill="#69c7d0" stroke="#315e72" stroke-width="2"/><path d="m16 2 1 23 10-14M5 11l12 14" stroke="#d7f5e9" stroke-width="1.5" fill="none"/>');
    if(/heart/.test(value))return svg('<path d="M16 28 4 16C-1 7 9 2 16 10 23 2 33 7 28 16z" fill="#d64c4c" stroke="#7d2428" stroke-width="2"/><path d="M8 11q2-4 5-1" stroke="#ffd1c2" stroke-width="2" fill="none"/>');
    if(/net/.test(value))return svg('<path d="M7 4h18v13H7z" fill="none" stroke="#815c2d" stroke-width="2"/><path d="M7 4 25 17M25 4 7 17M16 17v11" stroke="#b28b4d" stroke-width="1.5"/>');
    if(/rupee/.test(value))return svg('<path d="m16 2 11 14-11 14L5 16z" fill="#4abf86" stroke="#24634d" stroke-width="2"/><path d="m16 5 7 11-7 11-7-11z" fill="#9ce6b8"/>');
    if(/fairy/.test(value))return svg('<path d="M15 15Q2 1 3 14q4 6 12 3m2-2Q30 1 29 14q-4 6-12 3m-1 0q-8 13 0 13 8 0 1-13" fill="#a6e5f1" stroke="#4d9cb2" stroke-width="1.5"/><circle cx="16" cy="15" r="4" fill="#fff2a1"/>');
    if(/triforce/.test(value))return svg('<path d="m16 3 7 12H9zM8 17l-6 11h13zM24 17l-7 11h13z" fill="#efc54d" stroke="#795019" stroke-width="1.5"/>');
    return svg('<path d="m16 2 4 9 10 5-10 5-4 9-4-9-10-5 10-5z" fill="#e7c56e" stroke="#795019" stroke-width="2"/>');
  }
  const inventoryArtSlots=[
    ["Bow",7,16,10,15],["Boomerang",17,16,10,15],["Hookshot",27,16,10,15],["Bombs",37,16,10,15],["Mushroom",47,16,10,15],["Bottle",57,16,10,15],
    ["Fire Rod",7,34,10,15],["Ice Rod",17,34,10,15],["Bombos Medallion",27,34,10,15],["Ether Medallion",37,34,10,15],["Quake Medallion",47,34,10,15],
    ["Lantern",7,52,10,15],["Book of Mudora",17,52,10,15],["Shovel",27,52,10,15],["Bug-Catching Net",37,52,10,15],["Magic Powder",47,52,10,15],
    ["Pegasus Boots",14,70,12,16],["Magic Hammer",27,70,12,16],["Flute",39,70,12,16],["Magic Cape",51,70,12,16],
    ["Pendant of Courage",74,17,9,16],["Pendant of Power",84,17,9,16],["Pendant of Wisdom",94,17,9,16],
    ["Crystal 1",73,38,5,12],["Crystal 2",80,38,5,12],["Crystal 3",87,38,5,12],["Crystal 4",94,38,5,12],
    ["Crystal 5",76,44,5,12],["Crystal 6",84,44,5,12],["Crystal 7",92,44,5,12],
    ["Master Sword",73,70,10,17],["Fighter's Shield",83,70,10,17],["Blue Mail",93,70,10,17],
    ["Silver Arrows",73,88,10,17],["Mirror Shield",83,88,10,17],["Red Mail",93,88,10,17]
  ];
  function renderInventoryArtLights(){
    const layer=document.getElementById("inventoryArtLights");
    if(!layer)return;
    layer.innerHTML=inventoryArtSlots.map(([item,x,y,w,h])=>{
      const unlocked=hasUnlockedItem(item);
      const rightSide=x>=70;
      const visible=unlocked||rightSide;
      const icon=visible?getInventoryItemIcon(item):"";
      return (unlocked?'<span class="inventory-art-light lit" style="left:'+x+'%;top:'+y+'%;width:'+w+'%;height:'+h+'%"></span>':'')+
        (visible?'<span class="inventory-art-item '+(unlocked?'revealed':'veiled')+'" style="left:'+x+'%;top:'+y+'%;width:'+w+'%;height:'+h+'%" title="'+escapeHtml(item)+(unlocked?' · αποκτήθηκε':' · κλειδωμένο')+'">'+icon+'</span>':'');
    }).join("");
  }
  function renderInventory(){
    if(!QUESTS.length)return;
    const battleItems=(BATTLE_DATA.bosses||[]).flatMap(boss=>boss.helpful_items||[]);
    const catalog=Array.isArray(QUEST_DATA.inventory_catalog)?QUEST_DATA.inventory_catalog:[];
    const questItems=QUESTS.flatMap(quest=>quest.major_items||[]);
    const itemLabels=new Map([...catalog.map(item=>[item.id,item.name]),...questItems.map(item=>[item,item]),...battleItems.filter(item=>!bossItemAliases[item.id]).map(item=>[item.id,item.name])]);
    const allItems=[...new Set([...catalog.map(item=>item.id),...questItems,...battleItems.filter(item=>!bossItemAliases[item.id]).map(item=>item.id)])];
    unlockedItemsStrip.innerHTML='<div class="inventory-item-grid">'+allItems.map(item=>{
      const unlocked=hasUnlockedItem(item),label=itemLabels.get(item)||item;
      return '<button type="button" class="inventory-item-card '+(unlocked?'unlocked':'locked')+'" data-item-id="'+escapeHtml(item)+'" aria-label="Πληροφορίες: '+escapeHtml(label)+(unlocked?' · αποκτήθηκε':' · κλειδωμένο')+'"><span class="inventory-item-art" aria-hidden="true">'+getInventoryItemIcon(label)+'</span><span class="inventory-item-name">'+escapeHtml(label)+'</span><span class="inventory-item-state">'+(unlocked?'ΑΠΟΚΤΗΘΗΚΕ':'ΚΛΕΙΔΩΜΕΝΟ')+'</span></button>';
    }).join("")+'</div>';
    if(battleState.fairies>0)unlockedItemsStrip.innerHTML+='<span class="item-pill unlocked">🧚 Fairy × '+battleState.fairies+'</span>';
    if(battleState.bottles>0)unlockedItemsStrip.innerHTML+='<span class="item-pill unlocked">🧴 Bottle × '+battleState.bottles+'</span>';
    if(battleState.rupees>0)unlockedItemsStrip.innerHTML+='<span class="item-pill unlocked">🪙 Rupees × '+battleState.rupees+'</span>';
    if(inventoryArt)inventoryArt.classList.toggle("has-unlocks",unlockedItemNames.size>0||battleState.fairies>0||battleState.bottles>0||battleState.rupees>0);
    renderInventoryArtLights();
  }
  const bossItemAliases = {
    bow:"Bow", magic_hammer:"Magic Hammer", hookshot:"Hookshot",
    fire_rod:"Fire Rod", ice_rod:"Ice Rod"
  };
  function hasUnlockedItem(itemId) {
    const reverse=Object.entries(bossItemAliases).find(([,canonical])=>canonical===itemId)?.[0];
    return unlockedItemNames.has(itemId) ||
      (!!bossItemAliases[itemId] && unlockedItemNames.has(bossItemAliases[itemId])) ||
      (!!reverse && unlockedItemNames.has(reverse));
  }
  function sideQuestProgressKey(type,id) { return String(type)+":"+String(id); }
  function findSideQuest(type,id) {
    if(type==="event") return {id,title:"Επιβεβαίωση γεγονότος",step_target:CAMPAIGN_BASE_STAGE_STEPS};
    if(type==="mission") {
      for(const quest of QUESTS) {
        const item=(quest.missions||[]).find(step=>step.id===id && step.kind==="optional");
        if(item) return item;
      }
    }
    if(type==="checklist") {
      return (QUEST_DATA.optional_checklist||[]).flatMap(group=>group.items||[]).find(item=>item.id===id)||null;
    }
    return null;
  }
  function getSideQuestTarget(item) {
    if(Array.isArray(item?.step_stages)&&item.step_stages.length) return item.step_stages.reduce((sum,stage)=>sum+scaleAdaptiveStepTarget(stage.target),0);
    return Math.max(1,scaleAdaptiveStepTarget(item?.step_target||CAMPAIGN_BASE_STAGE_STEPS));
  }
  function sideQuestRequirementsMet(item) {
    const missing=(item?.requires_items||[]).some(req=>!hasUnlockedItem(req));
    const any=item?.requires_any_items||[];
    const missingAny=any.length&&!any.some(req=>hasUnlockedItem(req));
    return !missing&&!missingAny&&(!item?.requires_event||hasZeldaStoryEvent(item.requires_event));
  }
  function renderSideQuestAction(type,item,checked,disabled=false) {
    const id=String(item.id),key=sideQuestProgressKey(type,id);
    const target=getSideQuestTarget(item);
    const progress=Math.min(target,Math.max(0,Number(sideQuestProgressById[key])||0));
    const active=activeSideQuestId===id&&activeSideQuestType===type;
    const plan=getSideQuestTravelPlan(item);
    const travel=sideQuestTravelProgressById[key]||{from:plan.from,to:plan.to,required:plan.required,progress:0};
    const travelRequired=Number(travel.required??plan.required??0);
    const travelRemaining=Math.max(0,travelRequired-Number(travel.progress||0));
    const requirementsMet=sideQuestRequirementsMet(item);
    if(checked)return '<span class="side-quest-state">✓ ΟΛΟΚΛΗΡΩΘΗΚΕ</span>';
    if(active&&progress>=target&&travelRemaining===0)return '<button type="button" class="side-quest-action complete" data-sidequest-complete="1">ΟΛΟΚΛΗΡΩΣΕ ΤΗΝ ΑΠΟΣΤΟΛΗ · '+progress.toLocaleString("el-GR")+' / '+target.toLocaleString("el-GR")+'</button>';
    let label;
    if(active&&travelRemaining>0)label='ΜΕΤΑΒΑΣΗ · '+(Number(travel.progress)||0).toLocaleString("el-GR")+' / '+travelRequired.toLocaleString("el-GR")+' ΒΗΜΑΤΑ · 1 ΗΜΕΡΑ';
    else if(active)label='ΕΝΕΡΓΗ ΑΠΟΣΤΟΛΗ · '+progress.toLocaleString("el-GR")+' / '+target.toLocaleString("el-GR")+' ΒΗΜΑΤΑ';
    else label=plan.required?'ΕΝΑΡΞΗ · +1 ΗΜΕΡΑ ΜΕΤΑΚΙΝΗΣΗΣ':'ΕΝΑΡΞΗ ΑΠΟΣΤΟΛΗΣ';
    return '<button type="button" class="side-quest-action" data-sidequest-start="'+type+'" data-sidequest-id="'+escapeHtml(id)+'" '+((disabled||!requirementsMet)?'disabled':'')+'>'+label+'</button>';
  }
  function startSideQuest(type,id) {
    const item=findSideQuest(type,id);
    if(!item||!["mission","checklist","event"].includes(type))return false;
    if(type==="mission"&&completedMissionSteps.has(id))return false;
    if(type==="checklist"&&completedOptionalSteps.has(id))return false;
    if(type==="event"&&completedStoryEvents.has(id))return false;
    if(type!=="event"&&!sideQuestRequirementsMet(item))return false;
    const key=sideQuestProgressKey(type,id),plan=getSideQuestTravelPlan(item);
    const existing=sideQuestTravelProgressById[key];
    sideQuestTravelProgressById[key]=existing&&existing.from===plan.from&&existing.to===plan.to?existing:{from:plan.from,to:plan.to,required:plan.required,progress:0};
    activeSideQuestId=String(id);activeSideQuestType=type;
    localStorage.setItem("zeldaTravelerActiveSideQuestId",activeSideQuestId);
    localStorage.setItem("zeldaTravelerActiveSideQuestType",activeSideQuestType);
    localStorage.setItem("zeldaTravelerSideQuestTravelProgress",JSON.stringify(sideQuestTravelProgressById));
    queueGameStateSave();renderMissions();applyPendingZeldaActivitySteps();return true;
  }
  function grantZeldaRewards(rewards) {
    for(const raw of (Array.isArray(rewards)?rewards:[rewards])) {
      const reward=String(raw||"").trim();
      if(!reward) continue;
      const lower=reward.toLocaleLowerCase("en");
      if(lower.includes("piece of heart")) {
        battleState.heartPieces=Math.max(0,Number(battleState.heartPieces)||0)+1;
        if(battleState.heartPieces>=4) {
          battleState.heartPieces-=4;
          battleState.hearts=Math.min(20,(Number(battleState.hearts)||3)+1);
        }
      }
      if(lower.includes("heart container")) battleState.hearts=Math.min(20,(Number(battleState.hearts)||3)+1);
      if(lower.includes("bottle")) battleState.bottles=Math.min(4,(Number(battleState.bottles)||0)+1);
      if(lower==="fairy"||lower==="fairy bottle") battleState.fairies=Math.min(4,(Number(battleState.fairies)||0)+1);
      const rupeeMatch=/rupees?\s*(\d+)/i.exec(reward);
      if(rupeeMatch) battleState.rupees=Math.max(0,(Number(battleState.rupees)||0)+Number(rupeeMatch[1]||0));
      const catalog=(QUEST_DATA.inventory_catalog||[]);
      const found=catalog.find(item=>String(item.name||"").toLocaleLowerCase("en")===lower || String(item.id||"").toLocaleLowerCase("en")===lower);
      if(found) unlockedItemNames.add(found.id);
      if(QUESTS.some(quest=>(quest.major_items||[]).some(item=>String(item).toLocaleLowerCase("en")===lower))) unlockedItemNames.add(reward);
      if(lower.includes("big key")) unlockedItemNames.add(reward);
      if(lower==="silver arrows") unlockedItemNames.add("silver_arrows");
      if(["master sword","tempered sword","golden sword"].includes(lower)) unlockedItemNames.add("sword_upgrade");
    }
    localStorage.setItem("zeldaTravelerUnlockedItems",JSON.stringify([...unlockedItemNames]));
    battleState.hearts=Math.max(1,Math.min(20,Number(battleState.hearts)||3));
    battleState.heartPieces=Math.max(0,Math.min(3,Number(battleState.heartPieces)||0));
    battleState.bottles=Math.max(0,Math.min(4,Number(battleState.bottles)||0));
    battleState.rupees=Math.max(0,Number(battleState.rupees)||0);
    localStorage.setItem("zeldaTravelerBattleState",JSON.stringify(battleState));
    queueGameStateSave();
  }
  function awardMissionRewards(scene) {
    const quest=QUESTS[activeQuestIndex];
    const mission=(quest?.missions||[]).find(step=>step.id===scene.id)||scene;
    if(!mission) return;
    grantZeldaRewards(mission.rewards||scene.rewards||[]);
    if((scene.step_stages||[]).some(stage=>String(stage.title||"").toLowerCase().includes("big key"))) grantZeldaRewards(["Big Key"]);
    (mission.event_ids||mission.events||scene.event_ids||[]).forEach(id=>completedStoryEvents.add(id));
    const chapter=Number(QUESTS[activeQuestIndex]?.chapter)||0;
    const guaranteedHeartContainer={2:"heart_container_boss_1",3:"heart_container_boss_2",4:"heart_container_boss_3"}[chapter];
    if(guaranteedHeartContainer&&(mission.rewards||[]).some(reward=>String(reward).toLowerCase().includes("heart container"))) {
      completedOptionalSteps.add(guaranteedHeartContainer);
      localStorage.setItem("zeldaTravelerCompletedOptionalSteps",JSON.stringify([...completedOptionalSteps]));
    }
    localStorage.setItem("zeldaTravelerCompletedStoryEvents",JSON.stringify([...completedStoryEvents]));
    queueGameStateSave();
  }
  function completeActiveSideQuest() {
    if(!activeSideQuestId||!activeSideQuestType) return false;
    const type=activeSideQuestType,id=activeSideQuestId;
    const item=findSideQuest(type,id);
    if(!item) return false;
    const key=sideQuestProgressKey(type,id);
    if((Number(sideQuestProgressById[key])||0)<getSideQuestTarget(item)) return false;
    const travelState=sideQuestTravelProgressById[key];
    if(travelState&&Number(travelState.progress||0)<Number(travelState.required||0))return false;
    if(type==="mission") {
      completedMissionSteps.add(id);
      grantZeldaRewards(item.rewards||[]);
      (item.event_ids||item.events||[]).forEach(eventId=>completedStoryEvents.add(eventId));
      localStorage.setItem("zeldaTravelerCompletedMissionSteps",JSON.stringify([...completedMissionSteps]));
    } else if(type==="checklist") {
      completedOptionalSteps.add(id);
      if(item.reward) grantZeldaRewards([item.reward]);
      if(item.completes_event) completedStoryEvents.add(item.completes_event);
      localStorage.setItem("zeldaTravelerCompletedOptionalSteps",JSON.stringify([...completedOptionalSteps]));
    } else if(type==="event") {
      completedStoryEvents.add(id);
    }
    localStorage.setItem("zeldaTravelerCompletedStoryEvents",JSON.stringify([...completedStoryEvents]));
    const completedLocation=normalizeTravelLocation(item.location||"");
    if(completedLocation){currentAdventureLocation=completedLocation;localStorage.setItem("zeldaTravelerCurrentLocation",currentAdventureLocation);}
    activeSideQuestId="";
    activeSideQuestType="";
    localStorage.setItem("zeldaTravelerActiveSideQuestId","");
    localStorage.setItem("zeldaTravelerActiveSideQuestType","");
    queueGameStateSave();
    renderInventory();
    renderMissions();
    renderBossPanel();
    applyPendingZeldaActivitySteps();
    return true;
  }
  function renderMissions() {
    if(!QUESTS.length||!STORY_SCENES.length)return;
    const renderChoiceButtons=scene=>{
      if(!Array.isArray(scene.choices)||!scene.choices.length)return "";
      return '<div class="mission-choice-list"><span>ΕΠΙΛΟΓΕΣ ΤΟΥ ΒΙΒΛΙΟΥ</span>'+scene.choices.map(choice=>'<p class="mission-choice-text">◇ '+escapeHtml(choice.text)+'</p>').join("")+'</div>';
    };
    mainMissionList.innerHTML=QUESTS.map((quest,index)=>{
      const bookScenes=STORY_SCENES.filter(scene=>scene.chapter===quest.chapter);
      const bookTitle=bookScenes[0]?.chapter_title||quest.banner;
      const chapterUnlocked=isZeldaChapterUnlocked(index),completed=completedChapters.has(Number(quest.chapter));
      const activeChapterScenes=STORY_SCENES.filter(scene=>scene.chapter===Number(QUESTS[activeQuestIndex]?.chapter));
      const activeScene=activeChapterScenes[storySceneIndex];
      const sections=chapterUnlocked?bookScenes.map((scene,sectionIndex)=>{
        const done=completedMissionSteps.has(scene.id);
        const isCurrent=index===activeQuestIndex&&activeScene?.id===scene.id;
        const sectionUnlocked=done||isCurrent;
        if(!sectionUnlocked){
          return '<div class="mission-section is-locked" aria-disabled="true"><div class="mission-section-locked"><span>🔒</span><strong>ΕΝΟΤΗΤΑ '+String(sectionIndex+1).padStart(2,"0")+' · ΚΛΕΙΔΩΜΕΝΗ</strong><small>Ολοκλήρωσε την προηγούμενη αποστολή για να αποκαλυφθεί.</small></div></div>';
        }
        const reward=(scene.rewards||[]).length?'<div class="mission-step-reward">ΑΝΤΑΜΟΙΒΗ: '+scene.rewards.map(escapeHtml).join(" · ")+'</div>':"";
        const heading=String(scene.title||"").replace(/^\s*βήματα?\s*[:·—-]?\s*/i,"").replace(/\s*[·—-]?\s*\d[\d.,]*\s*βήματα?\s*$/i,"").trim();
        return '<details class="mission-section'+(done?' is-complete':' is-current')+'">'+
          '<summary><span class="mission-section-heading">'+escapeHtml(scene.section_label||("Ενότητα "+(sectionIndex+1)))+(heading?' · '+escapeHtml(heading):'')+'</span><span class="mission-section-status">'+(done?'✓':isCurrent?'●':'')+'</span></summary>'+
          '<div class="mission-section-content"><p class="mission-section-story">'+escapeHtml(scene.story||"")+'</p>'+
          renderChoiceButtons(scene)+reward+
          '<span class="mission-section-foot">'+(done?'ΟΛΟΚΛΗΡΩΘΗΚΕ':'ΤΡΕΧΟΥΣΑ ΑΠΟΣΤΟΛΗ')+'</span></div></details>';
      }).join(""):'<div class="mission-section-locked chapter-locked"><span>🔒</span><strong>ΤΟ ΚΕΦΑΛΑΙΟ ΔΕΝ ΕΧΕΙ ΞΕΚΛΕΙΔΩΘΕΙ</strong><small>Ολοκλήρωσε το προηγούμενο κεφάλαιο για να συνεχίσεις.</small></div>';
      const mainDone=bookScenes.filter(scene=>completedMissionSteps.has(scene.id)).length;
      return '<details class="mission-chapter'+(chapterUnlocked?' is-unlocked':' is-locked')+'"'+(index===activeQuestIndex?' open':'')+'>'+
        '<summary><span>'+(chapterUnlocked?escapeHtml(bookTitle):'🔒 ΚΕΦΑΛΑΙΟ '+String(quest.chapter).padStart(2,"0")+' · ΚΛΕΙΔΩΜΕΝΟ')+'</span><small>'+(completed?'ΟΛΟΚΛΗΡΩΘΗΚΕ':chapterUnlocked?'ΞΕΚΛΕΙΔΩΜΕΝΟ':'ΚΛΕΙΔΩΜΕΝΟ')+' · '+mainDone+'/'+bookScenes.length+'</small></summary>'+
        '<div class="mission-chapter-body"><div class="mission-section-list">'+sections+'</div></div></details>';
    }).join("");
    const optionalMissionGroups=QUESTS.map(quest=>{
      const items=(quest.missions||[]).filter(item=>item.kind==="optional");
      if(!items.length)return "";
      return '<details class="sidequest-group"><summary><span>ΚΕΦΑΛΑΙΟ '+String(quest.chapter).padStart(2,"0")+' · ΠΡΟΑΙΡΕΤΙΚΕΣ ΑΠΟΣΤΟΛΕΣ</span><small>'+items.filter(item=>completedMissionSteps.has(item.id)).length+'/'+items.length+'</small></summary>'+
        items.map(item=>{
          const done=completedMissionSteps.has(item.id),plan=getSideQuestTravelPlan(item);
          return '<article class="sidequest-card"><div class="sidequest-card-head"><strong>'+escapeHtml(item.title)+'</strong><span>'+escapeHtml(item.location||"")+'</span></div>'+
            '<p>'+escapeHtml(item.story||"")+'</p><details class="sidequest-route"><summary>Δες οδηγίες αποστολής</summary><p>'+escapeHtml(item.route||item.completion||"")+'</p></details>'+
            renderSideQuestAction("mission",item,done,false)+
            (plan.required?'<small class="sidequest-travel-note">Απαιτείται μία ημέρα μετακίνησης από '+escapeHtml(plan.from)+' προς '+escapeHtml(plan.to)+'.</small>':"")+
            ((item.rewards||[]).length?'<small class="sidequest-reward">ΑΝΤΑΜΟΙΒΗ: '+item.rewards.map(escapeHtml).join(" · ")+'</small>':"")+'</article>';
        }).join("")+'</details>';
    }).join("");
    const checklistGroups=(QUEST_DATA.optional_checklist||[]).map(group=>{
      const items=group.items||[],done=items.filter(item=>completedOptionalSteps.has(item.id)).length;
      return '<details class="sidequest-group"><summary><span>'+escapeHtml(group.name||group.id)+'</span><small>'+done+'/'+items.length+'</small></summary>'+
        items.map(item=>{
          const complete=completedOptionalSteps.has(item.id),plan=getSideQuestTravelPlan(item);
          return '<article class="sidequest-card"><div class="sidequest-card-head"><strong>'+escapeHtml(item.name||item.title||item.id)+'</strong><span>'+escapeHtml(item.location||"")+'</span></div>'+
            '<p>'+escapeHtml(item.details||item.objective||"")+'</p>'+
            (item.requires_items?.length?'<small class="sidequest-requirements">ΑΠΑΙΤΟΥΝΤΑΙ: '+item.requires_items.map(escapeHtml).join(" · ")+'</small>':"")+
            renderSideQuestAction("checklist",item,complete,!sideQuestRequirementsMet(item))+
            (plan.required?'<small class="sidequest-travel-note">Απαιτείται μία ημέρα μετακίνησης από '+escapeHtml(plan.from)+' προς '+escapeHtml(plan.to)+'.</small>':"")+
            (item.reward?'<small class="sidequest-reward">ΑΝΤΑΜΟΙΒΗ: '+escapeHtml(item.reward)+'</small>':"")+'</article>';
        }).join("")+'</details>';
    }).join("");
    sideMissionList.innerHTML='<div class="sidequest-current-location">ΤΡΕΧΟΥΣΑ ΠΕΡΙΟΧΗ LINK · '+escapeHtml(getCurrentAdventureLocation()||"Άγνωστη περιοχή")+'</div>'+(optionalMissionGroups+checklistGroups||'<p class="sidequest-empty">Δεν υπάρχουν διαθέσιμες προαιρετικές αποστολές.</p>');
  }
  function handleSideQuestActionClick(event) {
    const complete=event.target.closest("[data-sidequest-complete]");
    if(complete){event.preventDefault();completeActiveSideQuest();return;}
    const start=event.target.closest("[data-sidequest-start]");
    if(!start)return;
    event.preventDefault();
    startSideQuest(start.dataset.sidequestStart,start.dataset.sidequestId);
  }
  mainMissionList.addEventListener("click",handleSideQuestActionClick);
  sideMissionList.addEventListener("click",handleSideQuestActionClick);
  

  function unlockItem(itemName) {
    const knownItems = new Set([...QUESTS.flatMap(q => q.major_items || []), ...(BATTLE_DATA.bosses || []).flatMap(boss => (boss.helpful_items || []).map(item => item.id))]);
    if (!knownItems.has(itemName)) return false;
    unlockedItemNames.add(itemName);
    localStorage.setItem("zeldaTravelerUnlockedItems", JSON.stringify([...unlockedItemNames]));queueGameStateSave();
    renderInventory();
    return true;
  }

  // Game/progress integration contract: call this only after the actual game confirms an item pickup.
  window.ZeldaTraveler = window.ZeldaTraveler || {};
  window.ZeldaTraveler.unlockItem = unlockItem;
  window.addEventListener("zelda:item-unlocked", event => {
    if (event.detail && typeof event.detail.name === "string") unlockItem(event.detail.name);
  });

  // Coordinates are normalized percentages from the verified world-map coordinate dataset.
  window.ZeldaTraveler.setMapPosition = function(x, y, label) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 100 || y < 0 || y > 100) return false;
    linkMarker.style.left = x + "%";
    linkMarker.style.top = y + "%";
    linkMarker.hidden = false;
    mapPositionStatus.textContent = "ΘΕΣΗ LINK: " + (label || "ΤΕΛΕΥΤΑΙΑ ΕΠΙΒΕΒΑΙΩΜΕΝΗ ΘΕΣΗ");
    mapPositionStatus.classList.add("visible");
    return true;
  };

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }

  document.getElementById("prevQuestBtn").addEventListener("click", () => {
    if (activeQuestIndex > 0) goToZeldaQuest(activeQuestIndex - 1);
  });

  document.getElementById("nextQuestBtn").addEventListener("click", () => {
    if (isZeldaChapterUnlocked(activeQuestIndex + 1)) goToZeldaQuest(activeQuestIndex + 1);
  });

  const initialMapTab = document.getElementById("tab-map");
  if (initialMapTab) { initialMapTab.classList.remove("active"); initialMapTab.style.setProperty("display", "none", "important"); initialMapTab.setAttribute("aria-hidden", "true"); }

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b === btn));
      // All destinations, including the map, are ordinary tabs inside the same content panel.
      document.querySelectorAll(".tab-view").forEach((view) => {
        const isSelected = view.id === "tab-" + target;
        view.classList.toggle("active", isSelected);
        if (view.id === "tab-map") {
          // Force a real display state as well as the active class, preventing stale CSS/cache state.
          view.style.setProperty("display", isSelected ? "flex" : "none", "important");
          view.setAttribute("aria-hidden", isSelected ? "false" : "true");
        }
      });
      const selected=document.getElementById("tab-" + target);
      if(selected){
        const menuPanel=document.querySelector(".app-shell > main.parchment-panel");
        if(menuPanel){
          const top=menuPanel.getBoundingClientRect().top+window.scrollY-10;
          window.scrollTo({top:Math.max(0,top),behavior:"smooth"});
        }
      }
    });
  });

  async function loadQuestIndex() {
    try {
      const response = await fetch(QUEST_INDEX_URL, { cache: "no-cache" });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const data = await response.json();
      if (!Array.isArray(data.main_quests) || data.main_quests.length !== 13) {
        throw new Error("Το quest index δεν περιέχει τα αναμενόμενα 13 κεφάλαια.");
      }
      QUEST_DATA = data;
      QUESTS = data.main_quests;
      renderQuest();
      renderInventory();
      renderMissions();
      renderStoryScene();
      renderBossPanel();
    } catch (error) {
      questBannerText.textContent = "ΑΔΥΝΑΤΗ Η ΦΟΡΤΩΣΗ ΤΩΝ QUESTS";
      storyLine1.textContent = "Δεν ήταν δυνατή η ανάγνωση του data/quest_index_v2.json.";
      storyLine2.textContent = "Έλεγξε ότι το αρχείο έχει ανέβει στο ίδιο GitHub Pages branch.";
      missionTitle.textContent = "Σφάλμα φόρτωσης:";
      missionDesc.textContent = error.message;
      console.error(error);
    }
  }

  function initializeWelcomeMessage(){
    const overlay=document.getElementById("welcomeOverlay");
    const dontShowAgain=document.getElementById("welcomeDontShowAgain");
    if(isZeldaLoggedIn()||localStorage.getItem("zeldaTravelerWelcomeDismissed")){
      overlay.hidden=true;
      return;
    }
    overlay.hidden=false;
    // Checking the option saves the preference and closes the reminder immediately.
    dontShowAgain.addEventListener("change",()=>{
      if(dontShowAgain.checked){
        localStorage.setItem("zeldaTravelerWelcomeDismissed","1");
        overlay.hidden=true;
      }
    });
    // Clicking outside the card closes it for this visit only.
    overlay.addEventListener("click",event=>{
      if(event.target===overlay)overlay.hidden=true;
    });
    document.addEventListener("keydown",event=>{
      if(event.key==="Escape"&&!overlay.hidden)overlay.hidden=true;
    });
  }
  Promise.all([loadQuestIndex(),loadBattleAndScenes()]).then(async()=>{
    await initializeZeldaPlayer();
    await initializeZeldaActivity();
    initializeWelcomeMessage();
    window.setInterval(syncZeldaCloudStateIfNewer,30*1000);
  });
  document.addEventListener("visibilitychange",()=>{
    if(document.visibilityState==="visible"){syncZeldaActivitySteps();syncZeldaCloudStateIfNewer();}
  });
