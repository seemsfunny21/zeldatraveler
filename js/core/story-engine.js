  // Safely emphasize canonical character, place and artifact names in Chronicle prose.
  // Escape narrative text before adding the controlled highlight spans.
  function renderStoryEmphasis(value){
    const escaped=String(value||"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
    const names=[
      "Book of Mudora","Cane of Somaria","Cane of Byrna","Pegasus Boots","Master Sword","Golden Sword","Silver Arrows","Magic Mirror","Moon Pearl","Fire Rod","Ice Rod","Hookshot","Quake Medallion","Ether Medallion","Bombos Medallion",
      "Hyrule Castle","Ganon's Tower","Pyramid of Power","Palace of Darkness","Ice Palace","Misery Mire","Turtle Rock","Skull Woods","Eastern Palace","Desert Palace","Dark World","Light World","Lost Woods","Death Mountain","Lake Hylia","Kakariko Village","Zora's Domain",
      "Triforce","Agahnim","Ganon","Zelda","Link","Hyrule",
      "Βιβλίο του Μούντορα","Μαγικό Καθρέφτη","Μαγικός Καθρέφτης","Ασημένια Βέλη","Χρυσό Σπαθί","Πύρινη Ράβδος","Παγωμένη Ράβδος","Μαγικό Σφυρί","Γάντζος","Μαργαριτάρι του Φεγγαριού","Μενταγιόν Bombos","Μενταγιόν Ether","Μενταγιόν Quake","Τρίαινα της Δύναμης","Πύργος του Γκάνον","Παλάτι του Πάγου","Βάλτος της Δυστυχίας","Βράχος της Χελώνας","Δάσος των Κρανίων","Παλάτι του Σκότους","Κάστρο της Hyrule","Όρος του Θανάτου","Λίμνη Χαϊρούλ","Χωριό Κακαρίκο","Σκοτεινός Κόσμος","Φωτεινός Κόσμος","Χαϊρούλ","Ζέλντα","Γκάνον","Λινκ"
    ];
    const withDialogue=escaped.replace(/«[^»]+»|“[^”]+”/g,match=>"<span class=\"story-dialogue\">"+match+"</span>");
    const escapedNames=names.sort((a,b)=>b.length-a.length);
    const pattern=new RegExp("(?<![\\p{L}\\p{N}])("+escapedNames.join("|")+")(?![\\p{L}\\p{N}])","giu");
    return withDialogue.replace(pattern,match=>"<span class=\"story-name-highlight\">"+match+"</span>");
  }
  // Half of the SPEC §5 side-quest budget (2,000 extra steps total) is the
  // journey to the location; the quest itself uses the remaining half.
  const SIDEQUEST_TRAVEL_STEPS=1000;
  function normalizeTravelLocation(location){
    const value=String(location||"").toLocaleLowerCase("el-GR");
    if(/pyramid of power|pyramid shop|bomb shop/.test(value)) return "Pyramid Shop";
    if(/ganon/.test(value)) return "Ganon's Tower";
    if(/ice lake/.test(value)) return "Ice Lake";
    if(/ice palace/.test(value)) return "Ice Palace";
    if(/swamp of evil|misery mire/.test(value)) return "Misery Mire";
    if(/dark world[^,]*death mountain|dark death mountain|dark world graveyard|dark world smithy|dark world plateau|northeast dark world|dark world/.test(value)) return "Dark World";
    if(/death mountain|tower of hera/.test(value)) return "Death Mountain";
    if(/lost woods|lumberjack/.test(value)) return "Lost Woods";
    if(/kakariko|blacksmith|well south/.test(value)) return "Kakariko Village";
    if(/magic shop/.test(value)) return "Magic Shop";
    if(/haunted grove|flute boy/.test(value)) return "Haunted Grove";
    if(/waterfall of wishing|zora/.test(value)) return "Zora's Domain";
    if(/cave east of lake hylia|lake hylia|pond of happiness/.test(value)) return "Lake Hylia";
    if(/eastern palace|eastern/.test(value)) return "Eastern Hyrule";
    if(/desert palace|desert/.test(value)) return "Desert of Mystery";
    if(/hyrule castle|castle/.test(value)) return "Hyrule Castle";
    if(/sanctuary/.test(value)) return "Sanctuary";
    if(/link.?s house|opening|σπίτι/.test(value)) return "Link's House";
    if(/great swamp|swamp palace|swamp/.test(value)) return "Great Swamp";
    if(/village of outcasts|thieves/.test(value)) return "Village of Outcasts";
    if(/skull woods/.test(value)) return "Skull Woods";
    if(/turtle rock/.test(value)) return "Turtle Rock";
    if(/graveyard/.test(value)) return "Graveyard";
    return String(location||"").trim().split(/[→/—-]/)[0].trim();
  }
  function getChapterTravelLocation(chapter,sectionIndex=0){
    const n=Number(chapter)||1;
    if(n===1) return sectionIndex>=5&&(battleState.defeatedBosses||[]).includes("ball_chain_trooper")?"Sanctuary":sectionIndex===0?"Link's House":"Hyrule Castle";
    if(n===2) return sectionIndex===0?"Sanctuary":"Eastern Hyrule";
    return ({3:"Desert of Mystery",4:"Death Mountain",5:"Hyrule Castle",6:"Hyrule Castle",7:"Palace of Darkness",8:"Great Swamp",9:"Skull Woods",10:"Village of Outcasts",11:"Ice Palace",12:"Misery Mire",13:"Turtle Rock",14:"Ganon's Tower"})[n]||"";
  }

  // Switch maps at the canonical story transition into the Dark World (chapter 7).
  function updateWorldMapForProgress(){
    const chapter=Number(QUESTS[activeQuestIndex]?.chapter)||1;
    const darkWorldLocations=["Dark World","Palace of Darkness","Great Swamp","Skull Woods","Village of Outcasts","Pyramid Shop","Ice Palace","Misery Mire","Turtle Rock","Ganon's Tower"];
    const retryAtHome=!!battleState.retryFromHome;
    const darkWorld=!retryAtHome&&(worldTravelState?.isFreeRoam?(darkWorldLocations.includes(worldTravelState.location)||(worldTravelState.location==="Death Mountain"&&chapter>=7)):chapter>=7);
    const mapImage=document.getElementById("worldMapImage");
    if(mapImage){
      const nextSrc=darkWorld?"./images/darkmap_hd.svg":"./assets/maps/zelda_map_hd.svg";
      if(!mapImage.getAttribute("src")?.endsWith(nextSrc.split("/").pop())) mapImage.src=nextSrc;
      mapImage.dataset.world=darkWorld?"dark":"light";
      mapImage.alt=darkWorld?"Σκοτεινός χάρτης της Hyrule":"Φωτεινός χάρτης της Hyrule";
    }
    const canonicalStoryLocation=normalizeTravelLocation(getChapterTravelLocation(chapter,storySceneIndex));
    const roamingLocation=worldTravelState?.isFreeRoam&&worldTravelState.location?normalizeTravelLocation(worldTravelState.location):"";
    if(retryAtHome){currentAdventureLocation="Link's House";localStorage.setItem("zeldaTravelerCurrentLocation",currentAdventureLocation);}
    if(!retryAtHome&&!roamingLocation&&canonicalStoryLocation&&currentAdventureLocation!==canonicalStoryLocation){
      currentAdventureLocation=canonicalStoryLocation;
      localStorage.setItem("zeldaTravelerCurrentLocation",currentAdventureLocation);
    }
    let location=retryAtHome?"Link's House":(roamingLocation||canonicalStoryLocation||normalizeTravelLocation(currentAdventureLocation));
    if(!roamingLocation&&chapter===1) location=storySceneIndex===0?"Link's House":storySceneIndex>=5&&(battleState.defeatedBosses||[]).includes("ball_chain_trooper")?"Sanctuary":"Hyrule Castle";
    if(!roamingLocation&&chapter===5) location=storySceneIndex===0?"Lost Woods":"Hyrule Castle";
    const chapterLocations={7:"Palace of Darkness",8:"Great Swamp",9:"Skull Woods",10:"Village of Outcasts",11:"Ice Palace",12:"Misery Mire",13:"Death Mountain",14:"Ganon's Tower"};
    if(darkWorld && !roamingLocation && (!location || location==="Dark World")) location=chapterLocations[chapter]||"Dark World";
    const mapPoints={
      "Link's House":[55,67],"Hyrule Castle":[51,52],"Sanctuary":[59,43],
      "Kakariko Village":[34,48],"Eastern Hyrule":[73,47],
      "Desert of Mystery":[17,76],"Death Mountain":[72,19],"Lost Woods":[36,24],
      "Dark World":[50,53],"Palace of Darkness":[77,62],"Great Swamp":[43,76],
      "Skull Woods":[24,29],"Village of Outcasts":[20,53],"Ice Palace":[78,29],
      "Misery Mire":[18,78],"Turtle Rock":[78,17],"Ganon's Tower":[52,48]
    };
    const rawPoint=window.ZeldaWorldMapNodes?.getPoint(location)||mapPoints[location]||(roamingLocation?null:mapPoints[darkWorld?(chapterLocations[chapter]||"Dark World"):"Link's House"]);
    if(rawPoint)window.ZeldaWorldMapNodes?.setFocusPoint?.(rawPoint,darkWorld?"dark":"light");
    // Single walking Link marker (#linkMarker). Dark World artwork is
    // cropped/zoomed, so register the marker like the region anchors/fog.
    const point=rawPoint?(window.ZeldaWorldMapNodes?.toViewportPoint?.(rawPoint[0],rawPoint[1],darkWorld?"dark":"light")||rawPoint):rawPoint;
    if(linkMarker){
      if(point){
        linkMarker.style.left=point[0]+"%";
        linkMarker.style.top=point[1]+"%";
        linkMarker.hidden=false;
        if(typeof syncLinkMarkerName==="function")syncLinkMarkerName();
      }else{
        linkMarker.hidden=true;
      }
    }
    if(mapPositionStatus){
      const chapterScenes=STORY_SCENES.filter(scene=>Number(scene.chapter)===chapter);
      const sectionIndex=Math.max(0,Math.min(storySceneIndex,Math.max(0,chapterScenes.length-1)));
      const locationAt=(chapterNumber,index)=>{
        if(chapterNumber===1) return index>=5&&(battleState.defeatedBosses||[]).includes("ball_chain_trooper")?"Sanctuary":index===0?"Link's House":"Hyrule Castle";
        if(chapterNumber===2) return index===0?"Sanctuary":"Eastern Hyrule";
        if(chapterNumber===5) return index===0?"Lost Woods":"Hyrule Castle";
        return normalizeTravelLocation(getChapterTravelLocation(chapterNumber,index));
      };
      let origin="Link's House";
      if(sectionIndex>0){
        origin=locationAt(chapter,sectionIndex-1);
      }else if(chapter>1){
        const previousChapterScenes=STORY_SCENES.filter(scene=>Number(scene.chapter)===chapter-1);
        origin=locationAt(chapter-1,Math.max(0,previousChapterScenes.length-1));
      }
      mapPositionStatus.textContent=worldTravelState?.isFreeRoam
        ? "Ο Link εξερευνά την περιοχή: "+location+(point?"":" · Δεν υπάρχει επαληθευμένη θέση στον χάρτη για αυτό το σημείο.")
        : origin===location
          ? "Ο Link βρίσκεται στην τοποθεσία: "+location
          : "Ο Link μετακινείται από "+origin+" προς "+location;
      mapPositionStatus.classList.add("visible");
    }
  }
  function getCurrentAdventureLocation(){
    if(worldTravelState?.isFreeRoam&&worldTravelState.location)return worldTravelState.location;
    const quest=QUESTS[activeQuestIndex];
    return getChapterTravelLocation(Number(quest?.chapter)||1,storySceneIndex)||currentAdventureLocation;
  }
  function getSideQuestTravelPlan(item){
    const from=normalizeTravelLocation(getCurrentAdventureLocation());
    const to=normalizeTravelLocation(item?.location||"");
    return {from,to,required:(from&&to&&from!==to?SIDEQUEST_TRAVEL_STEPS:0)};
  }
  function availableStoryExtraSteps(){
    const travelExtra=typeof window.ZeldaWorldTravel?.availableExtraToday==="function"?Number(window.ZeldaWorldTravel.availableExtraToday())||0:0;
    const earnedToday=Math.max(0,Math.floor(Number(latestZeldaTodaySteps)||0)-Math.floor(Number(zeldaResetBaselineByDate?.[zeldaLocalDate()])||0));
    const earnedExtra=Math.max(0,earnedToday-(typeof getDailyStepGoal==="function"?getDailyStepGoal():0));
    // A stale daily-bonus record must not hide newer synced extra steps.
    return Math.max(travelExtra,earnedExtra);
  }
  function earnedTodayStorySteps(){
    const today=zeldaLocalDate();
    const row=(latestZeldaActivityRows||[]).find(item=>String(item?.activity_date)===today);
    const total=Math.max(Math.floor(Number(latestZeldaTodaySteps)||0),Math.floor(Number(row?.steps)||0));
    return Math.max(0,total-Math.floor(Number(zeldaResetBaselineByDate?.[today])||0));
  }
  function getCoveredStoryDayDecision(state){
    const earnedToday=Math.max(0,Math.floor(Number(state?.earnedToday)||0));
    const dailyGoal=Math.max(0,Math.floor(Number(state?.dailyGoal)||0));
    const extraToday=Math.max(0,Math.floor(Number(state?.extraToday)||0));
    // Boss/chapter-end gates still control the fight/completion itself;
    // they must not stop a covered goal+return from waiving death/recovery
    // when the player explicitly presses Ναι, the scene, or ΕΠΙΘΕΣΗ.
    const covered=!state?.alreadyAdvancedToday&&
      dailyGoal>0&&earnedToday>=dailyGoal&&(!state?.recovery||extraToday>=Math.max(100,Number(state?.recoveryRequired)||100));
    return {covered,waiveDeath:covered&&!!state?.deathLostDay,clearRecovery:covered&&!!state?.recovery,creditScene:covered};
  }
  function coveredStoryDayDecision(scene,options={}){
    return getCoveredStoryDayDecision({
      earnedToday:earnedTodayStorySteps(),
      dailyGoal:typeof getDailyStepGoal==="function"?getDailyStepGoal():0,
      extraToday:window.ZeldaWorldTravel?.flowToday?.().exploration??availableStoryExtraSteps(),
      recovery:!!worldTravelState?.recovery,recoveryRequired:Number(worldTravelState?.recovery?.required)||100,
      deathLostDay:isDeathLostDay(zeldaLocalDate()),
      alreadyAdvancedToday:!!zeldaStoryAdvancedByDate[zeldaLocalDate()]
    });
  }
  // User state 2026-12-18: 20,615 steps, goal 12,000, extra 8,615, section
  // 1.2 after death/recovery. Pressing Ναι on either answer must move to
  // the next section: the daily goal covers the section, today's extra
  // steps cover the 100-step return, and alreadyAdvancedToday prevents
  // the same steps from advancing a second section.
  function applyCoveredStoryDay(scene,options={}){
    const decision=coveredStoryDayDecision(scene,options);
    if(!decision.covered)return false;
    let changed=false;
    if(decision.clearRecovery&&worldTravelState?.recovery){
      const destination=worldTravelState.recovery.destination;
      worldTravelState.recovery=null;
      worldTravelState.isFreeRoam=true;
      worldTravelState.location=destination;
      currentAdventureLocation=destination;
      localStorage.setItem("zeldaTravelerWorldTravelV1",JSON.stringify(worldTravelState));
      localStorage.setItem("zeldaTravelerCurrentLocation",currentAdventureLocation);
      changed=true;
    }
    if(decision.waiveDeath){
      delete zeldaDeathLostDays[zeldaLocalDate()];
      localStorage.setItem(zeldaAppliedKey("deathLostDays"),JSON.stringify(zeldaDeathLostDays));
      changed=true;
    }
    const target=getSceneStepTarget(scene);
    if(decision.creditScene&&target>0&&storySceneSteps<target){
      storySceneSteps=target;
      localStorage.setItem("zeldaTravelerStorySceneSteps",String(storySceneSteps));
      changed=true;
    }
    if(changed)queueGameStateSave();
    return true;
  }
  function tryCompleteCoveredSideQuest(){
    if(!activeSideQuestId||!activeSideQuestType||typeof window.ZeldaTraveler?.completeSideQuest!=="function")return false;
    const item=typeof findSideQuest==="function"?findSideQuest(activeSideQuestType,activeSideQuestId):null;
    if(!item)return false;
    const key=sideQuestProgressKey(activeSideQuestType,activeSideQuestId);
    const plan=getSideQuestTravelPlan(item);
    const travel=sideQuestTravelProgressById[key]||{from:plan.from,to:plan.to,required:plan.required,progress:0};
    const travelRequired=Math.max(0,Number(travel.required??plan.required)||0);
    const target=getSideQuestTarget(item,travelRequired);
    const requiredExtra=travelRequired+target;
    if(earnedTodayStorySteps()>=(typeof getDailyStepGoal==="function"?getDailyStepGoal():0)&&availableStoryExtraSteps()>=requiredExtra){
      travel.progress=Math.max(Number(travel.progress)||0,travelRequired);
      sideQuestTravelProgressById[key]=travel;
      sideQuestProgressById[key]=Math.max(Number(sideQuestProgressById[key])||0,target);
      localStorage.setItem("zeldaTravelerSideQuestTravelProgress",JSON.stringify(sideQuestTravelProgressById));
      localStorage.setItem("zeldaTravelerSideQuestProgress",JSON.stringify(sideQuestProgressById));
    }
    if((Number(sideQuestProgressById[key])||0)>=target&&Number(travel.progress||0)>=travelRequired){
      return window.ZeldaTraveler.completeSideQuest();
    }
    return false;
  }
  function renderStoryChoices(scene,canChoose=true,blockedReason="",allowPreselect=false){
    const panel=document.getElementById("storyChoicesPanel");
    const navigation=document.getElementById("storyChoicesOpenMissions");
    if(navigation)navigation.hidden=true;
    if(!scene)return;
    if(!scene.chapter_end&&(!Array.isArray(scene.choices)||!scene.choices.length)){
      scene.choices=[
        {id:"main-route",text:"Ο Link ακολουθεί την κύρια αποστολή."},
        {id:"careful-exploration",text:"Ο Link εξερευνά προσεκτικά την περιοχή."}
      ];
    }
    const choices=Array.isArray(scene.choices)?scene.choices.slice():[];
    if(!panel)return;
    // The two answers always stay visible at the end of the section, even
    // on a death/recovery/already-advanced day. Hiding them made section
    // 1.2 look like it had no way forward; the reason is shown instead.
    panel.hidden=!choices.length;
    if(!choices.length){panel.innerHTML="";return;}
    const selected=String(storyChoiceSelections[scene.id]||"").split(":")[0];
    const defaultChoice=choices.find(choice=>choice.requires_side_quest!==true)||choices[0];
    panel.innerHTML='<div class="story-choice-prompt">ΤΙ ΘΑ ΚΑΝΕΙ Ο LINK;</div><div class="story-choice-options story-choice-list">'+choices.map(choice=>{
      const active=selected===String(choice.id);
      const isDefault=choice===defaultChoice;
      // Playthrough finding (Phase 4): a side-quest choice whose
      // prerequisites are missing (e.g. Silver Arrows without Super Bomb
      // delivered) looked clickable but silently did nothing. Disable it
      // with the reason visible; other choices stay available.
      let unavailable=false;
      if(choice.requires_side_quest===true&&typeof findSideQuest==="function"&&typeof sideQuestRequirementsMet==="function"){
        const mission=findSideQuest("mission",String(choice.side_quest_id||""));
        unavailable=!mission||!sideQuestRequirementsMet(mission)||(typeof sideQuestChapterAvailable==="function"&&!sideQuestChapterAvailable("mission",String(choice.side_quest_id||"")));
      }
      const mission=choice.requires_side_quest===true&&typeof findSideQuest==="function"?findSideQuest("mission",String(choice.side_quest_id||"")):null;
      const rewardText=mission&&(mission.rewards||[]).length?" · Κέρδος: "+mission.rewards.join(", "):mission?" · Κέρδος: εξερεύνηση "+String(mission.location||""):"";
      const requiredExtra=choice.requires_side_quest===true&&mission?(typeof getSideQuestTarget==="function"?((typeof getSideQuestTravelPlan==="function"?getSideQuestTravelPlan(mission).required:0)+getSideQuestTarget(mission,(typeof getSideQuestTravelPlan==="function"?getSideQuestTravelPlan(mission).required:0))):Math.min(2000,Number(mission.step_target)||2000)):0;
      const earnedToday=Math.max(0,Math.floor(Number(latestZeldaTodaySteps)||0)-Math.floor(Number(zeldaResetBaselineByDate?.[zeldaLocalDate()])||0));
      const availableExtra=availableStoryExtraSteps();
      const missingExtra=Math.max(0,requiredExtra-availableExtra);
      const tradeoff=isDefault?"ΠΡΟΕΠΙΛΕΓΜΕΝΗ · ΚΑΝΟΝΙΚΗ ΣΥΝΕΧΕΙΑ · ΧΩΡΙΣ ΕΠΙΠΛΕΟΝ ΒΗΜΑΤΑ":choice.requires_side_quest===true?"ΠΑΡΑΚΑΜΨΗ · ΘΕΛΕΙ "+requiredExtra.toLocaleString("el-GR")+" ΕΠΙΠΛΕΟΝ ΒΗΜΑΤΑ · ΕΧΕΙΣ "+availableExtra.toLocaleString("el-GR")+(missingExtra?" · ΛΕΙΠΟΥΝ "+missingExtra.toLocaleString("el-GR"):" · ΚΟΣΤΟΣ ΚΑΛΥΠΤΕΤΑΙ · ΜΕ ΤΟ ΝΑΙ ΣΥΝΕΧΙΖΕΙΣ ΣΤΗΝ ΕΠΟΜΕΝΗ ΕΝΟΤΗΤΑ")+" · ΔΕΝ ΧΑΝΕΤΑΙ ΗΜΕΡΑ"+rewardText:"ΕΝΑΛΛΑΚΤΙΚΗ · ΧΩΡΙΣ ΕΠΙΠΛΕΟΝ ΒΗΜΑΤΑ · ΔΕΝ ΧΑΝΕΤΑΙ ΗΜΕΡΑ";
      const label=choice.text+(unavailable?" (λείπουν προαπαιτούμενα — δες τις Αποστολές)":"");
      const blockedChoice=false; // Either answer can always be chosen; story gates still control when it advances.
      return '<button type="button" aria-pressed="'+(active?'true':'false')+'" class="story-choice-btn story-choice-option'+(isDefault?' is-default':'')+(active?' is-selected selected':'')+'" data-story-choice="'+escapeHtml(choice.id)+'" data-story-scene="'+escapeHtml(scene.id)+'" '+(unavailable?'disabled':'')+'><span class="story-choice-mark">'+(isDefault?'◆':'◇')+'</span><span>'+escapeHtml(label)+'<small class="story-choice-tradeoff">'+escapeHtml(tradeoff)+'</small></span></button>';
    }).join("")+'</div>';
  }
  let pendingStoryChoice=null;
  let activatingStoryChoice=false;
  const storyChoiceDialog=document.getElementById("storyChoiceConfirmOverlay");
  function closeStoryChoiceDialog(){
    if(storyChoiceDialog)storyChoiceDialog.hidden=true;
    pendingStoryChoice=null;
    document.body.style.overflow="";
  }
  function commitStoryChoice(){
    if(!pendingStoryChoice)return;
    const {sceneId,choiceId}=pendingStoryChoice;
    const liveScene=STORY_SCENES.find(scene=>scene.id===sceneId);
    const liveChoice=(liveScene?.choices||[]).find(choice=>String(choice.id)===String(choiceId));
    const activeChapter=Number(QUESTS[activeQuestIndex]?.chapter)||1;
    const currentScene=STORY_SCENES.filter(scene=>Number(scene.chapter)===activeChapter)[storySceneIndex];
    if(!liveScene||!liveChoice||Number(liveScene.chapter)!==activeChapter||currentScene?.id!==sceneId){closeStoryChoiceDialog();return;}
    const previousValue=String(storyChoiceSelections[sceneId]||"");
    const previousChoiceId=previousValue.split(":")[0];
    closeStoryChoiceDialog();
    if(previousValue&&previousChoiceId!==String(choiceId)){
      const previousChoice=(liveScene.choices||[]).find(choice=>String(choice.id)===previousChoiceId);
      const previousEventId=String(previousChoice?.event_id||("story_choice_"+sceneId+"_"+previousChoiceId)).trim();
      if(previousEventId)completedStoryEvents.delete(previousEventId);
      if(previousValue.includes(":pending")&&previousChoice?.requires_side_quest===true&&typeof window.ZeldaTraveler?.cancelSideQuest==="function"){
        window.ZeldaTraveler.cancelSideQuest();
      }
      delete storyChoiceSelections[sceneId];
    }
    if(liveChoice.requires_side_quest===true){
      const sideQuestId=String(liveChoice.side_quest_id||"").trim();
      if(!sideQuestId||sideQuestId.length>180||typeof window.ZeldaTraveler?.startSideQuest!=="function")return;
      storyChoiceSelections[sceneId]=choiceId+":pending:"+(typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10));
      localStorage.setItem("zeldaTravelerStoryChoices",JSON.stringify(storyChoiceSelections));
      queueGameStateSave();
      const coveredDay=applyCoveredStoryDay(liveScene);
      const storyBlocked=!coveredDay&&(!!worldTravelState?.recovery||isDeathLostDay(zeldaLocalDate())||!!zeldaStoryAdvancedByDate[zeldaLocalDate()]);
      if(storyBlocked){renderStoryScene();renderMissions();return;}
      if(window.ZeldaTraveler.startSideQuest("mission",sideQuestId)){
        applyPendingZeldaActivitySteps();
        if(tryCompleteCoveredSideQuest())return;
        renderStoryScene();renderMissions();
      }else{
        // Keep the accepted answer pending; it starts when the blocking
        // side quest/story gate clears instead of silently disappearing.
        localStorage.setItem("zeldaTravelerStoryChoices",JSON.stringify(storyChoiceSelections));
        queueGameStateSave();
        renderStoryScene();renderMissions();
      }
      return;
    }
    storyChoiceSelections[sceneId]=choiceId;
    const choiceEventId=String(liveChoice.event_id||("story_choice_"+sceneId+"_"+choiceId)).trim();
    if(choiceEventId&&choiceEventId.length<=180)completedStoryEvents.add(choiceEventId);
    localStorage.setItem("zeldaTravelerStoryChoices",JSON.stringify(storyChoiceSelections));
    localStorage.setItem("zeldaTravelerCompletedStoryEvents",JSON.stringify([...completedStoryEvents]));
    queueGameStateSave();
    applyCoveredStoryDay(liveScene);
    const current=STORY_SCENES.filter(item=>Number(item.chapter)===activeChapter)[storySceneIndex];
    if(current?.id===sceneId){
      const advanced=advanceStoryScene(false);
      if(advanced){
        applyPendingZeldaActivitySteps();
      }else renderStoryScene();
      // Refresh even when step requirements keep Link in this section.
      renderMissions();
    }else renderMissions();
  }
  function handleStoryChoiceClick(event){
    const choice=event.target.closest("[data-story-choice]");
    if(choice){
      const sceneId=choice.dataset.storyScene,choiceId=choice.dataset.storyChoice;
      if(!sceneId||!choiceId)return;
      const selectedScene=STORY_SCENES.find(item=>item.id===sceneId);
      const selectedOption=(selectedScene?.choices||[]).find(item=>String(item.id)===String(choiceId));
      if(!selectedOption)return;
      pendingStoryChoice={sceneId,choiceId,selectedScene,selectedOption};
      const confirmationText=document.getElementById("storyChoiceConfirmText");
      if(confirmationText){
        const mission=selectedOption.requires_side_quest===true&&typeof findSideQuest==="function"?findSideQuest("mission",String(selectedOption.side_quest_id||"")):null;
        const requiredExtra=mission?(typeof getSideQuestTarget==="function"?((typeof getSideQuestTravelPlan==="function"?getSideQuestTravelPlan(mission).required:0)+getSideQuestTarget(mission,(typeof getSideQuestTravelPlan==="function"?getSideQuestTravelPlan(mission).required:0))):Math.min(2000,Number(mission.step_target)||2000)):0;
        const earnedToday=Math.max(0,Math.floor(Number(latestZeldaTodaySteps)||0)-Math.floor(Number(zeldaResetBaselineByDate?.[zeldaLocalDate()])||0));
        const availableExtra=availableStoryExtraSteps();
        const coveredDay=coveredStoryDayDecision(selectedScene).covered;
        confirmationText.textContent=selectedOption.text+(requiredExtra?(availableExtra>=requiredExtra?"\nΘέλει "+requiredExtra.toLocaleString("el-GR")+" επιπλέον βήματα. Έχεις "+availableExtra.toLocaleString("el-GR")+". Κόστος καλύπτεται από τα σημερινά έξτρα βήματα· με το Ναι ολοκληρώνεται η παράκαμψη και συνεχίζεις στην επόμενη ενότητα.":"\nΘέλει "+requiredExtra.toLocaleString("el-GR")+" επιπλέον βήματα. Έχεις "+availableExtra.toLocaleString("el-GR")+", λείπουν "+Math.max(0,requiredExtra-availableExtra).toLocaleString("el-GR")+". Αν λείπουν, η αποστολή ξεκινά και τα βήματα μαζεύονται χωρίς να χάνεται ημέρα."):(coveredDay?"\nΧωρίς επιπλέον βήματα. Στόχος ημέρας και επιστροφή καλύπτονται· με το Ναι συνεχίζεις στην επόμενη ενότητα.":"\nΧωρίς επιπλέον βήματα."));
      }
      if(storyChoiceDialog){
        storyChoiceDialog.hidden=false;
        document.body.style.overflow="hidden";
        document.getElementById("storyChoiceConfirmYes")?.focus();
      }else{
        closeStoryChoiceDialog();
      }
      return;
    }
    if(event.target.closest("[data-open-sidequests]")){
      document.querySelector('.nav-btn[data-tab="missions"]')?.click();
      document.getElementById("sideMissionList")?.scrollIntoView({behavior:"smooth",block:"start"});
    }
  }
  document.getElementById("storyChoicesPanel")?.addEventListener("click",handleStoryChoiceClick);
  document.getElementById("mainMissionList")?.addEventListener("click",handleStoryChoiceClick);
  document.getElementById("storyChoicesOpenMissions")?.addEventListener("click",()=>{
    const currentScene=STORY_SCENES.filter(item=>item.chapter===Number(QUESTS[activeQuestIndex]?.chapter))[storySceneIndex];
    document.querySelector('.nav-btn[data-tab="missions"]')?.click();
    if(currentScene?.id){
      requestAnimationFrame(()=>document.getElementById("mission-section-"+currentScene.id)?.scrollIntoView({behavior:"smooth",block:"center"}));
    }
  });
  document.getElementById("storyChoiceConfirmYes")?.addEventListener("click",commitStoryChoice);
  document.getElementById("storyChoiceConfirmCancel")?.addEventListener("click",closeStoryChoiceDialog);
  storyChoiceDialog?.addEventListener("click",event=>{if(event.target===storyChoiceDialog)closeStoryChoiceDialog();});
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&storyChoiceDialog&&!storyChoiceDialog.hidden)closeStoryChoiceDialog();});

  // A committed story choice can be cleared independently of side-quest progress.
  document.addEventListener("click",event=>{
    const clearButton=event.target.closest("[data-clear-story-choice]");
    if(!clearButton)return;
    const sceneId=String(clearButton.dataset.clearStoryChoice||clearButton.dataset.storyScene||"").trim();
    if(!sceneId||!Object.prototype.hasOwnProperty.call(storyChoiceSelections,sceneId))return;
    event.preventDefault();
    const currentScene=STORY_SCENES.find(scene=>scene.id===sceneId);
    const previousChoiceId=String(storyChoiceSelections[sceneId]||"").split(":")[0];
    const previousOption=(currentScene?.choices||[]).find(choice=>String(choice.id)===previousChoiceId);
    const previousEventId=String(previousOption?.event_id||("story_choice_"+sceneId+"_"+previousChoiceId)).trim();
    if(previousEventId)completedStoryEvents.delete(previousEventId);
    delete storyChoiceSelections[sceneId];
    localStorage.setItem("zeldaTravelerStoryChoices",JSON.stringify(storyChoiceSelections));
    localStorage.setItem("zeldaTravelerCompletedStoryEvents",JSON.stringify([...completedStoryEvents]));
    // Keep sideQuestProgressById and zeldaTravelerActiveSideQuestId untouched.
    queueGameStateSave();
    if(currentScene){
      renderMissions();
      const activeChapter=Number(QUESTS[activeQuestIndex]?.chapter);
      if(Number(currentScene.chapter)===activeChapter)renderStoryScene();
    }
  });



  function renderStoryScene(){
    if(!QUESTS.length || !STORY_SCENES.length) return;
    const quest=QUESTS[activeQuestIndex];
    const chapterScenes=STORY_SCENES.filter(s=>s.chapter===quest.chapter);
    if(!chapterScenes.length) return;
    storySceneIndex=Math.max(0,Math.min(storySceneIndex,chapterScenes.length-1));
    window.ensureZeldaSwordShieldForCurrentProgress?.();
    const scene=chapterScenes[storySceneIndex];
    if(scene&&!scene.chapter_end&&(!Array.isArray(scene.choices)||!scene.choices.length)){
      scene.choices=[
        {id:"main-route",text:"Ο Link ακολουθεί την κύρια αποστολή."},
        {id:"careful-exploration",text:"Ο Link εξερευνά προσεκτικά την περιοχή."}
      ];
    }
    updateWorldMapForProgress();
    const encounterIds=Array.isArray(scene.boss_ids)&&scene.boss_ids.length?scene.boss_ids:(scene.boss_id?[scene.boss_id]:[]);
    const defeatedBossIds=battleState.defeatedBosses||[];
    const encounterBoss=encounterIds.map(id=>(BATTLE_DATA.bosses||[]).find(b=>b.id===id)).find(b=>b&&!defeatedBossIds.includes(b.id))||null;
    const bossWon=encounterIds.length>0&&encounterIds.every(id=>defeatedBossIds.includes(id));
    const isChapterEndScene=!!scene.chapter_end||!!scene.final_scene||storySceneIndex>=chapterScenes.length-1;
    // Rendering/opening the game must never execute an old pending answer.
    // A covered death/recovery is applied only by an explicit player action
    // (answer + Ναι, scene tap for a committed answer, or boss ΕΠΙΘΕΣΗ), so
    // either answer can still replace the pending one first.
    if(!worldTravelState?.recovery&&!isDeathLostDay(zeldaLocalDate()))applyCoveredStoryDay(scene);
    const target=getSceneStepTarget(scene);
    const stageInfo=getSceneStepStage(scene,storySceneSteps);
    const stepsReady=target===0||storySceneSteps>=target;
    const choiceRequired=Array.isArray(scene.choices)&&scene.choices.length>0;
    const choiceValue=String(storyChoiceSelections[scene.id]||"");
    const choiceId=choiceValue.split(":")[0];
    const validChoice=choiceRequired&&(scene.choices||[]).some(choice=>String(choice.id)===choiceId);
    const choiceMade=!choiceRequired||(validChoice&&!choiceValue.includes(":pending"));
    const chapterComplete=isChapterEndScene&&(encounterIds.length?bossWon:stepsReady)&&choiceMade;
    if(chapterComplete&&Number(quest.chapter)===14){
      completedStoryEvents.add("silver_arrows_final_hit");
      completedStoryEvents.add("triforce_reached");
      localStorage.setItem("zeldaTravelerCompletedStoryEvents",JSON.stringify([...completedStoryEvents]));
      localStorage.setItem("zeldaTravelerCampaignCompletedV1","true");
      queueGameStateSave();
    }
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
    // Section 1.6 keeps its opening prose visible and places the encounter
    // action immediately after Link dodges the first attack. Closing the dialog leaves it available. Victory reveals
    // the remaining narration; other boss scenes retain their existing gate.
    const inlineChronicleBoss=scene.section_number==="1.6"&&scene.boss_encounter;
    const sceneNarrative=inlineChronicleBoss
      ? (bossWon?[scene.story,scene.boss_victory_story].filter(value=>String(value||"").trim()).join("\n\n"):scene.story||"")
      : scene.boss_encounter
        ? (bossWon?[scene.story,scene.boss_victory_story].filter(value=>String(value||"").trim()).join("\n\n"):"")
        : scene.story||scene.title||"";
    storyLine1.innerHTML=renderStoryEmphasis(sceneNarrative)+(inlineChronicleBoss&&!bossWon?'<div class="story-boss-action-wrap"><button type="button" class="story-choice-btn story-boss-action" data-open-chronicle-boss>ΑΝΤΙΜΕΤΩΠΙΣΕ ΤΟΝ BALL AND CHAIN TROOPER</button></div>':"");
    const previousScene=chapterScenes[storySceneIndex-1];
    const previousChoiceId=String(previousScene?storyChoiceSelections[previousScene.id]||"": "").split(":")[0];
    const choiceFollowupSourceMatches=!!previousScene&&previousScene.id===scene.choice_followup_source_id;
    const choiceFollowup=choiceFollowupSourceMatches?String(scene.choice_followups?.[previousChoiceId]||""):"";
    storyLine2.innerHTML=renderStoryEmphasis(choiceFollowup);
    storyLine2.hidden=!choiceFollowup;
    refreshStoryReadingParagraphs([sceneNarrative,choiceFollowup].filter(value=>String(value||"").trim()).join("\n\n"));
    const objectivePanel=document.getElementById("storyObjectivePanel");
    if(objectivePanel) objectivePanel.hidden=true;
    const completionLine=document.getElementById("storyCompletionLine");
    const objectiveText=String(scene.objective||"").trim();
    const completionText=String(scene.completion_condition||"").trim();
    const showCompletion=!!completionText&&!!objectiveText&&completionText!==objectiveText;
    if(completionLine){completionLine.textContent=showCompletion?"ΟΛΟΚΛΗΡΩΣΗ: "+completionText:"";completionLine.hidden=!showCompletion;}
    const chapterFolder=String(scene.chapter||quest.chapter).padStart(2,"0");
    const imagePath=scene.image_file?"./"+scene.image_file.replace(/^\.\//,""):scene.image_number?"./images/chapter-"+chapterFolder+"/"+String(scene.image_number)+".png":"";
    const missingImageText=(scene.title||"Η ΕΝΟΤΗΤΑ").toLocaleUpperCase("el-GR")+" · ΕΙΚΟΝΑ ΕΚΚΡΕΜΕΙ";
    storySceneImg.hidden=true;storySceneImg.removeAttribute("src");storySceneFallback.hidden=false;storySceneFallback.textContent=missingImageText;storySceneImage.classList.remove("has-image");
    if(imagePath){
      storySceneImg.onload=()=>{storySceneImg.hidden=false;storySceneFallback.hidden=true;storySceneImage.classList.add("has-image");};
      storySceneImg.onerror=()=>{storySceneImg.hidden=true;storySceneFallback.hidden=false;storySceneFallback.textContent=missingImageText;storySceneImage.classList.remove("has-image");};
      storySceneImg.loading="lazy";storySceneImg.decoding="async";storySceneImg.alt=scene.image_caption||scene.title||"";storySceneImg.src=imagePath;
    }
    const advancedToday=!!zeldaStoryAdvancedByDate[zeldaLocalDate()];
    const deathLostToday=isDeathLostDay(zeldaLocalDate());
    const recoveryBlocks=!!worldTravelState?.recovery;
    const coveredReady=(deathLostToday||recoveryBlocks)&&coveredStoryDayDecision(scene).covered;
    const canChoose=!advancedToday&&!deathLostToday&&(scene.boss_encounter?bossWon:stepsReady)&&!recoveryBlocks;
    const choiceBlockedReason=""; // No description above the two answers (user request 2026-12-18).
    const todayGoalMet=Math.max(0,Math.floor(Number(latestZeldaTodaySteps)||0)-Math.floor(Number(zeldaResetBaselineByDate?.[zeldaLocalDate()])||0))>=(typeof getDailyStepGoal==="function"?getDailyStepGoal():target);
    const allowChoicePreselect=!canChoose&&((scene.boss_encounter?bossWon:stepsReady)||todayGoalMet)&&(advancedToday||deathLostToday||recoveryBlocks);
    if(canChoose&&!activatingStoryChoice){
      const pendingChoice=(scene.choices||[]).find(choice=>String(choice.id)===choiceId&&choice.requires_side_quest===true);
      if(choiceValue.includes(":pending")&&pendingChoice&&typeof window.ZeldaTraveler?.startSideQuest==="function"){
        activatingStoryChoice=true;
        try{
          const started=activeSideQuestId===String(pendingChoice.side_quest_id||"")||window.ZeldaTraveler.startSideQuest("mission",String(pendingChoice.side_quest_id||""));
          if(started){applyPendingZeldaActivitySteps();if(tryCompleteCoveredSideQuest())return;}
        }finally{activatingStoryChoice=false;}
      }else if(choiceMade&&!isChapterEndScene&&(scene.boss_encounter?bossWon:stepsReady)){
        activatingStoryChoice=true;
        try{if(advanceStoryScene(false))return;}finally{activatingStoryChoice=false;}
      }
    }
    renderStoryChoices(scene,canChoose,choiceBlockedReason,allowChoicePreselect);
    const ready=!advancedToday&&!deathLostToday&&!isChapterEndScene&&(scene.boss_encounter?bossWon:stepsReady)&&choiceMade&&!recoveryBlocks;
    storySceneImage.classList.toggle("is-unlocked",ready);
    storySceneImage.setAttribute("role",isChapterEndScene?"img":"button");
    storySceneImage.setAttribute("tabindex",isChapterEndScene?"-1":"0");
    storySceneImage.setAttribute("aria-label",isChapterEndScene?"Τέλος Κεφαλαίου "+String(quest.chapter).padStart(2,"0"):"Πάτησε για να συνεχίσεις την ιστορία");
    storySceneCaption.textContent=scene.image_caption||scene.title;
    if(scene.location) storySceneCaption.textContent+=" · "+scene.location;
    const chapterSummary=cleanStoryNarrative(scene.chapter_summary||"");
    const chapterSummaryPanel=document.getElementById("storyChapterSummaryPanel");
    const chapterSummaryText=document.getElementById("storyChapterSummary");
    if(chapterSummaryText) chapterSummaryText.textContent=chapterSummary;
    if(chapterSummaryPanel) chapterSummaryPanel.hidden=storySceneIndex!==0||!chapterSummary;
    const gate=document.getElementById("stepGate");
    gate.hidden=isChapterEndScene&&chapterComplete;
    const stageTitle=stageInfo?.title||"";
    document.getElementById("stepGateTitle").textContent=scene.boss_encounter?"ΒΗΜΑΤΑ ΓΙΑ ΤΗΝ ΑΝΑΜΕΤΡΗΣΗ":target?(stageTitle||"ΒΗΜΑΤΑ ΓΙΑ ΤΗ ΣΥΝΕΧΕΙΑ"):"ΠΡΟΟΔΟΣ ΙΣΤΟΡΙΑΣ";
    document.getElementById("stepGateStatus").textContent=scene.boss_encounter?(bossWon?"ΝΙΚΗ":stepsReady?"ΕΤΟΙΜΟΣ":"ΠΡΟΟΔΟΣ"):target?(stepsReady?"ΞΕΚΛΕΙΔΩΣΕ":"ΣΕ ΕΞΕΛΙΞΗ"):"ΧΕΙΡΟΚΙΝΗΤΑ";
    document.getElementById("stepGateRemaining").textContent=scene.boss_encounter?(bossWon?"ΟΛΕΣ ΟΙ ΑΝΑΜΕΤΡΗΣΕΙΣ ΟΛΟΚΛΗΡΩΘΗΚΑΝ":stepsReady?"ΕΤΟΙΜΟΣ ΓΙΑ ΜΑΧΗ":"ΑΠΟΜΕΝΟΥΝ "+Math.max(0,target-storySceneSteps)+" ΒΗΜΑΤΑ"):target?(stepsReady?"ΟΛΟΚΛΗΡΩΘΗΚΕ":"ΑΠΟΜΕΝΟΥΝ "+Math.max(0,target-storySceneSteps)+" ΒΗΜΑΤΑ"):"ΣΥΝΕΧΙΣΕ";
    document.getElementById("stepGateNote").textContent=coveredReady?(scene.boss_encounter&&!bossWon?"Ο στόχος ημέρας και η επιστροφή καλύπτονται. Πάτησε ΕΠΙΘΕΣΗ για την αναμέτρηση.":"Ο στόχος ημέρας και η επιστροφή καλύπτονται. Διάλεξε όποια απάντηση θέλεις και πάτησε Ναι για να συνεχίσεις."):deathLostToday?"Ο Link αναρρώνει στο σπίτι του μετά την ήττα. Η σημερινή ημέρα χάθηκε· η ιστορία συνεχίζεται αύριο, χωρίς να χαθούν αντικείμενα ή πρόοδος.":advancedToday?"Η σημερινή ενότητα έχει ήδη ολοκληρωθεί. Η επόμενη θα ξεκλειδώσει αύριο.":scene.boss_encounter?(bossWon?"Ολοκληρώθηκαν οι αναμετρήσεις του κεφαλαίου.":stepsReady?"Ολοκλήρωσες τα "+target.toLocaleString("el-GR")+" βήματα. Ξεκίνα την αναμέτρηση.":"Η αναμέτρηση ξεκλειδώνει μετά από "+target.toLocaleString("el-GR")+" βήματα."):target?(stepsReady?(isChapterEndScene?"Ολοκλήρωσες την τελευταία ενότητα του κεφαλαίου.":"Η ενότητα ολοκληρώθηκε. Πάτησε την εικόνα για να συνεχίσεις."):"Πρόοδος "+Math.min(storySceneSteps,target)+" / "+target+" βήματα."):"Η ιστορία συνεχίζεται χωρίς μη επαληθευμένη απόσταση.";
    const sectionLabel=document.getElementById("storySceneSectionLabel");
    const sectionCount=document.getElementById("storySceneSectionCount");
    if(sectionLabel)sectionLabel.textContent="Ενότητα "+String(quest.chapter);
    if(sectionCount)sectionCount.textContent=(storySceneIndex+1)+"/"+chapterScenes.length;
    // SPEC §14: no Previous/Next buttons; the two story choices and
    // tapping the scene (advanceStoryScene gate) move the story forward.
    if(worldTravelState?.recovery&&!coveredReady){
      document.getElementById("stepGateNote").textContent="Ο Link επέστρεψε στο σπίτι του. Πριν συνεχίσει την ιστορία, πρέπει να ολοκληρώσει διαδρομή 100 βημάτων προς "+worldTravelState.recovery.destination+".";
    }
    // Chronicle shows only the two story choices below the narrative.
    // Boss preparation/battle stays in Missions as the built horizontal
    // window on a vertical phone; no white info box is rendered here.
    renderBossPanel();
    renderChapterAccessGate(scene);
  }
  function getStoryAdvanceDecision(state){
    const target=Math.max(0,Number(state?.target)||0),progress=Math.max(0,Number(state?.progress)||0);
    if(state?.recovery||state?.isLastScene)return {allowed:false,consume:0,reason:"blocked"};
    if(state?.alreadyAdvancedToday)return {allowed:false,consume:0,reason:"daily_limit"};
    if(state?.deathLostDay)return {allowed:false,consume:0,reason:"death_day"};
    if(state?.choiceRequired&&(!state?.selectedChoice||String(state.selectedChoice).includes(":pending")))return {allowed:false,consume:0,reason:"choice"};
    if(state?.bossEncounter&&!state?.bossDefeated)return {allowed:false,consume:0,reason:"boss"};
    if(progress<target)return {allowed:false,consume:0,reason:"steps"};
    return {allowed:true,consume:target,reason:"ready"};
  }

  function advanceStoryScene(processPending=true,options={}){
    const quest=QUESTS[activeQuestIndex];
    if(!quest)return false;
    const scenes=STORY_SCENES.filter(s=>s.chapter===quest.chapter);
    const current=scenes[storySceneIndex];
    if(!current) return false;
    const requiredChoices=Array.isArray(current.choices)?current.choices:[];
    const selectedChoiceValue=String(storyChoiceSelections[current.id]||"");
    const selectedChoiceId=selectedChoiceValue.split(":")[0];
    const selectedChoiceOption=requiredChoices.find(choice=>String(choice.id)===selectedChoiceId);
    const selectedChoice=selectedChoiceOption?selectedChoiceValue:"";
    const isLastScene=!!current.final_scene||storySceneIndex>=scenes.length-1;
    const target=getSceneStepTarget(current);
    const encounterIds=Array.isArray(current.boss_ids)&&current.boss_ids.length?current.boss_ids:(current.boss_id?[current.boss_id]:[]);
    const defeatedBosses=battleState.defeatedBosses||[];
    const bossDefeated=encounterIds.length>0&&encounterIds.every(id=>defeatedBosses.includes(id));
    const advanceDate=/^\d{4}-\d{2}-\d{2}$/.test(String(options.date||""))?String(options.date):zeldaLocalDate();
    // A scene tap is explicit only for a committed answer. A pending
    // side-quest answer still needs its own answer + Ναι, so the player can
    // replace it instead of the tap silently executing the old route.
    if(!options.skipDailyMark&&!options.backfill&&!selectedChoiceValue.includes(":pending"))applyCoveredStoryDay(current);
    if(!options.backfill&&selectedChoiceValue.includes(":pending")&&(worldTravelState?.recovery||isDeathLostDay(zeldaLocalDate()))){
      renderStoryScene();
      return false;
    }
    if(worldTravelState?.recovery){
      if(!options.suppressNavigation){
        const status=document.getElementById("mapPositionStatus");
        if(status)status.textContent="Ο Link πρέπει πρώτα να επιστρέψει από το σπίτι του στην προηγούμενη περιοχή. Απαιτούνται 100 βήματα διαδρομής.";
        document.querySelector('.nav-btn[data-tab="map"]')?.click();
      }
      return false;
    }
    const decision=getStoryAdvanceDecision({target,progress:storySceneSteps,choiceRequired:requiredChoices.length>0,selectedChoice,bossEncounter:!!current.boss_encounter,bossDefeated,recovery:!!worldTravelState?.recovery,isLastScene,alreadyAdvancedToday:!options.skipDailyMark&&!!zeldaStoryAdvancedByDate[advanceDate],deathLostDay:isDeathLostDay(advanceDate)});
    if(!decision.allowed)return false;
    if(decision.consume>0)storySceneSteps=Math.max(0,storySceneSteps-decision.consume);
    if(current.id){
      const firstCompletion=!completedMissionSteps.has(current.id);
      completedMissionSteps.add(current.id);
      localStorage.setItem("zeldaTravelerCompletedMissionSteps",JSON.stringify([...completedMissionSteps]));
      if(firstCompletion)awardMissionRewards(current);
    }
    storySceneIndex++;
    const nextScene=scenes[storySceneIndex]||null;
    markStorySceneOpened(options.backfill?addDaysToDateString(advanceDate,1):advanceDate,nextScene?.id||"");
    window.ensureZeldaSwordShieldForCurrentProgress?.();
    if(!options.skipDailyMark)zeldaStoryAdvancedByDate[advanceDate]=true;
    localStorage.setItem(zeldaAppliedKey("storyAdvancedByDate"),JSON.stringify(zeldaStoryAdvancedByDate));
    // The next section receives a fresh difficulty snapshot from the latest
    // completed-day activity average; the current section remains unchanged.
    storySceneStepMultiplier = getAdaptiveStepMultiplier();
    localStorage.setItem("zeldaTravelerStorySceneStepMultiplier", String(storySceneStepMultiplier));
    worldTravelState.isFreeRoam=false;
    worldTravelState.location="";
    worldTravelState.route=null;
    localStorage.setItem("zeldaTravelerWorldTravelV1",JSON.stringify(worldTravelState));
    const previousStoryLocation=currentAdventureLocation;
    currentAdventureLocation=getChapterTravelLocation(Number(quest.chapter)||1,storySceneIndex);
    if(window.ZeldaWorldTravel&&typeof window.ZeldaWorldTravel.onStoryTravel==="function")window.ZeldaWorldTravel.onStoryTravel(previousStoryLocation,currentAdventureLocation,quest.chapter,storySceneIndex);
    localStorage.setItem("zeldaTravelerCurrentLocation",currentAdventureLocation);
    localStorage.setItem("zeldaTravelerStorySceneIndex",String(storySceneIndex));
    localStorage.setItem("zeldaTravelerStorySceneSteps",String(storySceneSteps));
    queueGameStateSave();
    renderQuest();
    renderMissions();
    renderInventory();
    renderBossPanel();
    if(processPending) applyPendingZeldaActivitySteps();
    if(!options.suppressNavigation)requestAnimationFrame(()=>{
      const panel=document.querySelector(".app-shell > main.parchment-panel");
      if(panel&&panel.scrollHeight>panel.clientHeight)panel.scrollTo({top:0,behavior:"smooth"});
      else window.scrollTo({top:0,behavior:"smooth"});
    });
    return true;
  }
  // The scene image keeps its original story-advance action; Navi independently toggles reading layout.
  storySceneImage.addEventListener("click",advanceStoryScene);
  storySceneImage.addEventListener("keydown",event=>{
    if((event.key==="Enter" || event.key===" ") && advanceStoryScene()) event.preventDefault();
  });
  const storyReaderToggle=document.getElementById("storyReaderToggle");
  const STORY_READER_MODE_KEY="zeldaTravelerComfortReadingModeV1";
  const STORY_READING_SPEED_KEY="zeldaTravelerReadingSpeedV1";
  const STORY_READING_SPEEDS=[0.5,0.75,1,1.25,1.5,2];
  let storyReaderMode=0;
  let storyReadingParagraphs=[];
  let storyReadingIndex=0;
  let storyReadingPaused=false;
  let storyReadingSpeedIndex=2;
  let storyReadingTimer=0;
  let storyReadingStartedAt=0;
  let storyReadingDuration=0;
  let storyReadingRemaining=0;
  let storyReadingSource="";
  try{
    const saved=localStorage.getItem(STORY_READER_MODE_KEY);
    storyReaderMode=saved==="2"?2:saved==="1"?1:0;
    const savedSpeed=Number(localStorage.getItem(STORY_READING_SPEED_KEY));
    const foundSpeed=STORY_READING_SPEEDS.indexOf(savedSpeed);
    if(foundSpeed>=0)storyReadingSpeedIndex=foundSpeed;
  }catch(_){}
  function splitStoryReadingParagraphs(value){
    const raw=String(value||"").split(/\n\s*\n/).map(part=>part.replace(/\s+/g," ").trim()).filter(Boolean);
    const paragraphs=[];
    raw.forEach(part=>{
      if(part.length<=520){paragraphs.push(part);return;}
      const sentences=part.match(/[^.!?…]+[.!?…]+["»”']?\s*|[^.!?…]+$/g)||[part];
      let chunk="";
      sentences.forEach(sentence=>{
        const next=(chunk+" "+sentence.trim()).trim();
        if(chunk&&next.length>460){paragraphs.push(chunk);chunk=sentence.trim();}
        else chunk=next;
      });
      if(chunk)paragraphs.push(chunk);
    });
    return paragraphs.length?paragraphs:[""];
  }
  function storyReadingElements(){
    return {
      panel:document.getElementById("storyReadingPanel"),
      viewport:document.getElementById("storyReadingViewport"),
      paragraph:document.getElementById("storyReadingParagraph"),
      counter:document.getElementById("storyReadingCounter"),
      progress:document.getElementById("storyReadingProgressBar"),
      pause:document.getElementById("storyReadingPause"),
      speed:document.getElementById("storyReadingSpeed"),
      prev:document.getElementById("storyReadingPrev"),
      next:document.getElementById("storyReadingNext"),
      action:document.getElementById("storyReadingAction")
    };
  }
  function stopStoryReadingTimer(){
    if(storyReadingTimer)cancelAnimationFrame(storyReadingTimer);
    storyReadingTimer=0;
  }
  function updateStoryReadingControls(){
    const els=storyReadingElements();
    const total=Math.max(1,storyReadingParagraphs.length);
    if(els.counter)els.counter.textContent="Παράγραφος "+Math.min(total,storyReadingIndex+1)+"/"+total;
    if(els.speed)els.speed.textContent=String(STORY_READING_SPEEDS[storyReadingSpeedIndex]).replace(".",",")+"×";
    if(els.pause){
      els.pause.textContent=storyReadingPaused?"ΣΥΝΕΧΕΙΑ":"ΠΑΥΣΗ";
      els.pause.setAttribute("aria-pressed",storyReadingPaused?"true":"false");
    }
    if(els.prev)els.prev.disabled=storyReadingIndex<=0;
    if(els.next)els.next.disabled=storyReadingIndex>=storyReadingParagraphs.length-1;
  }
  function finishStoryReadingParagraph(){
    stopStoryReadingTimer();
    const els=storyReadingElements();
    if(els.progress)els.progress.style.width="100%";
    if(storyReadingIndex<storyReadingParagraphs.length-1){
      storyReadingIndex++;
      showStoryReadingParagraph(true);
      return;
    }
    storyReadingPaused=true;
    storyReadingRemaining=0;
    updateStoryReadingControls();
    document.getElementById("storyChoicesPanel")?.scrollIntoView({behavior:"smooth",block:"nearest"});
  }
  function runStoryReadingTimer(){
    stopStoryReadingTimer();
    if(storyReaderMode!==2||storyReadingPaused)return;
    const els=storyReadingElements();
    storyReadingStartedAt=performance.now();
    const startScroll=els.viewport?els.viewport.scrollTop:0;
    const maxScroll=els.viewport?Math.max(0,els.viewport.scrollHeight-els.viewport.clientHeight):0;
    const tick=now=>{
      if(storyReaderMode!==2||storyReadingPaused)return;
      const elapsed=now-storyReadingStartedAt;
      const ratio=storyReadingDuration>0?Math.min(1,elapsed/storyReadingDuration):1;
      storyReadingRemaining=Math.max(0,storyReadingDuration-elapsed);
      if(els.progress)els.progress.style.width=(ratio*100).toFixed(1)+"%";
      if(els.viewport&&maxScroll>0)els.viewport.scrollTop=startScroll+(maxScroll-startScroll)*ratio;
      if(ratio>=1){finishStoryReadingParagraph();return;}
      storyReadingTimer=requestAnimationFrame(tick);
    };
    storyReadingTimer=requestAnimationFrame(tick);
  }
  function showStoryReadingParagraph(autoplay=true){
    const els=storyReadingElements();
    if(!els.panel||!els.paragraph)return;
    const text=storyReadingParagraphs[storyReadingIndex]||"";
    els.paragraph.innerHTML=renderStoryEmphasis(text);
    if(els.viewport)els.viewport.scrollTop=0;
    if(els.progress)els.progress.style.width="0%";
    const words=Math.max(1,text.split(/\s+/).filter(Boolean).length);
    const reduced=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    storyReadingDuration=Math.max(4500,(words/2.15)*1000/STORY_READING_SPEEDS[storyReadingSpeedIndex]);
    storyReadingRemaining=storyReadingDuration;
    storyReadingPaused=!autoplay||!!reduced;
    updateStoryReadingControls();
    if(autoplay&&!reduced)runStoryReadingTimer();
  }
  function refreshStoryReadingParagraphs(value){
    const source=String(value||"");
    const changed=source!==storyReadingSource;
    storyReadingSource=source;
    storyReadingParagraphs=splitStoryReadingParagraphs(source);
    if(changed)storyReadingIndex=0;
    storyReadingIndex=Math.max(0,Math.min(storyReadingIndex,storyReadingParagraphs.length-1));
    const els=storyReadingElements();
    const bossAction=storyLine1.querySelector(".story-boss-action-wrap");
    if(storyReaderMode===2&&bossAction&&els.action)els.action.appendChild(bossAction);
    if(storyReaderMode===2)showStoryReadingParagraph(changed);
    else updateStoryReadingControls();
  }
  function setStoryReaderMode(mode,persist=true){
    storyReaderMode=[0,1,2].includes(Number(mode))?Number(mode):0;
    document.body.classList.toggle("reader-comfort-mode",storyReaderMode===1);
    document.body.classList.toggle("reader-reading-mode",storyReaderMode===2);
    const els=storyReadingElements();
    if(els.panel)els.panel.hidden=storyReaderMode!==2;
    storyLine1.hidden=storyReaderMode===2;
    if(storyReaderMode!==2){
      stopStoryReadingTimer();
      const bossAction=els.action?.querySelector(".story-boss-action-wrap");
      if(bossAction)storyLine1.appendChild(bossAction);
    }
    if(storyReaderToggle){
      const labels=[
        "Ενεργοποίηση άνετης ανάγνωσης",
        "Ενεργοποίηση ανάγνωσης παραγράφου με auto-scroll",
        "Επιστροφή στην αρχική εμφάνιση Χρονικού"
      ];
      storyReaderToggle.setAttribute("aria-pressed",storyReaderMode?"true":"false");
      storyReaderToggle.setAttribute("aria-label",labels[storyReaderMode]);
      storyReaderToggle.title=labels[storyReaderMode];
      storyReaderToggle.dataset.readerMode=String(storyReaderMode);
    }
    if(persist){
      try{localStorage.setItem(STORY_READER_MODE_KEY,String(storyReaderMode));}catch(_){}
    }
    if(storyReaderMode===2)showStoryReadingParagraph(true);
  }
  function setStoryReadingPaused(paused){
    if(storyReaderMode!==2)return;
    if(paused&&!storyReadingPaused){
      const elapsed=performance.now()-storyReadingStartedAt;
      storyReadingRemaining=Math.max(0,storyReadingDuration-elapsed);
      storyReadingPaused=true;
      stopStoryReadingTimer();
    }else if(!paused&&storyReadingPaused){
      if(storyReadingRemaining<=0){
        if(storyReadingIndex>=storyReadingParagraphs.length-1)storyReadingIndex=0;
        showStoryReadingParagraph(true);
        updateStoryReadingControls();
        return;
      }
      storyReadingPaused=false;
      storyReadingDuration=storyReadingRemaining;
      runStoryReadingTimer();
    }
    updateStoryReadingControls();
  }
  function changeStoryReadingSpeed(delta){
    const next=Math.max(0,Math.min(STORY_READING_SPEEDS.length-1,storyReadingSpeedIndex+delta));
    if(next===storyReadingSpeedIndex)return;
    const oldSpeed=STORY_READING_SPEEDS[storyReadingSpeedIndex];
    storyReadingSpeedIndex=next;
    try{localStorage.setItem(STORY_READING_SPEED_KEY,String(STORY_READING_SPEEDS[next]));}catch(_){}
    const ratio=oldSpeed/STORY_READING_SPEEDS[next];
    if(storyReadingPaused)storyReadingRemaining*=ratio;
    else{
      const elapsed=performance.now()-storyReadingStartedAt;
      storyReadingRemaining=Math.max(0,storyReadingDuration-elapsed)*ratio;
      storyReadingDuration=storyReadingRemaining;
      runStoryReadingTimer();
    }
    updateStoryReadingControls();
  }
  setStoryReaderMode(storyReaderMode,false);
  // Capture phase keeps Navi and reading controls tappable above Chronicle handlers.
  document.addEventListener("click",event=>{
    const toggle=event.target instanceof Element?event.target.closest("#storyReaderToggle"):null;
    if(toggle){
      event.preventDefault();event.stopPropagation();
      setStoryReaderMode((storyReaderMode+1)%3);
      return;
    }
    const control=event.target instanceof Element?event.target.closest("#storyReadingPrev,#storyReadingNext,#storyReadingSlower,#storyReadingFaster,#storyReadingPause,#storyReadingViewport"):null;
    if(!control||storyReaderMode!==2)return;
    event.preventDefault();event.stopPropagation();
    if(control.id==="storyReadingPrev"&&storyReadingIndex>0){storyReadingIndex--;showStoryReadingParagraph(true);}
    else if(control.id==="storyReadingNext"&&storyReadingIndex<storyReadingParagraphs.length-1){storyReadingIndex++;showStoryReadingParagraph(true);}
    else if(control.id==="storyReadingSlower")changeStoryReadingSpeed(-1);
    else if(control.id==="storyReadingFaster")changeStoryReadingSpeed(1);
    else setStoryReadingPaused(!storyReadingPaused);
  },true);
  document.addEventListener("keydown",event=>{
    const viewport=event.target instanceof Element?event.target.closest("#storyReadingViewport"):null;
    if(!viewport||storyReaderMode!==2||(event.key!=="Enter"&&event.key!==" "))return;
    event.preventDefault();setStoryReadingPaused(!storyReadingPaused);
  });
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden&&storyReaderMode===2&&!storyReadingPaused)setStoryReadingPaused(true);
  });
  const selectedBossItems=new Set();
  function bossBattleItemDefs(){
    const magicWeapons=["Fire Rod","Ice Rod","Cane of Somaria","Cane of Byrna"].filter(item=>hasUnlockedItem(item));
    const magicCost=Math.ceil(20/(hasUnlockedItem("Half Magic")?2:1));
    return [
      {id:"boomerang",label:hasUnlockedItem("Magical Boomerang")?"MAGICAL BOOMERANG":"BOOMERANG",small:"+"+(hasUnlockedItem("Magical Boomerang")?8:5)+"% νίκη · δεν καταναλώνεται",bonus:hasUnlockedItem("Magical Boomerang")?8:5,available:hasUnlockedItem("Boomerang")||hasUnlockedItem("Magical Boomerang"),img:"boomerang"},
      {id:"bomb",label:"ΒΟΜΒΑ",small:"×"+Number(battleState.bombs||0)+" · +8% νίκη · καταναλώνεται",bonus:8,available:Number(battleState.bombs||0)>0,img:"bombs"},
      {id:"arrow",label:"ΤΟΞΟ",small:"Βέλη ×"+Number(battleState.arrows||0)+" · +6% νίκη",bonus:6,available:hasUnlockedItem("Bow")&&Number(battleState.arrows||0)>0,img:"bow"},
      {id:"bee",label:"ΜΕΛΙΣΣΑΚΙ",small:"×"+Number(battleState.bees||0)+" · +8% νίκη · καταναλώνεται",bonus:8,available:Number(battleState.bees||0)>0,img:"bee"},
      {id:"goldenbee",label:"GOLDEN BEE",small:"×"+Number(battleState.goldenBees||0)+" · +15% νίκη · καταναλώνεται",bonus:15,available:Number(battleState.goldenBees||0)>0,img:"golden-bee"},
      {id:"magic",label:magicWeapons[0]?magicWeapons[0].toUpperCase():"ΜΑΓΙΚΟ ΟΠΛΟ",small:"Μαγεία "+Number(battleState.magicPower||0)+"/"+Number(battleState.maxMagic||100)+" · +10% νίκη",bonus:10,available:magicWeapons.length>0&&Number(battleState.magicPower||0)>=magicCost,img:"fire-rod",magicCost},
      {id:"fairy",label:"FAIRY",small:"×"+Number(battleState.fairies||0)+" · +5% νίκη · καταναλώνεται",bonus:0,available:Number(battleState.fairies||0)>0,img:"fairy"}
    ];
  }
  function pruneBossItemSelection(){
    const defs=bossBattleItemDefs();
    [...selectedBossItems].forEach(id=>{if(!defs.find(item=>item.id===id&&item.available))selectedBossItems.delete(id);});
    const fairyBox=document.getElementById("bossUseFairy");
    if(fairyBox)fairyBox.checked=selectedBossItems.has("fairy");
    return defs;
  }
  function renderBossItemTrays(){
    const defs=pruneBossItemSelection();
    document.querySelectorAll(".boss-item-tray").forEach(tray=>{
      tray.innerHTML=defs.filter(item=>item.available).map(item=>'<button type="button" class="battle-item-btn'+(selectedBossItems.has(item.id)?" is-selected":"")+'" data-boss-item="'+item.id+'" aria-pressed="'+String(selectedBossItems.has(item.id))+'"><img class="battle-item-img" src="./images/items/'+item.img+'.svg" alt="" loading="lazy"><span>'+escapeHtml(item.label)+'</span><small>'+escapeHtml(item.small)+'</small></button>').join("");
    });
  }
  function calculateBossProbability(boss, useFairy, selectedItems){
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
    // P1: sword/mail/shield/cape tiers have mechanical battle value.
    if(hasUnlockedItem("Golden Sword"))chance+=6;else if(hasUnlockedItem("Tempered Sword"))chance+=4;else if(hasUnlockedItem("Master Sword"))chance+=2;
    if(hasUnlockedItem("Red Mail"))chance+=4;else if(hasUnlockedItem("Blue Mail"))chance+=2;
    if(hasUnlockedItem("Mirror Shield"))chance+=2;else if(hasUnlockedItem("Red Shield"))chance+=1;
    if(hasUnlockedItem("Magic Cape"))chance+=2;
    if(useFairy && battleState.fairies>0) chance+=(rules.fairy_bonus_points_each||5);
    const selected=selectedItems||selectedBossItems;
    bossBattleItemDefs().forEach(item=>{if(item.available&&selected.has(item.id))chance+=item.bonus;});
    chance-=Number(window.ZeldaGameModes?.getProfile?.().bossWinPenalty||0);
    return Math.max(rules.minimum_probability||10,Math.min(rules.maximum_probability||95,Math.round(chance)));
  }

  // Only battle-usable items Link actually owns right now, with live quantities.
  function ownedBattleItemChips(boss){
    const chips=(boss?.helpful_items||[]).filter(item=>hasUnlockedItem(item.id)).map(item=>item.name);
    const add=(label,ok)=>{if(ok&&!chips.includes(label))chips.push(label);};
    add(hasUnlockedItem("Magical Boomerang")?"Magical Boomerang":"Boomerang",hasUnlockedItem("Boomerang")||hasUnlockedItem("Magical Boomerang"));
    add("Βόμβες ×"+Number(battleState.bombs||0),Number(battleState.bombs||0)>0);
    add("Βέλη ×"+Number(battleState.arrows||0),hasUnlockedItem("Bow")&&Number(battleState.arrows||0)>0);
    add("Μελισσάκι ×"+Number(battleState.bees||0),Number(battleState.bees||0)>0);
    add("Golden Bee ×"+Number(battleState.goldenBees||0),Number(battleState.goldenBees||0)>0);
    ["Fire Rod","Ice Rod","Cane of Somaria","Cane of Byrna"].forEach(item=>add(item+" · μαγεία "+Number(battleState.magicPower||0)+"/"+Number(battleState.maxMagic||100),hasUnlockedItem(item)));
    add("🧚 Fairy ×"+Number(battleState.fairies||0),Number(battleState.fairies||0)>0);
    return chips;
  }


  // Βίντεο αρχηγού (5-7s, κάθετο fullscreen, ήχος όπως στο λογότυπο):
  // παίζει μία φορά πριν ανοίξει η κανονική κάρτα μάχης. Tap-skip,
  // μαύρο cover, fallback χωρίς καθυστέρηση — ποτέ δεν μπλοκάρει μάχη/save.
  const BOSS_VIDEO_FILES={
    armos_knights:"armos-knights",
    lanmolas:"lanmolas",
    moldorm:"moldorm",
    agahnim_1:"agahnim-1",
    helmasaur_king:"helmasaur-king",
    arrghus:"arrghus",
    mothula:"mothula",
    blind:"blind",
    kholdstare:"kholdstare",
    vitreous:"vitreous",
    trinexx:"trinexx",
    agahnim_2:"agahnim-2",
    ball_chain_trooper:"ball-chain-trooper",
    ganon:"ganon"
  };
  let bossVideoPlaying=false;
  function playBossVideoThen(boss,done){
    if(bossVideoPlaying){done();return;}
    bossVideoPlaying=true;
    const slug=BOSS_VIDEO_FILES[boss&&boss.id];
    const screen=document.getElementById("bossVideoScreen");
    const video=document.getElementById("bossVideo");
    const soundBtn=document.getElementById("bossVideoSound");
    let finished=false;
    const finish=()=>{if(finished)return;finished=true;bossVideoPlaying=false;
      if(video){try{video.pause();}catch(e){} video.removeAttribute("src"); try{video.load();}catch(e){}}
      if(screen){screen.hidden=true;screen.classList.remove("boss-video-playing","boss-video-muted");}
      done();};
    if(!slug||!screen||!video){finish();return;}
    if(screen.parentElement!==document.body)document.body.appendChild(screen);
    const reduced=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const saveData=!!(navigator.connection&&navigator.connection.saveData);
    const canPlayMp4=!!(video.canPlayType&&video.canPlayType('video/mp4; codecs="avc1.640028"'));
    if(reduced||saveData||!canPlayMp4){finish();return;}
    screen.hidden=false;
    screen.classList.remove("boss-video-playing","boss-video-muted");
    screen.onclick=finish;
    if(soundBtn){
      soundBtn.onclick=(event)=>{event.stopPropagation();video.muted=false;video.volume=1;screen.classList.remove("boss-video-muted");};
    }
    video.onplaying=()=>screen.classList.add("boss-video-playing");
    video.onended=finish;
    video.onerror=finish;
    const parts=["./assets/boss-"+slug+"-video.txt?v="+'20261227-chronicle-reading',
                 "./assets/boss-"+slug+"-video-2.txt?v="+'20261227-chronicle-reading'];
    Promise.all(parts.map(url=>fetch(url,{credentials:"omit"}).then(res=>{
      if(!res.ok)throw new Error("boss video "+res.status);return res.text();
    }))).then(texts=>{
      if(finished)return;
      const binary=atob(texts.join("").replace(/\s+/g,""));
      const bytes=new Uint8Array(binary.length);
      for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
      const objectUrl=URL.createObjectURL(new Blob([bytes],{type:"video/mp4"}));
      video.src=objectUrl;
      window.setTimeout(()=>{URL.revokeObjectURL(objectUrl);finish();},9000);
      const tryPlay=(withSound)=>{
        if(finished)return;
        video.muted=!withSound;
        if(withSound)video.volume=1;
        let played;try{played=video.play();}catch(e){played=null;}
        if(played&&played.then){
          played.then(()=>{if(!withSound&&!finished)screen.classList.add("boss-video-muted");})
            .catch(()=>{if(withSound&&!finished){tryPlay(false);return;}finish();});
        }else if(!withSound){screen.classList.add("boss-video-muted");}
      };
      tryPlay(true);
    }).catch(finish);
  }

  function renderBossPanel(){
    const panel=document.getElementById("bossPanel");
    if(panel&&panel.parentElement!==document.body)document.body.appendChild(panel);
    if(!QUESTS.length || !BATTLE_DATA.bosses.length){panel.hidden=true;return;}
    const quest=QUESTS[activeQuestIndex];
    const currentScene=STORY_SCENES.filter(s=>s.chapter===quest.chapter)[storySceneIndex];
    if(!currentScene || !currentScene.boss_encounter){panel.hidden=true;return;}
    const encounterIds=Array.isArray(currentScene.boss_ids)&&currentScene.boss_ids.length?currentScene.boss_ids:(currentScene.boss_id?[currentScene.boss_id]:[]);
    const defeatedBossIds=battleState.defeatedBosses||[];
    const boss=encounterIds.map(id=>(BATTLE_DATA.bosses||[]).find(b=>b.id===id)).find(b=>b&&!defeatedBossIds.includes(b.id)) || (!encounterIds.length?bossForChapter(quest.chapter):null);
    if(!boss){
      activeBoss=null;
      panel.classList.add("is-complete");
      panel.hidden=!document.getElementById("tab-missions")?.classList.contains("active");
      const art=document.getElementById("bossArt");
      const bossImg=document.getElementById("bossImage");
      if(art){art.hidden=true;art.style.display="none";}
      if(bossImg){bossImg.hidden=true;bossImg.removeAttribute("src");}
      const fightButton=document.getElementById("bossFightBtn");
      if(fightButton){fightButton.disabled=true;fightButton.textContent="ΟΛΟΚΛΗΡΩΘΗΚΕ";}
      const prepareButton=document.getElementById("bossPrepareBtn");
      if(prepareButton)prepareButton.textContent="ΣΥΝΕΧΕΙΑ";
      const message=document.getElementById("bossMessage");
      if(message){message.dataset.result="win";message.textContent="ΝΙΚΗ! Όλες οι αναμετρήσεις αυτού του κεφαλαίου ολοκληρώθηκαν. Μπορείς να συνεχίσεις την ιστορία.";message.classList.add("visible");}
      return;
    }
    activeBoss=boss;
    panel.classList.remove("is-complete");
    panel.hidden=panel.dataset.dismissedFor===boss.id||!document.getElementById("tab-missions")?.classList.contains("active");
    const bossImg=document.getElementById("bossImage");
    const art=document.getElementById("bossArt");
    art.hidden=false;
    art.style.display="";
    document.getElementById("bossArtFallback").textContent="ΑΡΧΗΓΟΣ · ΣΤΙΓΜΙΟΤΥΠΟ ΕΚΚΡΕΜΕΙ";
    bossImg.hidden=true;
    bossImg.onerror=()=>{bossImg.hidden=true;art.hidden=false;art.style.display="";art.classList.remove("has-image");};
    bossImg.onload=()=>{art.hidden=false;art.style.display="";bossImg.hidden=false;art.classList.add("has-image");};
    bossImg.src=boss.image.replace("../","./");
    document.getElementById("bossCurrentHearts").value=battleState.hearts;
    document.getElementById("bossFairyCount").textContent=battleState.fairies;
    document.getElementById("bossFairySummary").textContent=battleState.fairies;
    const bossHeartsHtml=window.ZeldaBattleHistory.battleHeartsHtml(battleState.hearts,battleState.maxHearts);
    document.getElementById("bossHeartSummary").textContent=battleState.hearts+" / "+battleState.maxHearts;
    const bossHeartsEl=document.getElementById("bossHearts");if(bossHeartsEl)bossHeartsEl.innerHTML=bossHeartsHtml;
    const checklist=document.getElementById("bossItemChecklist");
    checklist.innerHTML=(boss.helpful_items||[]).map(item=>{
      const checked=hasUnlockedItem(item.id);
      return '<label class="boss-check"><input type="checkbox" disabled data-boss-item="'+escapeHtml(item.id)+'" '+(checked?'checked':'')+' /> <span>'+escapeHtml(item.name)+(item.penalty>0?' (−'+item.penalty+'%)':'')+(item.required?' · ΑΠΑΙΤΕΙΤΑΙ':'')+'</span></label>';
    }).join("");
    const missing=(boss.helpful_items||[]).filter(i=>!hasUnlockedItem(i.id));
    const missingRequired=missing.filter(i=>i.required);
    document.getElementById("bossItemSummary").textContent=(boss.helpful_items||[]).filter(i=>hasUnlockedItem(i.id)).length+" / "+(boss.helpful_items||[]).length;
    renderBossItemTrays();
    const useFairy=selectedBossItems.has("fairy") && battleState.fairies>0;
    const chance=calculateBossProbability(boss,useFairy);
    ["bossFairyItemBtn","bossPopupFairyBtn"].forEach(id=>{const b=document.getElementById(id);if(b){b.disabled=battleState.fairies<1;b.hidden=battleState.fairies<1;b.classList.toggle("is-selected",useFairy);b.setAttribute("aria-pressed",String(useFairy));const s=b.querySelector("small");if(s)s.textContent="×"+Number(battleState.fairies||0)+" · +5% νίκη · καταναλώνεται";}});
    const panelChips=document.getElementById("bossBattleItemChips");if(panelChips)panelChips.innerHTML=ownedBattleItemChips(boss).map(name=>'<span class="battle-item-chip">'+escapeHtml(name)+'</span>').join("")||'<span class="battle-item-chip">Βασικός εξοπλισμός</span>';
    const popupChanceEl=document.getElementById("bossPopupChance");if(popupChanceEl&&document.getElementById("bossEncounterPopup")?.open)popupChanceEl.textContent=chance+"%";
    document.getElementById("bossProbability").textContent=chance+"%";
    document.getElementById("bossProbabilityFill").style.width=chance+"%";
    const early=(battleState.defeatedBosses||[]).length < (BATTLE_DATA.rules.intro_bosses_count||2);
    document.getElementById("bossDifficultyNote").textContent=early
      ? "Αρχική περίοδος: οι πρώτες δύο νίκες αρχηγών έχουν ίδια βασική δυσκολία για όλους. Οι ελλείψεις προαιρετικού εξοπλισμού δεν επιβάλλουν ποινή."
      : "Η πιθανότητα υπολογίζεται από τις καρδιές που διαθέτεις και τις προαιρετικές ενισχύσεις που λείπουν. Τα απαραίτητα αντικείμενα του αυθεντικού μηχανισμού δεν αντικαθίστανται από ποσοστά.";
    const target=getSceneStepTarget(currentScene);
    const stepsReady=storySceneSteps>=target;
    const pendingTravelBattle=!!worldTravelState?.pendingEncounter&&!worldTravelState.pendingEncounter.resolved;
    const deathLostToday=isDeathLostDay(zeldaLocalDate());
    const coveredReady=(deathLostToday||!!worldTravelState?.recovery)&&coveredStoryDayDecision(currentScene).covered;
    const canFight=stepsReady&&missingRequired.length===0&&!pendingTravelBattle&&(!worldTravelState?.recovery||coveredReady)&&(!deathLostToday||coveredReady);
    const fightButton=document.getElementById("bossFightBtn");
    fightButton.disabled=!canFight;
    fightButton.textContent=canFight?"ΕΠΙΘΕΣΗ":"ΑΠΑΙΤΕΙΤΑΙ ΠΡΟΕΤΟΙΜΑΣΙΑ";
    const prepareButton=document.getElementById("bossPrepareBtn");
    if(prepareButton)prepareButton.textContent="ΠΡΟΕΤΟΙΜΑΣΙΑ";
    const message=document.getElementById("bossMessage");
    if(!canFight){
      const reason=pendingTravelBattle
        ? "Υπάρχει ανοιχτή μάχη διαδρομής με "+(worldTravelState.pendingEncounter.name||"εχθρό")+". Πάτα «⚔ Μάχη — πάτα για άνοιγμα» και ολοκλήρωσέ την πρώτα· μετά ανοίγει η αναμέτρηση με τον αρχηγό."
        : deathLostToday&&!coveredReady
          ? "Ο Link αναρρώνει στο σπίτι του μετά την ήττα. Η αναμέτρηση ανοίγει όταν καλυφθούν ο στόχος ημέρας και η επιστροφή, ή αύριο."
          : worldTravelState?.recovery&&!coveredReady
            ? "Πρέπει πρώτα να ολοκληρώσεις τη διαδρομή επιστροφής των 100 βημάτων προς "+worldTravelState.recovery.destination+"."
            : missingRequired.length
              ? "Λείπει απαραίτητος εξοπλισμός: "+missingRequired.map(item=>item.name).join(" · ")+". Ολοκλήρωσε πρώτα την αντίστοιχη αποστολή."
              : "Απομένουν "+Math.max(0,target-storySceneSteps)+" βήματα προσέγγισης πριν ανοίξει η μάχη.";
      message.textContent=reason;
      message.classList.add("visible");
    } else {
      message.classList.remove("visible");
    }
    // Boss encounter pop-up (style01 boss card): shown once per boss per
    // session when the fight is ready; closing keeps all progress.
    const popup=document.getElementById("bossEncounterPopup");
    const missionsActive=!!document.getElementById("tab-missions")?.classList.contains("active");
    const travelBattleOpen=!!document.getElementById("travelEncounterCard")?.open;
    // Where a boss video exists it always plays first, then the battle
    // card: Chronicle popup and Missions panel alike. Tap-skip inside
    // playBossVideoThen; attack is clickable only on the card after it.
    if(missionsActive&&canFight&&!travelBattleOpen&&BOSS_VIDEO_FILES[boss.id]&&panel.dataset.missionsVideoFor!==boss.id&&panel.dataset.dismissedFor!==boss.id){
      panel.dataset.missionsVideoFor=boss.id;
      panel.hidden=true;
      playBossVideoThen(boss,()=>renderBossPanel());
    }
    if(popup&&canFight&&!missionsActive&&!travelBattleOpen){
      // Refresh hearts/items/quantities on every render, not only first open,
      // so the popup always shows what Link has at that moment.
      document.getElementById("bossPopupTitle").textContent="ΠΡΙΝ ΑΠΟ ΤΗΝ ΑΝΑΜΕΤΡΗΣΗ";
      if(popup.dataset.bossId!==boss.id){
        popup.dataset.bossId=boss.id;
        const pimg=document.getElementById("bossPopupImage");
        pimg.alt="";pimg.onerror=()=>{pimg.hidden=true;};pimg.hidden=false;
        pimg.src=boss.image.replace("../","./");
      }
      document.getElementById("bossPopupChance").textContent=chance+"%";
      const bh=document.getElementById("bossPopupHearts");const bcur=Math.max(0,Math.min(20,Number(battleState.hearts)||0));const bmax=Math.max(bcur,Math.min(20,Number(battleState.maxHearts)||bcur));bh.innerHTML=window.ZeldaBattleHistory.battleHeartsHtml(bcur,bmax);
      const chips=document.getElementById("bossPopupItemChips");if(chips)chips.innerHTML=ownedBattleItemChips(boss).map(name=>'<span class="battle-item-chip">'+escapeHtml(name)+'</span>').join("");
      document.getElementById("bossPopupFairies").textContent=battleState.fairies;
      document.getElementById("bossPopupRupees").textContent="🪙 "+Number(battleState.rupees||0);
      document.getElementById("bossPopupItems").textContent=ownedBattleItemChips(boss).join(" · ")||"Βασικός εξοπλισμός";
      document.getElementById("bossPopupText").textContent="Έφτασες στην αναμέτρηση. Πάτα ΕΠΙΘΕΣΗ εδώ για μάχη τώρα ή προετοιμασία πρώτα — το κλείσιμο δεν χάνει πρόοδο.";
      const popupFight=document.getElementById("bossPopupFightBtn");if(popupFight&&!popup.open){popupFight.disabled=false;popupFight.textContent="ΕΠΙΘΕΣΗ (Έτοιμος!)";}
      const chronicleInlineBoss=currentScene.section_number==="1.6"&&!!document.getElementById("tab-chronicle")?.classList.contains("active");
      if(!chronicleInlineBoss&&popup.dataset.shownFor!==boss.id&&!popup.open){
        popup.dataset.shownFor=boss.id;
        playBossVideoThen(boss,()=>{try{if(!popup.open)popup.showModal();}catch(e){}});
      }
    }
    document.getElementById("bossFairyMinus").disabled=true;
    document.getElementById("bossFairyPlus").disabled=true;
  }
  function refreshBossChance(){
    if(activeBoss) renderBossPanel();
  }

  // Hearts and fairies are earned in the adventure; the boss panel only
  // displays them (no free +/- editing that would bypass progression).
  document.getElementById("bossUseFairy").addEventListener("change",renderBossPanel);
  ["bossFairyItemBtn","bossPopupFairyBtn"].forEach(id=>document.getElementById(id)?.addEventListener("click",()=>{const box=document.getElementById("bossUseFairy");box.checked=!box.checked;renderBossPanel();}));
  // Boss dialog markup sits after the script tags in index.html, so direct
  // getElementById handlers at parse time found null and ΕΠΙΘΕΣΗ never fired.
  // Delegated handlers work regardless of markup/script order.
  document.addEventListener("click",event=>{
    const itemButton=event.target instanceof Element?event.target.closest("[data-boss-item]"):null;
    if(!itemButton)return;
    const id=itemButton.dataset.bossItem;
    if(selectedBossItems.has(id))selectedBossItems.delete(id);else selectedBossItems.add(id);
    renderBossPanel();
  });
  document.addEventListener("click",event=>{
    const target=event.target instanceof Element?event.target:null;
    if(!target)return;
    const chronicleBossButton=target.closest("[data-open-chronicle-boss]");
    if(chronicleBossButton){
      event.preventDefault();
      event.stopPropagation();
      renderBossPanel();
      const popup=document.getElementById("bossEncounterPopup");
      if(!popup||!activeBoss)return;
      const openPopup=()=>{try{if(!popup.open)popup.showModal();}catch(e){}};
      if(popup.dataset.shownFor!==activeBoss.id){
        popup.dataset.shownFor=activeBoss.id;
        playBossVideoThen(activeBoss,openPopup);
      }else openPopup();
      return;
    }
    if(target.closest("#bossPopupFightBtn")){fightBoss("popup");return;}
    if(target.closest("#bossPopupCloseBtn,#bossPopupPrepBtn"))document.getElementById("bossEncounterPopup")?.close();
  },true);
  // Boss equipment is read-only here. Items are earned through completed story or side quests.
  document.getElementById("bossPrepareBtn").addEventListener("click",()=>{
    const panel=document.getElementById("bossPanel");
    if(panel?.classList.contains("is-complete")){
      panel.hidden=true;
      document.querySelector('[data-tab="chronicle"]')?.click();
      renderStoryScene();
      return;
    }
    battleState.deferred=true;saveBattleState();
    if(activeBoss&&panel){panel.dataset.dismissedFor=activeBoss.id;panel.hidden=true;}
    const message=document.getElementById("bossMessage");
    message.textContent="Η αναμέτρηση αναβλήθηκε. Μπορείς να συνεχίσεις την εξερεύνηση, να αναζητήσεις καρδιές και αντικείμενα και να επιστρέψεις όταν είσαι έτοιμος.";
    message.classList.add("visible");
    document.querySelector('[data-tab="missions"]').click();
  });
  let bossFightInProgress=false;
  async function fightBoss(source){
    if(bossFightInProgress)return false;
    bossFightInProgress=true;
    const heartsBeforeAnim=Math.max(0,Math.floor(Number(battleState.hearts)||0));
    const maxHeartsAnim=Math.max(heartsBeforeAnim,Math.floor(Number(battleState.maxHearts)||heartsBeforeAnim));
    const usedItemsAnim=[...selectedBossItems];
    try{
      const won=fightBossInner(source);
      if(won!==undefined&&window.ZeldaBattleAnimation){
        const popup=document.getElementById("bossEncounterPopup");
        const panel=document.getElementById("bossPanel");
        const root=(source==="popup"&&popup&&popup.open)?popup:panel;
        if(root&&!root.hidden){
          await window.ZeldaBattleAnimation.play({
            root,
            enemyEl:root===popup?document.getElementById("bossPopupImage"):document.getElementById("bossImage"),
            linkEl:root.querySelector(".battle-link-img"),
            heartsEl:root===popup?document.getElementById("bossPopupHearts"):document.getElementById("bossHearts"),
            items:usedItemsAnim.map(type=>({type,count:1})),
            won:!!won,
            fairyHeals:false,
            heartsBefore:heartsBeforeAnim,
            heartsAfter:Math.max(0,Math.floor(Number(battleState.hearts)||0)),
            maxHearts:maxHeartsAnim
          }).catch(()=>false);
          renderBossPanel();
        }
      }
      return won;
    }finally{bossFightInProgress=false;}
  }
  function fightBossInner(source){
    const popup=document.getElementById("bossEncounterPopup");
    const popupText=document.getElementById("bossPopupText");
    const popupFight=document.getElementById("bossPopupFightBtn");
    if(!activeBoss) return;
    const foughtBoss=activeBoss;
    const quest=QUESTS[activeQuestIndex];
    if(!quest){renderBossPanel();return;}
    const currentScene=STORY_SCENES.filter(scene=>Number(scene.chapter)===Number(quest.chapter))[storySceneIndex];
    if(!currentScene||Number(currentScene.chapter)!==Number(foughtBoss.chapter)||currentScene.boss_encounter!==true){
      renderBossPanel();
      return;
    }
    const sceneBossIds=Array.isArray(currentScene.boss_ids)&&currentScene.boss_ids.length?currentScene.boss_ids:(currentScene.boss_id?[currentScene.boss_id]:[]);
    if(!sceneBossIds.includes(foughtBoss.id)||(Array.isArray(battleState.defeatedBosses)&&battleState.defeatedBosses.includes(foughtBoss.id))){
      renderBossPanel();
      return;
    }
    // ΕΠΙΘΕΣΗ is the explicit action that may apply a covered goal+return
    // after death/recovery; rendering the boss panel must not do it alone.
    applyCoveredStoryDay(currentScene);
    const target=getSceneStepTarget(currentScene);
    const missingRequired=(foughtBoss.helpful_items||[]).filter(item=>item.required&&!hasUnlockedItem(item.id));
    if(storySceneSteps<target||missingRequired.length||worldTravelState?.recovery||isDeathLostDay(zeldaLocalDate())||(worldTravelState?.pendingEncounter&&!worldTravelState.pendingEncounter.resolved)){
      renderBossPanel();
      const blockedMessage=document.getElementById("bossMessage")?.textContent||"Η αναμέτρηση δεν είναι ακόμη διαθέσιμη.";
      if(popupText&&popup?.open)popupText.textContent=blockedMessage;
      return;
    }
    pruneBossItemSelection();
    const usedItems=[...selectedBossItems];
    const useFairy=usedItems.includes("fairy") && battleState.fairies>0;
    const chance=calculateBossProbability(foughtBoss,useFairy,new Set(usedItems));
    if(usedItems.includes("bomb"))battleState.bombs=Math.max(0,Number(battleState.bombs||0)-1);
    if(usedItems.includes("arrow"))battleState.arrows=Math.max(0,Number(battleState.arrows||0)-1);
    if(usedItems.includes("bee"))battleState.bees=Math.max(0,Number(battleState.bees||0)-1);
    if(usedItems.includes("goldenbee"))battleState.goldenBees=Math.max(0,Number(battleState.goldenBees||0)-1);
    if(usedItems.includes("magic"))battleState.magicPower=Math.max(0,Number(battleState.magicPower||0)-Math.ceil(20/(hasUnlockedItem("Half Magic")?2:1)));
    if(useFairy){
      battleState.fairies=Math.max(0,battleState.fairies-1);
      battleState.usedFairies=(battleState.usedFairies||0)+1;
    }
    selectedBossItems.clear();
    document.getElementById("bossUseFairy").checked=false;
    const heartsBefore=Math.max(0,Math.floor(Number(battleState.hearts)||0));
    const maxHearts=Math.max(heartsBefore,Math.floor(Number(battleState.maxHearts)||heartsBefore));
    const won=Math.random()*100<chance;
    worldTravelState.encounterHistory=Array.isArray(worldTravelState.encounterHistory)?worldTravelState.encounterHistory:[];
    const battleEntry=window.ZeldaBattleHistory.recordBattleHistory(worldTravelState.encounterHistory,{battleId:window.ZeldaBattleHistory.createBattleId("boss"),date:typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10),type:"boss",enemyId:foughtBoss.id,name:foughtBoss.name,action:"fight",result:won?"win":"loss",chance,damage:0,heartsBefore,heartsAfter:heartsBefore,maxHearts,wentHome:!won,origin:currentAdventureLocation||"",destination:currentAdventureLocation||"",usedItems,resultText:""});
    const message=document.getElementById("bossMessage");
    if(won){
      if(!battleState.defeatedBosses.includes(foughtBoss.id)) battleState.defeatedBosses.push(foughtBoss.id);
      const bossEventId=foughtBoss.id==="agahnim_1"?"agahnim_first_defeated":"boss_"+String(foughtBoss.id).replace(/^boss_/,"")+"_defeated";
      completedStoryEvents.add(bossEventId);
      localStorage.setItem("zeldaTravelerCompletedStoryEvents",JSON.stringify([...completedStoryEvents]));
      battleState.retryFromHome=false;
      delete battleState.retryBossId;
      delete battleState.retryChapter;
      if(foughtBoss.id==="ball_chain_trooper"){
        currentAdventureLocation="Sanctuary";
        localStorage.setItem("zeldaTravelerCurrentLocation",currentAdventureLocation);
        if(worldTravelState?.isFreeRoam){
          worldTravelState.location="Sanctuary";
          localStorage.setItem("zeldaTravelerWorldTravelV1",JSON.stringify(worldTravelState));
        }
      }
      if(battleEntry)battleEntry.resultText="ΝΙΚΗ! Ο Link νίκησε τον "+foughtBoss.name+". Πάτησε την εικόνα της ιστορίας για να συνεχίσεις.";
      saveBattleState();
      queueGameStateSave();
      message.dataset.result="win";message.textContent="ΝΙΚΗ! Ο Link νίκησε τον "+foughtBoss.name+". Πάτησε την εικόνα της ιστορίας για να συνεχίσεις.";
      if(battleEntry)battleEntry.resultText=message.textContent;
      message.classList.add("visible");
      renderStoryScene();
      renderBossPanel();
      renderInventory();
    }else{
      battleState.retryFromHome=true;
      const modePenalty=window.ZeldaGameModes?.applyDeathPenalty?.()||"";
      const deathLostDate=registerDeathDayLoss();
      battleState.retryBossId=foughtBoss.id;
      battleState.retryChapter=foughtBoss.chapter;
      // The failed encounter sends Link home. The boss approach must be earned again;
      // earlier completed quests, items and heart upgrades remain intact.
      storySceneSteps=0;
      const bossReturnCost=window.ZeldaWorldTravel?.returnCost?.(currentAdventureLocation)||1000;
      currentAdventureLocation="Link's House";
      localStorage.setItem("zeldaTravelerCurrentLocation",currentAdventureLocation);
      localStorage.setItem("zeldaTravelerStorySceneSteps","0");
      const retryScene=STORY_SCENES.find(scene=>scene.chapter===foughtBoss.chapter&&(scene.boss_id===foughtBoss.id||(scene.boss_ids||[]).includes(foughtBoss.id)));
      const retryTarget=getSceneStepTarget(retryScene);
      if(battleEntry)battleEntry.resultText="ΗΤΤΑ. Ο Link επέστρεψε στο σπίτι του και χάνει μία ημέρα παιχνιδιού ("+deathLostDate+"). Οι προηγούμενες αποστολές, τα αντικείμενα και η πρόοδος διατηρούνται. "+(modePenalty?modePenalty+" ":"")+"Έχασες "+bossReturnCost.toLocaleString("el-GR")+" βήματα για την επιστροφή σου λόγω ήττας. Για νέα προσπάθεια πρέπει να συγκεντρώσει ξανά "+retryTarget.toLocaleString("el-GR")+" βήματα προσέγγισης.";
      saveBattleState();
      queueGameStateSave();
      renderStoryScene();
      renderBossPanel();
      message.dataset.result="loss";message.textContent="ΗΤΤΑ. Ο Link επέστρεψε στο σπίτι του και χάνει μία ημέρα παιχνιδιού ("+deathLostDate+"). Οι προηγούμενες αποστολές, τα αντικείμενα και η πρόοδος διατηρούνται. "+(modePenalty?modePenalty+" ":"")+"Έχασες "+bossReturnCost.toLocaleString("el-GR")+" βήματα για την επιστροφή σου λόγω ήττας. Για νέα προσπάθεια πρέπει να συγκεντρώσει ξανά "+retryTarget.toLocaleString("el-GR")+" βήματα προσέγγισης.";
      if(battleEntry)battleEntry.resultText=message.textContent;
      message.classList.add("visible");
    }
    if(source==="popup"&&popup){
      if(popupText)popupText.textContent=message.textContent;
      if(popupFight){popupFight.disabled=true;popupFight.textContent=won?"ΝΙΚΗ":"ΗΤΤΑ";}
      const prep=document.getElementById("bossPopupPrepBtn");if(prep)prep.textContent="ΣΥΝΕΧΕΙΑ";
      if(!popup.open){try{popup.showModal();}catch(e){popup.setAttribute("open","");}}
    }
    return won;
  }
  document.getElementById("bossFightBtn").addEventListener("click",()=>fightBoss("panel"));
  // Keep the source book untouched, but omit game-stat explanations from the
  // player-facing story. Pickups and rewards remain available in the inventory.
  function cleanStoryHeading(sourceTitle){
    let title=String(sourceTitle||"").trim().replace(/^Ενότητα\s+\d+\.\d+:\s*/i,"").replace(/\d+\.\d+\s*$/,"").trim();
    title=title
      .replace(/^Τα\s+\d+\s+Βήματα\s+για\s+το\s+Αντικείμενο\s*\((.+)\)$/i,"$1")
      .replace(/^Τα\s+\d+\s+Βήματα\s+για\s+το\s+Μεγάλο\s+Κλειδί$/i,"Το Μεγάλο Κλειδί")
      .replace(/^Τα\s+\d+\s+Βήματα\s+στη\s+Βροχή/i,"Η Βροχή")
      .replace(/^Τα\s+\d+\s+Βήματα\s+στις\s+/i,"Οι ")
      .replace(/^Τα\s+\d+\s+Βήματα\s+στα\s+/i,"Τα ")
      .replace(/^Τα\s+\d+\s+Βήματα\s+στην\s+/i,"Η ")
      .replace(/^Τα\s+\d+\s+Βήματα\s+στον\s+/i,"Η Διαδρομή στον ")
      .replace(/^Τα\s+\d+\s+Βήματα\s+στο\s+/i,"Η Διαδρομή στο ")
      .replace(/^Τα\s+\d+\s+Βήματα\s+προς\s+/i,"Η Πορεία προς ")
      .replace(/^Τα\s+\d+\s+Βήματα\s+της\s+Δοκιμασίας/i,"Η Δοκιμασία")
      .replace(/^Τα\s+\d+\s+Βήματα\s+της\s+Επιστροφής/i,"Η Επιστροφή")
      .replace(/\s*&\s*/g," · ")
      .replace(/\s+/g," ")
      .trim();
    return title;
  }

  function cleanStoryNarrative(sourceText){
    const gameHeart = /(?:\b(?:\d+|τρεις|τέσσερις|πέντε|έξι|επτά|οκτώ|εννέα|δέκα|έντεκα|δώδεκα|δεκατρείς|δεκατέσσερις)\s+)?καρδι(?:ές|ών)(?:\s+αντοχής)?|καρδιά\s+αντοχής|καρδιά[^,.!?]{0,55}(?:αντοχής|αναπλήρω|γέμισε|αύξησε|εμφανίστηκε|κρυμμέν)|heart\s+container|heart\s+piece/i;
    const puzzleObject = /γρίφ|διακόπτ|μοχλ|πλάκ(?:α|ες)\s+πίεσης|στάθμη\s+του\s+νερού|δάδ(?:α|ες)|κρυστάλλιν(?:ο|ους|η|α)\s+(?:διακόπτ|μπλοκ)|σύμβολ(?:ο|α)|πλατφόρμ|μαγικά\s+μπλοκ|μπλοκ\s+πίεσης|ράγες|υδάτιν(?:η|ο)\s+στάθμη/i;
    const puzzleAction = /(?:πρέπει|έπρεπε|χρειάζεται|χρειαζόταν|χρησιμοποίησ|έλυσ|λύσε|πάτησ|χτύπησ|ενεργοποι|τοποθέτησ|σπρώξ|τράβηξ|ανάψ|σβήσ|ρύθμισ|μετέφερε|άγγιξ|έριξ|άλλαξ|μετακίνησ)/i;
    const battleAction = /(?:μάχη|εχθρ|φρουρ|αρχηγ|επιθε|επίθεσ|σπαθ|βέλ|βόμβ|αντεπιθ|πολεμ|χτύπησε|απέκρουσ|νίκησ|νυχτερίδ|τέρας|ορμούσ|κυνηγ|πετούσ|εκτόξευ|οκτορόκ|σκελετ|ιππότ|μάγους|φάντασ)/i;
    return String(sourceText||"")
      .split(/\n\s*\n+/)
      .map(paragraph=>paragraph
      .split(/(?<=[.!?])(?=\s|$)/)
      .map(part=>{
        let sentence=part.trim();
        if(!sentence) return "";
        // Remove step counters while retaining the surrounding action when it is a real encounter.
        sentence=sentence
          .replace(/(?:με\s+)?τα\s+(?:τελευταία\s+)?(?:\d+|[\p{L}]+(?:\s+[\p{L}]+){0,2})\s+βήματα(?:\s+(?:της|του|προς|στη|στην|στο|για)[^,;.!?]*)?/giu,"")
          .replace(/(?:στα\s+)?(?:(?:πρώτα|τελευταία|επόμενα)\s+)?(?:\d+|[\p{L}]+(?:\s+[\p{L}]+){0,2})\s+βήματα/giu,"")
          .replace(/μετρώντας\s+κάθε\s+βήμα/giu,"προχωρώντας προσεκτικά")
          .replace(/κάθε\s+βήμα\s+απαιτούσε\s+προσοχή/giu,"η πορεία απαιτούσε προσοχή")
          .replace(/χωρίς\s+να\s+χάσει\s+(?:καμία|ούτε\s+μία)\s+από\s+τις\s+καρδιές\s+του/giu,"")
          .replace(/(?:με|έχοντας|και)\s+(?:μόνο\s+)?(?:\d+|τρεις|τέσσερις|πέντε|έξι|επτά|οκτώ|εννέα|δέκα|έντεκα|δώδεκα|δεκατρείς|δεκατέσσερις)\s+(?:γεμάτες\s+)?καρδι(?:ές|ών)(?:\s+αντοχής)?(?:\s+στο\s+στήθος\s+του|\s+του)?/giu,"")
          .replace(/(?:οι\s+)?(?:γεμάτες|άδειες|πλήρεις)\s+καρδι(?:ές|ών)(?:\s+του)?/giu,"")
          .replace(/καρδι(?:ές|ών)\s+αντοχής/giu,"")
          .replace(/(?:μια|μία|νέα)\s+Καρδιά\s+Αντοχής/giu,"μια νέα δύναμη")
          .replace(/Καρδιά\s+Αντοχής/giu,"δύναμη");
        if(/βήμ/iu.test(sentence) || /\bsteps?\b/i.test(sentence)) {
          if(!battleAction.test(sentence)) return "";
          sentence=sentence.replace(/βήμ\w*/giu,"").replace(/\bsteps?\b/gi,"");
        }
        if(gameHeart.test(sentence)) {
          if(!battleAction.test(sentence)) return "";
          sentence=sentence.replace(gameHeart,"");
        }
        if(/πιθανότητ|πιθανότητες.{0,60}(?:καρδι|εξοπλισ|νίκη)/i.test(sentence)) return "";
        if(puzzleObject.test(sentence) && puzzleAction.test(sentence)) return "";
        sentence=sentence
          .replace(/[,;]\s*[,;]/g,",")
          .replace(/\s+([,.;!?])/g,"$1")
          .replace(/^\s*[,;:]+\s*/,"")
          .replace(/:\s*,/g,": ")
          .replace(/([,;])\s*\./g,".")
          .replace(/\s{2,}/g," ")
          .trim();
        if(!sentence || /^(?:και|όμως|ενώ|αλλά|καθώς)[,.;\s]*$/i.test(sentence)) return "";
        return sentence;
      })
      .filter(Boolean)
      .join(" "))
      .filter(Boolean)
      .join("\n\n")
      .replace(/[ \t]+\n/g,"\n")
      .replace(/\n{3,}/g,"\n\n")
      .trim();
  }

  function cleanStoryChoiceText(value){
    let text=String(value||"").trim()
      .replace(/\s*\((?:\d+\s+)?βήματα?[^)]*\)/giu,"")
      .replace(/\s*\(Side Quest\)/gi,"")
      .replace(/(?:και\s+)?ξεκίνα\s+την\s+πορεία\s+των\s+\d+\s+βημάτων\s+προς/giu,"και πάρε τον δρόμο προς")
      .replace(/(?:και\s+)?ξεκίνα\s+τα\s+\d+\s+βήματα\s+(?:προς|για|της|στη|στην|στο)[^,.;]*/giu,"")
      .replace(/ξεκίνα\s+τα\s+\d+\s+βήματα\s+της\s+δοκιμασίας/giu,"δοκίμασε τη δύναμή σου")
      .replace(/ξεκίνα\s+τα\s+\d+\s+βήματα\s+της\s+επιστροφής\s+προς/giu,"πάρε τον δρόμο της επιστροφής προς")
      .replace(/\b\d+\s+βημ\w*/giu,"")
      .replace(/\b(?:πενήντα|εκατό|είκοσι|τριάντα|σαράντα|εβδομήντα|ογδόντα|ενενήντα)\s+βημ\w*/giu,"")
      .replace(/\b(?:τρεις|τέσσερις|πέντε|έξι|επτά|οκτώ|εννέα|δέκα)\s+καρδι(?:ές|ών)(?:\s+αντοχής)?/giu,"")
      .replace(/(?:κρυμμένες|γεμάτες|άδειες)\s+καρδι(?:ές|ών)/giu,"ευρήματα")
      .replace(/\bκαρδι(?:ά|ές|ών)\b/giu,"ευρήματα")
      .replace(/\s+/g," ").trim();
    if(/(?:γρίφ|διακόπτ|μοχλ|πλάκ(?:α|ες)\s+πίεσης|δάδ(?:α|ες)|σύμβολ)/i.test(text) &&
       /(?:πάτησε|χτύπησε|ενεργοποίησε|τοποθέτησε|σπρώξε|τράβηξε|άναψε|σβήσε|ρύθμισε|χρησιμοποίησε)/i.test(text)) {
      return "Εξερεύνησε προσεκτικά την περιοχή και αναζήτησε το μονοπάτι που κρύβεται μπροστά σου.";
    }
    return text.replace(/\s*[,;]\s*[,;]/g,",").trim();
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
    const bossByChapter={1:["ball_chain_trooper"],2:["armos_knights"],3:["lanmolas"],4:["moldorm"],6:["agahnim_1"],7:["helmasaur_king"],8:["arrghus"],9:["mothula"],10:["blind"],11:["kholdstare"],12:["vitreous"],13:["trinexx"],14:["agahnim_2","ganon"]};
    const rewardsBySection={
      "1.1":["Lamp"],"1.3":["Fighter's Sword","Fighter's Shield"],"1.4":["Boomerang"],"1.6":["Big Key","Zelda rescued"],
      "2.4":["Big Key","Bow"],"2.5":["Pendant of Courage","Heart Container","Rupees 100"],
      "3.1":["Pegasus Boots","Book of Mudora"],"3.4":["Big Key","Power Glove"],"3.5":["Pendant of Power","Heart Container","Rupees 100"],
      "4.1":["Magic Mirror"],"4.4":["Big Key","Moon Pearl"],"4.5":["Pendant of Wisdom","Heart Container","Rupees 100"],
      "5.3":["Master Sword"],"5.5":["Dark World unlocked"],"6.5":["Dark World unlocked"],
      "7.4":["Big Key","Magic Hammer"],"7.5":["Crystal 1","Heart Container","Rupees 100"],"8.4":["Big Key","Hookshot"],"8.5":["Crystal 2","Heart Container","Rupees 100"],
      "9.4":["Big Key","Fire Rod"],"9.5":["Crystal 3","Heart Container","Rupees 100"],"10.4":["Big Key","Titan's Mitt"],"10.5":["Crystal 4","Heart Container","Rupees 100"],
      "11.4":["Ice Palace Big Key","Blue Mail"],"11.5":["Crystal 5","Heart Container","Rupees 100"],"12.4":["Big Key","Cane of Somaria"],"12.5":["Crystal 6","Heart Container","Rupees 100"],
      "13.4":["Turtle Rock Big Key","Mirror Shield"],"13.5":["Crystal 7","Heart Container","Seventh Maiden rescued","Rupees 100"],"14.4":["Ganon's Tower Big Key","Red Mail"],"14.5":["Rupees 100","The End"]
    };
    const sideQuestDefinitions={
      "1.2:2":{location:"Hyrule Castle",rewards:["Rupees 50"]},
      "1.6:2":{location:"Kakariko Village",rewards:["Fairy"]},
      "2.1:2":{location:"Eastern Hyrule",requires_items:["Bottle"],rewards:["Fairy"]},
      "2.5:2":{location:"Kakariko Village",requires_missing_items:["Pegasus Boots"],rewards:["Pegasus Boots"]},
      "3.1:2":{location:"Desert of Mystery",rewards:["Rupees 50"]},
      "3.5:2":{location:"Kakariko Village",requires_items:["Bottle"],rewards:["Fairy"]},
      "4.1:2":{location:"Death Mountain",requires_missing_items:["Magic Mirror"],event_ids:["old_man_route_completed"],completes_checklist_ids:["quest_old_man_route"],rewards:["Magic Mirror"]},
      "7.1:2":{location:"Haunted Grove",requires_missing_items:["Shovel","Flute"],event_ids:["flute_boy_shovel_given","flute_boy_event_completed"],completes_checklist_ids:["item_shovel","quest_flute_boy"],rewards:["Shovel","Flute"]},
      "5.4:2":{location:"Kakariko Village",requires_items:["Bottle"],rewards:["Fairy"]},
      "6.5:2":{location:"Dark World",requires_items:["Magic Mirror"],requires_event:"agahnim_first_defeated",rewards:["Rupees 50"]},
      "8.1:2":{location:"Great Swamp",rewards:["Rupees 50"]},
      "10.1:2":{location:"Village of Outcasts",rewards:["Rupees 50"]},
      "9.1:2":{location:"Skull Woods",rewards:["Rupees 50"]},
      "11.1:1":{location:"Ice Lake",rewards:["Rupees 50"]},
      "12.1:2":{location:"Death Mountain",requires_items:["Book of Mudora","Master Sword"],requires_missing_items:["Ether Medallion"],event_ids:["ether_medallion_obtained"],completes_checklist_ids:["medallion_ether"],rewards:["Ether Medallion"]},
      "13.1:2":{location:"Dark World",requires_event:"agahnim_first_defeated",requires_missing_items:["Quake Medallion"],event_ids:["quake_medallion_obtained"],completes_checklist_ids:["medallion_quake"],rewards:["Quake Medallion"]},
      "14.3:1":{location:"Dark World",requires_items:["Bow","Super Bomb"],requires_event:"super_bomb_delivered",requires_missing_items:["Silver Arrows"],completes_checklist_ids:["upgrade_silver_arrows"],rewards:["Silver Arrows"]},
      "14.3:2":{location:"Pyramid Shop",requires_items:["Tempered Sword"],requires_event:"super_bomb_delivered",requires_missing_items:["Golden Sword"],completes_checklist_ids:["upgrade_sword_golden"],rewards:["Golden Sword"]}
    };
    // Choice outcomes are shown in the following scene. The selected choice is
    // already persisted in storyChoiceSelections, so these consequences survive reloads.
    const choiceFollowupsBySection={
      "1.2":{source_section:"1.1",outcomes:{
        "1":"Ο Link άφησε αμέσως το σπίτι πίσω του και κατευθύνθηκε προς το κάστρο με το φανάρι.",
        "2":"Ο Link ολοκλήρωσε πρώτα την έρευνα στο σπίτι και έπειτα ξεκίνησε για το κάστρο."
      }},
      "1.5":{source_section:"1.4",outcomes:{
        "1":"Ο Link δοκίμασε το Μπούμερανγκ στα αντικείμενα πίσω από τα κάγκελα πριν προχωρήσει.",
        "2":"Ο Link εξόπλισε το Μπούμερανγκ πριν συνεχίσει προς τα βαθύτερα δωμάτια."
      }},
      "1.6":{source_section:"1.5",outcomes:{
        "1":"Ο Link έλεγξε πρώτα τα πιθάρια για προμήθειες πριν περάσει στην επόμενη αίθουσα.",
        "2":"Ο Link πλησίασε τη σιδερένια πόρτα και αναζήτησε το κλειδί που θα την άνοιγε."
      }},
      "2.3":{source_section:"2.2",outcomes:{
        "1":"Ο Link ακολούθησε τον δεξιό διάδρομο προς την αίθουσα των τοξοτών, κρατώντας τον χάρτη της περιοχής στο μυαλό του.",
        "2":"Με τον χάρτη και την πυξίδα του παλατιού στη διάθεσή του, ο Link προχώρησε γνωρίζοντας καλύτερα τη διάταξη των αιθουσών."
      }},
      "2.4":{source_section:"2.3",outcomes:{"1":"Ο Link συνέχισε προς την αίθουσα του Μεγάλου Κλειδιού.","2":"Ο Link έλεγξε πρώτα τα πλαϊνά δωμάτια για προμήθειες πριν συνεχίσει."}},
      "3.3":{source_section:"3.2",outcomes:{
        "1":"Ο Link ακολούθησε τον διάδρομο προς την πτέρυγα του θησαυρού.",
        "2":"Παρατηρώντας προσεκτικά τις σκιές, ο Link εντόπισε τα σημεία όπου οι τοίχοι έκρυβαν περάσματα και συνέχισε προς τον θησαυρό."
      }},
      "4.3":{source_section:"4.2",outcomes:{
        "1":"Ο Link ανέβηκε τη σκάλα και συνέχισε προς το δωμάτιο της Μαγικής Πέρλας.",
        "2":"Αφού δοκίμασε ξανά τον κρυστάλλινο διακόπτη, ο Link ανέβηκε τη σκάλα αναζητώντας το επόμενο πέρασμα."
      }},
      "4.4":{source_section:"4.3",outcomes:{"1":"Ο Link συνέχισε προς την αίθουσα του Μεγάλου Κλειδιού.","2":"Ο Link έλεγξε τα πλαϊνά δωμάτια πριν συνεχίσει."}},
      "5.3":{source_section:"5.2",outcomes:{
        "1":"Ο Link έπιασε τη λαβή του Master Sword και ένιωσε τη δύναμή του να ξυπνά.",
        "2":"Αφού συγκέντρωσε το θάρρος του μπροστά στο βάθρο, ο Link τράβηξε το Master Sword από την πέτρα."
      }},
      "5.4":{source_section:"5.3",outcomes:{
        "1":"Ο Link εξόπλισε το Master Sword και ξεκίνησε την επιστροφή του.",
        "2":"Ο Link δοκίμασε τη δύναμη του Master Sword στο ξέφωτο πριν πάρει τον δρόμο της επιστροφής."
      }},
      "6.2":{source_section:"6.1",outcomes:{"1":"Ο Link άφησε τα πλαϊνά πιθάρια και προχώρησε στην εσωτερική αίθουσα του πύργου.","2":"Ο Link έψαξε τα πιθάρια και έπειτα συνέχισε προς την εσωτερική αίθουσα."}},
      "6.3":{source_section:"6.2",outcomes:{"1":"Ο Link ανέβηκε τη σκάλα και συνέχισε προς τα ανώτερα επίπεδα.","2":"Ο Link έλεγξε τα μπουκάλια και τα Fairies του πριν ανέβει τη σκάλα."}},
      "6.4":{source_section:"6.3",outcomes:{"1":"Ο Link πέρασε τη βαριά πόρτα και κατευθύνθηκε προς το Μεγάλο Κλειδί.","2":"Ο Link παρατήρησε τις σκιές και βεβαιώθηκε πως ο διάδρομος ήταν ασφαλής πριν συνεχίσει."}},
      "6.5":{source_section:"6.4",outcomes:{"1":"Ο Link ανέβηκε προς την κορυφή του πύργου, έτοιμος να αντιμετωπίσει τον Agahnim.","2":"Ο Link πήρε μια σύντομη ανάσα και συγκεντρώθηκε πριν από την τελική αναμέτρηση."}},
      "7.3":{source_section:"7.2",outcomes:{"1":"Ο Link συνέχισε κρατώντας το Μαγικό Σφυρί, έτοιμος να το χρησιμοποιήσει στα εμπόδια του παλατιού.","2":"Ο Link δοκίμασε το βάρος και την ισορροπία του Μαγικού Σφυριού πριν προχωρήσει."}},
      "7.4":{source_section:"7.3",outcomes:{"1":"Ο Link συνέχισε προς την αίθουσα του Μεγάλου Κλειδιού.","2":"Ο Link έλεγξε τις γύρω αίθουσες για προμήθειες πριν συνεχίσει."}},
      "7.5":{source_section:"7.4",outcomes:{"1":"Ο Link προχώρησε στην αίθουσα του Αρχηγού του Παλατιού του Σκότους.","2":"Ο Link έλεγξε τα Fairies και τον εξοπλισμό του πριν μπει στην αίθουσα του Αρχηγού."}},
      "8.3":{source_section:"8.2",outcomes:{"1":"Ο Link προχώρησε προς την ανατολική πτέρυγα του Παλατιού του Βάλτου.","2":"Ο Link άλλαξε ξανά τη στάθμη του νερού και έλεγξε αν είχε αποκαλυφθεί κάποιο κρυφό σεντούκι."}},
      "8.4":{source_section:"8.3",outcomes:{"1":"Ο Link συνέχισε προς την αίθουσα του Μεγάλου Κλειδιού.","2":"Ο Link έλεγξε τα πλαϊνά δωμάτια για προμήθειες πριν συνεχίσει."}},
      "8.5":{source_section:"8.4",outcomes:{"1":"Ο Link προχώρησε προς την αίθουσα του Αρχηγού του Παλατιού του Βάλτου.","2":"Ο Link έλεγξε τα Fairies και τον εξοπλισμό του πριν από τη μάχη."}},
      "9.3":{source_section:"9.2",outcomes:{"1":"Ο Link ακολούθησε τον δρόμο προς το δωμάτιο του θησαυρού.","2":"Ο Link έλεγξε τα πιθάρια για κρυφές σκάλες και ρουπίες πριν συνεχίσει."}},
      "9.4":{source_section:"9.3",outcomes:{"1":"Ο Link συνέχισε προς την αίθουσα του Μεγάλου Κλειδιού.","2":"Ο Link ερεύνησε τα γύρω δωμάτια για προμήθειες πριν συνεχίσει."}},
      "9.5":{source_section:"9.4",outcomes:{"1":"Ο Link προχώρησε προς την αίθουσα του Αρχηγού του Δάσους των Κρανίων.","2":"Ο Link έλεγξε τα Fairies και τον εξοπλισμό του πριν από τη μάχη."}},
      "10.2":{source_section:"10.1",outcomes:{"1":"Ο Link πλησίασε το παλιό κτίριο και αναζήτησε την είσοδο του Thieves' Town.","2":"Ο Link μίλησε με τους κατοίκους και έμαθε περισσότερα για την αιχμάλωτη πριν μπει στο κτίριο."}},
      "10.3":{source_section:"10.2",outcomes:{"1":"Ο Link συνέχισε να συνοδεύει την αιχμάλωτη προς τις βαθύτερες αίθουσες.","2":"Ο Link βεβαιώθηκε πως η κοπέλα ήταν ασφαλής και συνέχισε προσεκτικά."}},
      "10.4":{source_section:"10.3",outcomes:{"1":"Ο Link συνέχισε προς την αίθουσα του Μεγάλου Κλειδιού.","2":"Ο Link έλεγξε τον εξοπλισμό του πριν συνεχίσει."}},
      "10.5":{source_section:"10.4",outcomes:{"1":"Ο Link άνοιξε τη μεγάλη πόρτα και αντιμετώπισε τον αρχηγό του Thieves' Town.","2":"Ο Link κράτησε την αιχμάλωτη πίσω του και προετοιμάστηκε για τη μάχη."}},
      "11.2":{source_section:"11.1",outcomes:{"2":"Ο Link πέρασε την πύλη του Παλατιού του Πάγου και άφησε πίσω του τις παγωμένες όχθες."}},
      "11.3":{source_section:"11.2",outcomes:{"1":"Ο Link προχώρησε προς το βάθος του παγωμένου ορόφου.","2":"Ο Link χρησιμοποίησε τον Πύρινο Ράβδο για να ελέγξει τις παγωμένες γωνίες του δωματίου."}},
      "11.4":{source_section:"11.3",outcomes:{"1":"Ο Link συνέχισε προς την αίθουσα του Μεγάλου Κλειδιού.","2":"Ο Link έλεγξε τα πλαϊνά δωμάτια πριν συνεχίσει."}},
      "11.5":{source_section:"11.4",outcomes:{"1":"Ο Link προχώρησε προς την αίθουσα του Αρχηγού του Παλατιού του Πάγου.","2":"Ο Link έλεγξε τα Fairies και τον εξοπλισμό του πριν από τη μάχη."}},
      "12.2":{source_section:"12.1",outcomes:{"1":"Ο Link πέρασε την πύλη του Βάλτου της Δυστυχίας και μπήκε στον ναό."}},
      "12.3":{source_section:"12.2",outcomes:{"1":"Ο Link προχώρησε προς τη δυτική πτέρυγα του ναού.","2":"Ο Link εξέτασε τους βωμούς αναζητώντας κρυφές δάδες και μυστικά δωμάτια."}},
      "12.4":{source_section:"12.3",outcomes:{"1":"Ο Link συνέχισε προς την αίθουσα του Μεγάλου Κλειδιού.","2":"Ο Link έλεγξε τους γύρω θαλάμους για προμήθειες πριν συνεχίσει."}},
      "12.5":{source_section:"12.4",outcomes:{"1":"Ο Link προχώρησε προς την αίθουσα του Αρχηγού του Βάλτου της Δυστυχίας.","2":"Ο Link έλεγξε τα Fairies και τον εξοπλισμό του πριν από τη μάχη."}},
      "13.2":{source_section:"13.1",outcomes:{"1":"Ο Link πέρασε την πύλη του Βράχου της Χελώνας και μπήκε στο παλάτι."}},
      "13.3":{source_section:"13.2",outcomes:{"1":"Ο Link προχώρησε προς τη βόρεια αίθουσα.","2":"Ο Link χρησιμοποίησε ξανά τη μαγική πλατφόρμα για να ελέγξει τα πλαϊνά δωμάτια."}},
      "13.4":{source_section:"13.3",outcomes:{"1":"Ο Link συνέχισε προς την αίθουσα του Μεγάλου Κλειδιού.","2":"Ο Link έλεγξε τα πλαϊνά δωμάτια πριν συνεχίσει."}},
      "13.5":{source_section:"13.4",outcomes:{"1":"Ο Link προχώρησε προς την αίθουσα του Αρχηγού του Βράχου της Χελώνας.","2":"Ο Link έλεγξε τα Fairies και τον εξοπλισμό του πριν από την τελική αναμέτρηση."}},
      "14.3":{source_section:"14.2",outcomes:{"1":"Ο Link ανέβηκε τη σκάλα του Πύργου του Γκάνον.","2":"Ο Link ερεύνησε τα πλαϊνά δωμάτια για θεραπευτικά φυλαχτά ή βέλη πριν συνεχίσει."}}
    };
    const chapters=[];
    for(let chapter=1;chapter<=14;chapter++){
      const group=headings.filter(item=>Number(item.line.match(/^Ενότητα\s+(\d+)/)[1])===chapter);
      if(!group.length) throw new Error("Λείπουν οι ενότητες του κεφαλαίου "+chapter+" από το βιβλίο.");
      const chapterQuest=QUESTS.find(item=>Number(item.chapter)===chapter);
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
        // The Ball and Chain Trooper is the immediate gate at the start of
        // section 1.6; do not rely on chapter-last inference for this fight.
        const bossIds=sectionNumber==="1.6"?(bossByChapter[1]||[]):last?(bossByChapter[chapter]||[]):[];
        const rawSectionText=body.join("\n").trim();
        const choiceMatch=rawSectionText.match(/ΕΠΙΛΟΓΕΣ ΓΙΑ ΤΟΝ ΛΙΝΚ:\s*([\s\S]*)$/i);
        const choiceBlock=choiceMatch?choiceMatch[1]:"";
        const choices=[...choiceBlock.matchAll(/^\s*(\d+)\.\s*(.+?)\s*$/gm)].map((match,choiceIndex)=>({id:String(choiceIndex+1),source_number:String(match[1]),event_id:"story_choice_"+sectionNumber.replace(".","_")+"_"+String(choiceIndex+1),text:cleanStoryChoiceText(match[2]),requires_side_quest:/\(Side Quest\)/i.test(match[2])}));
        choices.filter(choice=>choice.requires_side_quest).forEach(choice=>{
          choice.side_quest_id="story_sidequest_"+sectionNumber.replace(".","_")+"_"+choice.id;
          if(chapterQuest){
            chapterQuest.missions=Array.isArray(chapterQuest.missions)?chapterQuest.missions:[];
            if(!chapterQuest.missions.some(mission=>mission.id===choice.side_quest_id)){
              const definition=sideQuestDefinitions[sectionNumber+":"+choice.source_number];
              if(!definition||!String(definition.location||"").trim())throw new Error("Missing Side Quest definition for section "+sectionNumber+", printed choice "+choice.source_number);
              chapterQuest.missions.push({
                id:choice.side_quest_id,kind:"optional",title:choice.text,
                location:definition.location,
                story:"Ο Link ακολουθεί την προαιρετική διαδρομή που επέλεξε από το Χρονικό.",
                route:choice.text,completion:"Η προαιρετική διαδρομή ολοκληρώθηκε.",
                rewards:[...(definition.rewards||[])],
                requires_items:[...(definition.requires_items||[])],
                requires_missing_items:[...(definition.requires_missing_items||[])],
                requires_event:definition.requires_event||"",
                completes_checklist_ids:[...(definition.completes_checklist_ids||[])],
                step_target:2000 /* SPEC §5 side-quest budget */,event_ids:[...(definition.event_ids||[])]
              });
            }
          }
        });
        const narrativeText=choiceMatch?rawSectionText.slice(0,choiceMatch.index).trim():rawSectionText;
        const narrativeParts=narrativeText.split(/(?:^|\n)ΜΕΤΑ ΤΗ ΝΙΚΗ:\s*\n/i);
        // Section 1.6 pauses the readable Chronicle at the exact moment
        // Link dodges the Trooper's first attack. The rest is revealed only
        // after the player wins the encounter.
        const firstPart=String(narrativeParts[0]||"");
        const bossIntroMatch=sectionNumber==="1.6"?firstPart.match(/^[\s\S]*?Εκείνος πρόλαβε να τραβηχτεί\./i):null;
        if(sectionNumber==="1.6"&&!bossIntroMatch)throw new Error("Section 1.6 is missing the Ball and Chain Trooper intro split point.");
        const bossIntroText=bossIntroMatch?bossIntroMatch[0]:firstPart;
        const bossAfterDodgeText=bossIntroMatch?firstPart.slice(bossIntroMatch[0].length).trim():"";
        const scene={
          id:"book_ch"+String(chapter).padStart(2,"0")+"_sec_"+String(index+1).padStart(2,"0"),
          chapter,
          section_number:sectionNumber,
          section_label:"Ενότητα "+sectionNumber,
          title:cleanStoryHeading(heading.line),
          source_story:rawSectionText,
          story:cleanStoryNarrative(sectionNumber==="1.6"?bossIntroText:firstPart),
          boss_victory_story:cleanStoryNarrative([bossAfterDodgeText,...narrativeParts.slice(1)].filter(value=>String(value||"").trim()).join("\n\n")),
          choices,
          event_ids:last&&Array.isArray(chapterQuest?.completion_events)?chapterQuest.completion_events:[],
          objective:"",
          step_target:sectionNumber==="1.6"?0:5000,
          step_stages:[{title:"Πρόοδος ενότητας",target:sectionNumber==="1.6"?0:5000}],
          boss_encounter:bossIds.length>0,
          chapter_end:last,
          image_caption:cleanStoryHeading(heading.line),
          chapter_summary:String(chapterQuest?.chapter_summary||chapterQuest?.mission_description||chapterQuest?.summary||"")
        };
        const choiceFollowup=choiceFollowupsBySection[sectionNumber];
        if(choiceFollowup){
          scene.choice_followups={};
          const sourceSection=String(choiceFollowup.source_section||"");
          const sourceSceneId="book_ch"+String(chapter).padStart(2,"0")+"_sec_"+String(Number(sourceSection.split(".")[1])||0).toString().padStart(2,"0");
          for(const [choiceId,text] of Object.entries(choiceFollowup.outcomes||{})){
            if(String(text||"").trim())scene.choice_followups[choiceId]=String(text).trim();
          }
          scene.choice_followup_source_id=sourceSceneId;
        }
        if(bossIds.length){scene.boss_ids=bossIds;scene.boss_id=bossIds[0];}
        if(sectionNumber==="3.1")scene.event_ids=[...new Set([...(scene.event_ids||[]),"book_of_mudora_used"])];
        if(rewardsBySection[sectionNumber])scene.rewards=rewardsBySection[sectionNumber];
        scene.image_file="images/scenes/chapter-"+String(chapter).padStart(2,"0")+"/section-"+String(index+1).padStart(2,"0")+".svg";
        return scene;
      });
      if(chapter===8&&chapterQuest){
        chapterQuest.missions=Array.isArray(chapterQuest.missions)?chapterQuest.missions:[];
        if(!chapterQuest.missions.some(mission=>mission.id==="story_sidequest_zora_flippers"))chapterQuest.missions.push({id:"story_sidequest_zora_flippers",kind:"optional",title:"Το Zora\u2019s Domain και οι Zora\u2019s Flippers",location:"Zora's Domain",story:"Ο Link επισκέπτεται τον King Zora και αποκτά τα πτερύγια που του επιτρέπουν να διασχίζει τα βαθιά νερά.",route:"Ταξίδεψε στο Zora\u2019s Domain, βρες τον King Zora και προμηθεύσου τα Zora\u2019s Flippers.",completion:"Τα Zora\u2019s Flippers προστέθηκαν στο inventory.",rewards:["Zora's Flippers"],rupee_cost:500,requires_missing_items:["Zora's Flippers"],step_target:2000 /* SPEC §5 side-quest budget */,event_ids:["zora_flippers_obtained"],completes_checklist_ids:["item_flippers"]});
      }
      if(chapter===7&&chapterQuest){
        chapterQuest.missions=Array.isArray(chapterQuest.missions)?chapterQuest.missions:[];
        if(!chapterQuest.missions.some(mission=>mission.id==="story_sidequest_bombos_medallion"))chapterQuest.missions.push({id:"story_sidequest_bombos_medallion",kind:"optional",title:"Το Μενταγιόν Bombos στο πλάτωμα της ερήμου",location:"Desert of Mystery",story:"Από τον Σκοτεινό Κόσμο, με τον Μαγικό Καθρέφτη, ο Link φτάνει στο απομονωμένο πλάτωμα πάνω από την έρημο και διαβάζει την επιγραφή με το Βιβλίο του Μούντορ και το Master Sword.",route:"Ταξίδεψε στον Σκοτεινό Κόσμο απέναντι από τον Βάλτο, χρησιμοποίησε τον Μαγικό Καθρέφτη και διάβασε την επιγραφή Bombos.",completion:"Το Μενταγιόν Bombos προστέθηκε στο inventory.",rewards:["Bombos Medallion"],requires_items:["Book of Mudora","Master Sword","Magic Mirror"],requires_missing_items:["Bombos Medallion"],step_target:2000,event_ids:["bombos_medallion_obtained"],completes_checklist_ids:["medallion_bombos"]});
      }
      if(chapter===11&&chapterQuest){
        chapterQuest.missions=Array.isArray(chapterQuest.missions)?chapterQuest.missions:[];
        if(!chapterQuest.missions.some(mission=>mission.id==="story_sidequest_ice_rod"))chapterQuest.missions.push({id:"story_sidequest_ice_rod",kind:"optional",title:"Ο Παγωμένος Ράβδος στη σπηλιά της Λίμνης Χαϊρούλ",location:"Lake Hylia",story:"Ανατολικά της Λίμνης Χαϊρούλ, ένας ραγισμένος τοίχος σπηλιάς κρύβει το σεντούκι με τον Παγωμένο Ράβδο, απαραίτητο απέναντι στον Τράινεξ.",route:"Ταξίδεψε στη σπηλιά ανατολικά της Λίμνης Χαϊρούλ, σπάσε τον ραγισμένο τοίχο με βόμβα και άνοιξε το σεντούκι.",completion:"Ο Παγωμένος Ράβδος προστέθηκε στο inventory.",rewards:["Ice Rod"],requires_items:["Bombs"],requires_missing_items:["Ice Rod"],step_target:2000,event_ids:["ice_rod_obtained"],completes_checklist_ids:["item_ice_rod"]});
      }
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
  window.ZeldaTraveler.refreshWorldMap=()=>{updateWorldMapForProgress();};
  window.ZeldaTraveler.getStorySceneProgress=()=>({sceneIndex:storySceneIndex,steps:storySceneSteps});
  window.ZeldaTraveler.getStoryAdvanceDecision=getStoryAdvanceDecision;
  window.ZeldaTraveler.getCurrentStoryScene=()=>{const q=QUESTS[activeQuestIndex];const s=q?STORY_SCENES.filter(x=>x.chapter===q.chapter)[Math.min(storySceneIndex,Math.max(0,STORY_SCENES.filter(x=>x.chapter===q.chapter).length-1))]:null;return s?JSON.parse(JSON.stringify(s)):null;};