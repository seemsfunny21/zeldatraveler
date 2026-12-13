  async function goToZeldaQuest(index) {
    if (worldTravelState?.recovery) {
      const status=document.getElementById("mapPositionStatus");
      if(status)status.textContent="Ο Link πρέπει πρώτα να ολοκληρώσει τη διαδρομή επιστροφής των 100 βημάτων προς "+worldTravelState.recovery.destination+".";
      document.querySelector('.nav-btn[data-tab="map"]')?.click();
      return false;
    }
    if (index < 0 || index >= QUESTS.length) return false;
    if (!isZeldaChapterUnlocked(index)) {
      const status=document.getElementById("zeldaAccountStatus");
      const chapter=Number(QUESTS[index]?.chapter)||index+1;
      if(status) status.textContent=chapter>=14
        ? "Η τελική περιπέτεια ξεκλειδώνει μετά από 30 διαφορετικές ημέρες με τουλάχιστον 2.000 βήματα. Πρόοδος: "+getCampaignDayNumber()+"/30."
        : chapter===7&&!hasZeldaStoryEvent("old_man_route_completed")
          ? "Πριν ανοίξει ο Σκοτεινός Κόσμος, ολοκλήρωσε την αποστολή του Γέροντα στο Death Mountain και απόκτησε το Magic Mirror."
          : "Το επόμενο κεφάλαιο ξεκλειδώνει όταν ολοκληρωθεί η προηγούμενη αποστολή.";
      return false;
    }
    activeQuestIndex = index;
    worldTravelState.isFreeRoam=false;
    worldTravelState.location="";
    worldTravelState.route=null;
    localStorage.setItem("zeldaTravelerWorldTravelV1",JSON.stringify(worldTravelState));
    const previousStoryLocation=currentAdventureLocation;
    currentAdventureLocation=getChapterTravelLocation(Number(QUESTS[index]?.chapter)||index+1,0);
    if(window.ZeldaWorldTravel&&typeof window.ZeldaWorldTravel.onStoryTravel==="function")window.ZeldaWorldTravel.onStoryTravel(previousStoryLocation,currentAdventureLocation,Number(QUESTS[index]?.chapter)||index+1,0);
    localStorage.setItem("zeldaTravelerCurrentLocation",currentAdventureLocation);
    storySceneIndex = 0;
    storySceneSteps = 0;
    storySceneStepMultiplier = getAdaptiveStepMultiplier();
    localStorage.setItem("zeldaTravelerStorySceneStepMultiplier", String(storySceneStepMultiplier));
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
    stepsDisplay.textContent = Math.max(0,Math.floor(Number(latestZeldaTodaySteps)||0)).toLocaleString("el-GR");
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

  // Canonical 44-slot inventory. The same PNG is used in the board and the item list.
  const inventoryArtSlots=[
    {id:"Bow",label:"Bow",asset:"01_bow.png",x:21,y:22,w:37,h:42,tokens:["Bow","Silver Arrows"]},
    {id:"Boomerang",label:"Boomerang",asset:"02_boomerang.png",x:79,y:18,w:37,h:42,tokens:["Boomerang","Magical Boomerang"]},
    {id:"Hookshot",label:"Hookshot",asset:"03_hookshot.png",x:137,y:18,w:37,h:42,tokens:["Hookshot"]},
    {id:"Bombs",label:"Bombs",asset:"04_bombs.png",x:195,y:18,w:37,h:42,tokens:["Bombs"]},
    {id:"Magic Powder",label:"Magic Powder",asset:"05_magic_powder.png",x:254,y:18,w:37,h:42,tokens:["Magic Powder"]},
    {id:"Bottle 1",label:"Bottle",detailKey:"Bottle ×2",asset:"06_bottle_1.png",x:312,y:18,w:37,h:42,bottleIndex:1,tokens:["Bottle","Bottle ×2"]},
    {id:"Fire Rod",label:"Fire Rod",asset:"07_fire_rod.png",x:21,y:81,w:37,h:42,tokens:["Fire Rod"]},
    {id:"Ice Rod",label:"Ice Rod",asset:"08_ice_rod.png",x:79,y:77,w:37,h:42,tokens:["Ice Rod"]},
    {id:"Bombos Medallion",label:"Bombos Medallion",asset:"09_bombos_medallion.png",x:137,y:77,w:37,h:42,tokens:["Bombos Medallion"]},
    {id:"Ether Medallion",label:"Ether Medallion",asset:"10_ether_medallion.png",x:195,y:77,w:37,h:42,tokens:["Ether Medallion"]},
    {id:"Quake Medallion",label:"Quake Medallion",asset:"11_quake_medallion.png",x:254,y:77,w:37,h:42,tokens:["Quake Medallion"]},
    {id:"Bottle 2",label:"Bottle",detailKey:"Bottle ×2",asset:"12_bottle_2.png",x:312,y:77,w:37,h:42,bottleIndex:2,tokens:["Bottle 2","Bottle ×2"]},
    {id:"Lantern",label:"Lamp",detailKey:"Lamp",asset:"13_lantern.png",x:21,y:140,w:37,h:42,tokens:["Lantern","Lamp"]},
    {id:"Magic Hammer",label:"Magic Hammer",asset:"14_magic_hammer.png",x:79,y:136,w:37,h:42,tokens:["Magic Hammer"]},
    {id:"Flute",label:"Flute",asset:"15_flute.png",x:137,y:136,w:37,h:42,tokens:["Flute"]},
    {id:"Bug-Catching Net",label:"Bug-Catching Net",asset:"16_bug_catching_net.png",x:195,y:136,w:37,h:42,tokens:["Bug-Catching Net"]},
    {id:"Book of Mudora",label:"Book of Mudora",asset:"17_book_of_mudora.png",x:254,y:136,w:37,h:42,tokens:["Book of Mudora"]},
    {id:"Bottle 3",label:"Bottle",detailKey:"Bottle ×2",asset:"18_bottle_3.png",x:312,y:136,w:37,h:42,bottleIndex:3,tokens:["Bottle 3"]},
    {id:"Shovel",label:"Shovel",asset:"19_shovel.png",x:21,y:199,w:37,h:42,tokens:["Shovel"]},
    {id:"Cane of Somaria",label:"Cane of Somaria",asset:"20_cane_of_somaria.png",x:79,y:195,w:37,h:42,tokens:["Cane of Somaria"]},
    {id:"Cane of Byrna",label:"Cane of Byrna",asset:"21_cane_of_byrna.png",x:137,y:195,w:37,h:42,tokens:["Cane of Byrna"]},
    {id:"Magic Cape",label:"Magic Cape",asset:"22_magic_cape.png",x:195,y:195,w:37,h:42,tokens:["Magic Cape"]},
    {id:"Magic Mirror",label:"Magic Mirror",asset:"23_magic_mirror.png",x:254,y:195,w:37,h:42,tokens:["Magic Mirror"]},
    {id:"Bottle 4",label:"Bottle",detailKey:"Bottle ×2",asset:"24_bottle_4.png",x:312,y:195,w:37,h:42,bottleIndex:4,tokens:["Bottle 4"]},
    {id:"Pegasus Boots",label:"Pegasus Boots",asset:"25_pegasus_boots.png",x:21,y:258,w:37,h:42,tokens:["Pegasus Boots"]},
    {id:"Power Glove",label:"Power Glove",asset:"26_power_glove.png",x:79,y:254,w:37,h:42,tokens:["Power Glove","Titan's Mitt"]},
    {id:"Zora's Flippers",label:"Zora's Flippers",asset:"27_zoras_flippers.png",x:137,y:254,w:37,h:42,tokens:["Zora's Flippers"]},
    {id:"Moon Pearl",label:"Moon Pearl",asset:"28_moon_pearl.png",x:195,y:254,w:37,h:42,tokens:["Moon Pearl"]},
    {id:"Pendant of Courage",label:"Pendant of Courage",detailKey:"Pendant",asset:"29_pendant_of_courage_green.png",x:398,y:50,w:30,h:35,tokens:["Pendant of Courage"]},
    {id:"Pendant of Power",label:"Pendant of Power",detailKey:"Pendant",asset:"30_pendant_of_power_blue.png",x:457,y:50,w:30,h:35,tokens:["Pendant of Power"]},
    {id:"Pendant of Wisdom",label:"Pendant of Wisdom",detailKey:"Pendant",asset:"31_pendant_of_wisdom_red.png",x:516,y:50,w:30,h:35,tokens:["Pendant of Wisdom"]},
    {id:"Crystal 1",label:"Crystal 1",detailKey:"Crystal",asset:"32_crystal_1.png",x:401,y:116,w:17,h:26,tokens:["Crystal 1"]},
    {id:"Crystal 2",label:"Crystal 2",detailKey:"Crystal",asset:"33_crystal_2.png",x:425,y:111,w:17,h:26,tokens:["Crystal 2"]},
    {id:"Crystal 3",label:"Crystal 3",detailKey:"Crystal",asset:"34_crystal_3.png",x:449,y:111,w:17,h:26,tokens:["Crystal 3"]},
    {id:"Crystal 4",label:"Crystal 4",detailKey:"Crystal",asset:"35_crystal_4.png",x:473,y:111,w:17,h:26,tokens:["Crystal 4"]},
    {id:"Crystal 5",label:"Crystal 5",detailKey:"Crystal",asset:"36_crystal_5.png",x:497,y:111,w:17,h:26,tokens:["Crystal 5"]},
    {id:"Crystal 6",label:"Crystal 6",detailKey:"Crystal",asset:"37_crystal_6.png",x:521,y:111,w:17,h:26,tokens:["Crystal 6"]},
    {id:"Crystal 7",label:"Crystal 7",detailKey:"Crystal",asset:"38_crystal_7.png",x:545,y:111,w:17,h:26,tokens:["Crystal 7"]},
    {id:"Fighter's Sword",label:"Sword",asset:"40_sword.png",x:393,y:219,w:37,h:42,tokens:["Fighter's Sword","Master Sword","Tempered Sword","Golden Sword"]},
    {id:"Fighter's Shield",label:"Shield",asset:"41_shield.png",x:451,y:211,w:37,h:42,tokens:["Fighter's Shield","Red Shield","Mirror Shield"]},
    {id:"Blue Mail",label:"Tunic",asset:"39_green_tunic.png",x:509,y:211,w:37,h:42,tokens:["Blue Mail","Red Mail"]},
    {id:"Mushroom",label:"Mushroom",asset:"42_mushroom.png",x:393,y:281,w:37,h:42,tokens:["Mushroom"]},
    {id:"Golden Bee",label:"Golden Bee",asset:"43_bee_or_bird_cage.png",x:451,y:278,w:37,h:42,tokens:["Golden Bee","Good Bee","Bee","Bird's Cage"]},
    {id:"Super Bomb",label:"Super Bomb",asset:"44_super_bomb.png",x:509,y:278,w:37,h:42,tokens:["Super Bomb"]}
  ];
  function inventoryNormalize(value){return String(value||"").toLocaleLowerCase("en").replace(/[\s_-]+/g,"");}
  function inventoryItemUnlocked(item){
    if(item.bottleIndex){
      const count=Math.max(Number(battleState.bottles)||0,unlockedItemNames.has("Bottle ×2")?2:0);
      return count>=item.bottleIndex||item.tokens.some(token=>unlockedItemNames.has(token));
    }
    if(item.id==="Bombs"&&Number(battleState.bombs)>0)return true;
    if(item.id==="Golden Bee"&&Number(battleState.goldenBees)>0)return true;
    const tokens=new Set(item.tokens.map(inventoryNormalize));
    for(const unlocked of unlockedItemNames)if(tokens.has(inventoryNormalize(unlocked)))return true;
    return item.tokens.some(token=>hasUnlockedItem(token));
  }
  function inventoryAssetUrl(item){return "./assets/items/"+item.asset;}
  function inventoryDetailKey(item){
    if(item.id==="Fighter's Sword"){
      for(const key of ["Golden Sword","Tempered Sword","Master Sword"])if(unlockedItemNames.has(key))return key;
    }
    if(item.id==="Bow"&&unlockedItemNames.has("Silver Arrows"))return "Silver Arrows";
    if(item.id==="Fighter's Shield"&&unlockedItemNames.has("Mirror Shield"))return "Mirror Shield";
    if(item.id==="Fighter's Shield"&&unlockedItemNames.has("Red Shield"))return "Red Shield";
    if(item.id==="Boomerang"&&unlockedItemNames.has("Magical Boomerang"))return "Magical Boomerang";
    if(item.id==="Power Glove"&&unlockedItemNames.has("Titan's Mitt"))return "Titan's Mitt";
    if(item.id==="Blue Mail"&&unlockedItemNames.has("Red Mail"))return "Red Mail";
    return item.detailKey||item.id;
  }
  function renderInventoryArtLights(){
    const board=document.getElementById("inventoryArtBoard");
    const layer=document.getElementById("inventoryArtLights");
    if(!board||!layer)return;
    // The source inventory image is no longer used as a visible background.
    // The board is a clean black canvas; only acquired item PNGs are drawn.
    board.classList.add("inventory-pixel-reveal");
    const sourceImage=board.querySelector(":scope > img");
    if(sourceImage)sourceImage.setAttribute("aria-hidden","true");
    // Keep every original slot visible as a frame; reveal only the acquired PNG.
    layer.innerHTML=inventoryArtSlots.map(item=>{
      const unlocked=inventoryItemUnlocked(item);
      const left=(item.x/565*100).toFixed(4),top=(item.y/347*100).toFixed(4);
      const width=(item.w/565*100).toFixed(4),height=(item.h/347*100).toFixed(4);
      const image=unlocked?'<img src="'+inventoryAssetUrl(item)+'" alt="">':'';
      return '<span class="inventory-art-slot '+(unlocked?'unlocked':'locked')+'" style="left:'+left+'%;top:'+top+'%;width:'+width+'%;height:'+height+'%">'+image+'</span>';
    }).join("");
  }
  function renderInventory(){
    if(!QUESTS.length)return;
    const allItems=inventoryArtSlots;
    unlockedItemsStrip.innerHTML='<div class="inventory-item-grid">'+allItems.map(item=>{
      const unlocked=inventoryItemUnlocked(item);
      const detailKey=inventoryDetailKey(item);
      const icon=unlocked?'<span class="inventory-item-art inventory-item-art-image" aria-hidden="true"><img src="'+inventoryAssetUrl(item)+'" alt=""></span>':'<span class="inventory-item-art inventory-item-art-hidden" aria-hidden="true"></span>';
      const label=unlocked?escapeHtml(item.label):"Άγνωστο αντικείμενο";
      return '<button type="button" class="inventory-item-card '+(unlocked?'unlocked':'locked')+'" data-item-key="'+escapeHtml(item.id)+'" data-item-asset="'+escapeHtml(item.asset)+'" data-item-id="'+(unlocked?escapeHtml(detailKey):'')+'" data-item-description-key="'+(unlocked?escapeHtml(detailKey):'')+'" aria-label="'+(unlocked?'Πληροφορίες: '+escapeHtml(item.label)+' · αποκτήθηκε':'Κλειδωμένο αντικείμενο')+'" '+(unlocked?'':'disabled')+'>'+icon+'<span class="inventory-item-name">'+label+'</span><span class="inventory-item-state">'+(unlocked?'ΑΠΟΚΤΗΘΗΚΕ':'ΚΛΕΙΔΩΜΕΝΟ')+'</span></button>';
    }).join("")+'</div>';
    if(inventoryArt)inventoryArt.classList.toggle("has-unlocks",unlockedItemNames.size>0||battleState.fairies>0||battleState.bottles>0||battleState.rupees>0);
    renderInventoryArtLights();
    if(typeof renderBonusEquipmentPanel==="function")renderBonusEquipmentPanel();
    if(window.ZeldaShops&&typeof window.ZeldaShops.render==="function")window.ZeldaShops.render();
  }
  const bossItemAliases = {
    bow:"Bow", magic_hammer:"Magic Hammer", hookshot:"Hookshot",
    fire_rod:"Fire Rod", ice_rod:"Ice Rod", silver_arrows:"Silver Arrows",
    master_sword:"Master Sword", tempered_sword:"Tempered Sword", golden_sword:"Golden Sword"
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
    const requiredEvent=item?.requires_event||item?.event||"";
    const eventReady=!requiredEvent||hasZeldaStoryEvent(requiredEvent);
    const locationReady=!item?.location||(typeof window.ZeldaTraveler?.isSideQuestLocationUnlocked==="function"&&window.ZeldaTraveler.isSideQuestLocationUnlocked(item.location));
    return !missing&&!missingAny&&eventReady&&locationReady;
  }
  const storyChoiceSideQuestMap={
    book_ch02_sec_05:{"2":["item_pegasus_boots"]},
    book_ch03_sec_01:{"2":["heart_06"]},
    book_ch04_sec_01:{"2":["quest_old_man_route"]},
    book_ch05_sec_01:{"2":["item_shovel","quest_flute_boy"]},
    book_ch07_sec_01:{"2":["medallion_quake"]},
    book_ch08_sec_01:{"2":["heart_05"]},
    book_ch11_sec_01:{"2":["heart_13"]},
    book_ch12_sec_01:{"2":["medallion_ether"]},
    book_ch13_sec_01:{"2":["medallion_quake"]},
    book_ch14_sec_03:{"1":["quest_super_bomb","upgrade_silver_arrows"],"2":["upgrade_sword_golden"]}
  };
  function getStoryChoiceSideQuestTargets(sceneId,choiceId){
    return storyChoiceSideQuestMap[String(sceneId)]?.[String(choiceId)]||[];
  }
  function hasAvailableSideQuestForStoryChoice(sceneId,choiceId){
    return getStoryChoiceSideQuestTargets(sceneId,choiceId).some(id=>{
      const item=findSideQuest("checklist",id);
      return !!item&&!completedOptionalSteps.has(id)&&sideQuestRequirementsMet(item);
    });
  }
  function isSideQuestAllowedForPendingStoryChoice(sceneId,type,id){
    const targets=getStoryChoiceSideQuestTargets(sceneId,String(storyChoiceSelections[sceneId]||"").split(":")[0]);
    return type==="checklist"&&targets.includes(String(id));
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
    if(active&&travelRemaining>0)label='ΜΕΤΑΒΑΣΗ · '+(Number(travel.progress)||0).toLocaleString("el-GR")+' / '+travelRequired.toLocaleString("el-GR")+' ΒΗΜΑΤΑ · ΧΩΡΙΣ ΑΠΩΛΕΙΑ ΗΜΕΡΑΣ';
    else if(active)label='ΕΝΕΡΓΗ ΑΠΟΣΤΟΛΗ · '+progress.toLocaleString("el-GR")+' / '+target.toLocaleString("el-GR")+' ΒΗΜΑΤΑ';
    else label=plan.required?'ΕΝΑΡΞΗ · ΜΕΤΑΒΑΣΗ ΜΕ ΒΗΜΑΤΑ':'ΕΝΑΡΞΗ ΑΠΟΣΤΟΛΗΣ';
    return '<button type="button" class="side-quest-action" data-sidequest-start="'+type+'" data-sidequest-id="'+escapeHtml(id)+'" '+((disabled||!requirementsMet)?'disabled':'')+'>'+label+'</button>';
  }
  function bindPendingStoryChoiceToSideQuest(value,type,id){
    const current=String(value||"");
    const parts=current.split(":");
    return parts[1]==="pending"?parts[0]+":pending:"+String(type)+":"+String(id):current;
  }
  function isMatchingPendingSideQuest(value,type,id){
    return String(value||"").endsWith(":pending:"+String(type)+":"+String(id));
  }
  function sideQuestChapterAvailable(type,id) {
    if(type!=="mission")return true;
    const owner=(QUESTS||[]).find(quest=>(quest.missions||[]).some(step=>step.id===String(id)&&step.kind==="optional"));
    if(!owner)return false;
    const active=Number(QUESTS[activeQuestIndex]?.chapter)||1;
    return (Number(owner.chapter)||1)<=active;
  }
  function startSideQuest(type,id) {
    const item=findSideQuest(type,id);
    if(!item||!["mission","checklist","event"].includes(type))return false;
    if(!sideQuestChapterAvailable(type,id))return false;
    if(type==="mission"&&completedMissionSteps.has(id))return false;
    if(type==="checklist"&&completedOptionalSteps.has(id))return false;
    if(type==="event"&&completedStoryEvents.has(id))return false;
    if(type!=="event"&&!sideQuestRequirementsMet(item))return false;
    if(activeSideQuestId&&(activeSideQuestId!==String(id)||activeSideQuestType!==type)){
      const status=document.getElementById("zeldaAccountStatus");
      if(status)status.textContent="Έχεις ήδη ενεργή προαιρετική αποστολή. Ολοκλήρωσέ την ή συνέχισέ την πριν ξεκινήσεις άλλη· η πρόοδός της παραμένει αποθηκευμένη.";
      return false;
    }
    const currentStoryScene=STORY_SCENES.filter(scene=>scene.chapter===Number(QUESTS[activeQuestIndex]?.chapter))[storySceneIndex];
    const pendingStoryChoice=currentStoryScene?.id?String(storyChoiceSelections[currentStoryScene.id]||""):"";
    if(pendingStoryChoice.includes(":pending")&&!isSideQuestAllowedForPendingStoryChoice(currentStoryScene.id,type,id)){
      const status=document.getElementById("zeldaAccountStatus");
      if(status)status.textContent="Αυτή η αποστολή δεν αντιστοιχεί στην επιλογή της ιστορίας. Επίλεξε την αποστολή που αναφέρεται στην επιλογή του Link.";
      return false;
    }
    const key=sideQuestProgressKey(type,id),plan=getSideQuestTravelPlan(item);
    const existing=sideQuestTravelProgressById[key];
    sideQuestTravelProgressById[key]=existing&&existing.from===plan.from&&existing.to===plan.to?existing:{from:plan.from,to:plan.to,required:plan.required,progress:0};
    activeSideQuestId=String(id);activeSideQuestType=type;
    if(currentStoryScene?.id){
      const previousChoice=String(storyChoiceSelections[currentStoryScene.id]||"");
      const boundChoice=bindPendingStoryChoiceToSideQuest(previousChoice,type,id);
      if(boundChoice!==previousChoice){storyChoiceSelections[currentStoryScene.id]=boundChoice;localStorage.setItem("zeldaTravelerStoryChoices",JSON.stringify(storyChoiceSelections));}
    }
    localStorage.setItem("zeldaTravelerActiveSideQuestId",activeSideQuestId);
    localStorage.setItem("zeldaTravelerActiveSideQuestType",activeSideQuestType);
    localStorage.setItem("zeldaTravelerSideQuestTravelProgress",JSON.stringify(sideQuestTravelProgressById));
    queueGameStateSave();renderMissions();applyPendingZeldaActivitySteps();return true;
  }
  function isZeldaRewardAlreadyClaimed(reward){
    const value=String(reward||"").trim(),lower=value.toLocaleLowerCase("en");
    const heartMatch=/piece of heart\s*(\d+)/i.exec(value);
    if(heartMatch)return completedOptionalSteps.has("heart_"+String(Number(heartMatch[1])).padStart(2,"0"));
    const bottleMatch=/bottle\s*(\d+)/i.exec(value);
    if(bottleMatch)return completedOptionalSteps.has("bottle_"+String(Number(bottleMatch[1])).padStart(2,"0"));
    if(lower==="piece of heart"||lower==="bottle"||lower==="heart container")return false;
    const matches=(QUEST_DATA.optional_checklist||[]).flatMap(group=>group.items||[]).filter(item=>String(item.reward||"").trim().toLocaleLowerCase("en")===lower);
    return matches.length===1&&completedOptionalSteps.has(String(matches[0].id));
  }
  function grantZeldaRewards(rewards) {
    for(const raw of (Array.isArray(rewards)?rewards:[rewards])) {
      const reward=String(raw||"").trim();
      if(!reward||isZeldaRewardAlreadyClaimed(reward)) continue;
      const lower=reward.toLocaleLowerCase("en");
      if(lower.includes("piece of heart")) {
        battleState.heartPieces=Math.max(0,Number(battleState.heartPieces)||0)+1;
        if(battleState.heartPieces>=4) {
          battleState.heartPieces-=4;
          battleState.hearts=Math.min(20,(Number(battleState.hearts)||3)+1);
        }
      }
      if(lower.includes("heart container")) {
        battleState.maxHearts=Math.min(20,Number(battleState.maxHearts)||Number(battleState.hearts)||3);
        battleState.maxHearts=Math.min(20,battleState.maxHearts+1);
        battleState.hearts=battleState.maxHearts;
      }
      if(lower.includes("bottle")) battleState.bottles=Math.min(4,(Number(battleState.bottles)||0)+1);
      if(lower==="fairy"||lower==="fairy bottle") battleState.fairies=Math.min(4,(Number(battleState.fairies)||0)+1);
      if(lower==="golden bee"){battleState.goldenBees=Math.min(1,(Number(battleState.goldenBees)||0)+1);unlockedItemNames.add("Golden Bee");}
      if(lower==="half magic")battleState.halfMagic=true;
      if(lower==="maximum 50 bombs")battleState.maxBombs=50;
      if(lower==="maximum 70 arrows")battleState.maxArrows=70;
      const rupeeMatch=/rupees?\s*(\d+)/i.exec(reward);
      if(rupeeMatch) battleState.rupees=Math.max(0,(Number(battleState.rupees)||0)+Number(rupeeMatch[1]||0));
      const catalog=(QUEST_DATA.inventory_catalog||[]);
      const found=catalog.find(item=>String(item.name||"").toLocaleLowerCase("en")===lower || String(item.id||"").toLocaleLowerCase("en")===lower);
      if(found) unlockedItemNames.add(found.id);
      const normalizeReward=value=>String(value||"").trim().toLocaleLowerCase("en").replace(/[\s_-]+/g,"");
      const artSlot=inventoryArtSlots.find(slot=>[slot.id,slot.label,...(slot.tokens||[])].some(value=>normalizeReward(value)===normalizeReward(reward)));
      if(artSlot){unlockedItemNames.add(artSlot.id);unlockedItemNames.add(reward);}
      const equipmentGroups=new Set(["permanent_items","equipment_upgrades","magic_medallions","capacity_upgrades","named_side_quests"]);
      const checklistReward=(QUEST_DATA.optional_checklist||[]).some(group=>equipmentGroups.has(group.id)&&(group.items||[]).some(item=>String(item.reward||"").trim().toLocaleLowerCase("en")===lower));
      if(checklistReward&&!/access/i.test(reward))unlockedItemNames.add(reward);
      if(QUESTS.some(quest=>(quest.major_items||[]).some(item=>String(item).toLocaleLowerCase("en")===lower))) unlockedItemNames.add(reward);
      if(lower.includes("big key")) unlockedItemNames.add(reward);
      if(lower==="silver arrows"){unlockedItemNames.add("silver_arrows");unlockedItemNames.add("Silver Arrows");}
      if(["master sword","tempered sword","golden sword"].includes(lower)){unlockedItemNames.add(reward);unlockedItemNames.add("sword_upgrade");}
      if(!lower.includes("piece of heart")&&!lower.includes("heart container")&&!lower.includes("bottle")&&!lower.includes("rupee")){
        for(const group of (QUEST_DATA.optional_checklist||[])){
          for(const optional of (group.items||[])){
            if(String(optional.reward||"").trim().toLocaleLowerCase("en")!==lower)continue;
            completedOptionalSteps.add(String(optional.id));
            recordChecklistStoryEvents(optional);
            for(const linkedId of (optional.completes_checklist_ids||[])){
              const linked=findSideQuest("checklist",String(linkedId));
              if(!linked)continue;
              completedOptionalSteps.add(String(linkedId));
              recordChecklistStoryEvents(linked);
            }
          }
        }
      }
      const heartMatch=/piece of heart\s*(\d+)/i.exec(reward);
      if(heartMatch)completedOptionalSteps.add("heart_"+String(Number(heartMatch[1])).padStart(2,"0"));
      const bottleMatch=/bottle\s*(\d+)/i.exec(reward);
      if(bottleMatch)completedOptionalSteps.add("bottle_"+String(Number(bottleMatch[1])).padStart(2,"0"));
    }
    localStorage.setItem("zeldaTravelerCompletedOptionalSteps",JSON.stringify([...completedOptionalSteps]));
    localStorage.setItem("zeldaTravelerUnlockedItems",JSON.stringify([...unlockedItemNames]));
    window.ZeldaDailyBonus?.refreshPendingRewards?.();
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
    [...new Set([...(Array.isArray(mission.event_ids)?mission.event_ids:[]),...(Array.isArray(mission.events)?mission.events:[]),...(Array.isArray(scene.event_ids)?scene.event_ids:[])])].forEach(id=>completedStoryEvents.add(id));
    const chapter=Number(QUESTS[activeQuestIndex]?.chapter)||0;
    const guaranteedHeartContainer={
      2:"heart_container_boss_1",3:"heart_container_boss_2",4:"heart_container_boss_3",
      7:"heart_container_boss_4",8:"heart_container_boss_5",9:"heart_container_boss_6",
      10:"heart_container_boss_7",11:"heart_container_boss_8",12:"heart_container_boss_9",13:"heart_container_boss_10"
    }[chapter];
    if(guaranteedHeartContainer&&(mission.rewards||[]).some(reward=>String(reward).toLowerCase().includes("heart container"))) {
      completedOptionalSteps.add(guaranteedHeartContainer);
      localStorage.setItem("zeldaTravelerCompletedOptionalSteps",JSON.stringify([...completedOptionalSteps]));
    }
    localStorage.setItem("zeldaTravelerCompletedStoryEvents",JSON.stringify([...completedStoryEvents]));
    queueGameStateSave();
  }
  function recordChecklistStoryEvents(item) {
    if (!item || typeof item !== "object") return;
    if (item.completes_event) completedStoryEvents.add(String(item.completes_event));
    for (const eventId of [...(Array.isArray(item.event_ids) ? item.event_ids : []), ...(Array.isArray(item.events) ? item.events : [])]) {
      if (typeof eventId === "string" && eventId.trim()) completedStoryEvents.add(eventId);
    }
  }

  function completeActiveSideQuest() {
    if(!activeSideQuestId||!activeSideQuestType) return false;
    const type=activeSideQuestType,id=activeSideQuestId;
    const item=findSideQuest(type,id);
    if(!item) return false;
    const missingCompletionItem=(item.completion_requires_items||[]).filter(required=>!hasUnlockedItem(required));
    if(missingCompletionItem.length){
      const status=document.getElementById("zeldaAccountStatus");
      if(status)status.textContent="Για να ολοκληρώσεις αυτή την αποστολή χρειάζεσαι πρώτα: "+missingCompletionItem.join(" · ")+".";
      return false;
    }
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
      if(item.reward) grantZeldaRewards([item.reward]);
      completedOptionalSteps.add(id);
      recordChecklistStoryEvents(item);
      // A completed side quest can atomically award a linked checklist collectible.
      for(const linkedId of (item.completes_checklist_ids||[])){
        const linked=findSideQuest("checklist",String(linkedId));
        if(!linked||completedOptionalSteps.has(String(linkedId))||!sideQuestRequirementsMet(linked))continue;
        completedOptionalSteps.add(String(linkedId));
        if(linked.reward)grantZeldaRewards([linked.reward]);
        recordChecklistStoryEvents(linked);
      }
      localStorage.setItem("zeldaTravelerCompletedOptionalSteps",JSON.stringify([...completedOptionalSteps]));
    } else if(type==="event") {
      completedStoryEvents.add(id);
    }
    localStorage.setItem("zeldaTravelerCompletedStoryEvents",JSON.stringify([...completedStoryEvents]));
    // Side quests use their own travel/progress state. Never move the main-story marker.
    activeSideQuestId="";
    activeSideQuestType="";
    localStorage.setItem("zeldaTravelerActiveSideQuestId","");
    localStorage.setItem("zeldaTravelerActiveSideQuestType","");
    // Completing a side quest resolves any pending story choice that explicitly sent Link on a detour.
    let resolvedStoryChoice=false;
    const currentStoryScene=STORY_SCENES.filter(scene=>scene.chapter===Number(QUESTS[activeQuestIndex]?.chapter))[storySceneIndex];
    const pendingChoice=currentStoryScene?.id?String(storyChoiceSelections[currentStoryScene.id]||""):"";
    if(currentStoryScene?.id&&isMatchingPendingSideQuest(pendingChoice,type,id)){
      const choiceId=pendingChoice.split(":")[0];
      const chain=getStoryChoiceSideQuestTargets(currentStoryScene.id,choiceId);
      const chainComplete=chain.length>0&&chain.every(targetId=>completedOptionalSteps.has(targetId));
      if(chainComplete){
        storyChoiceSelections[currentStoryScene.id]=choiceId;
        resolvedStoryChoice=true;
      }else{
        storyChoiceSelections[currentStoryScene.id]=choiceId+":pending";
        const nextId=chain.find(targetId=>!completedOptionalSteps.has(targetId));
        const status=document.getElementById("zeldaAccountStatus");
        if(status)status.textContent="Η αποστολή ολοκληρώθηκε. Η επιλογή σου έχει ακόμη ένα απαραίτητο βήμα: "+(findSideQuest("checklist",nextId)?.name||nextId)+". Συνέχισε από τις Αποστολές.";
      }
      localStorage.setItem("zeldaTravelerStoryChoices",JSON.stringify(storyChoiceSelections));
    }
    queueGameStateSave();
    renderInventory();
    renderMissions();
    renderBossPanel();
    if(resolvedStoryChoice){
      // A completed detour returns the player to the exact story branch that requested it.
      advanceStoryScene(false);
      document.querySelector('.nav-btn[data-tab="chronicle"]')?.click();
      renderStoryScene();
      window.scrollTo({top:0,behavior:"smooth"});
    }
    applyPendingZeldaActivitySteps();
    return true;
  }
  function renderMissions() {
    if(!QUESTS.length||!STORY_SCENES.length)return;
    const preserveMissionsScroll=!!document.getElementById("tab-missions")?.classList.contains("active");
    // On mobile the page scrolls inside the parchment panel, not window.
    const missionsScrollContainer=document.querySelector(".app-shell > main.parchment-panel");
    const missionsUsesInnerScroll=!!missionsScrollContainer&&missionsScrollContainer.scrollHeight>missionsScrollContainer.clientHeight;
    const savedMissionsScrollY=window.scrollY;
    const savedMissionsContainerScrollTop=missionsScrollContainer?.scrollTop||0;
    const renderChoiceButtons=(scene)=>{
      const selectedId=String(storyChoiceSelections[scene.id]||"").split(":")[0];
      const selectedChoice=(scene.choices||[]).find(choice=>String(choice.id)===selectedId);
      return selectedChoice?'<div class="mission-choice-list style-01 selected-route"><span>Η ΕΠΙΛΟΓΗ ΤΟΥ LINK</span><p class="mission-choice-text selected-route-text">✓ '+escapeHtml(selectedChoice.text)+'</p></div>':"";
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
        const sectionUnlocked=chapterUnlocked;
        if(!sectionUnlocked){
          return '<div class="mission-section is-locked" aria-disabled="true"><div class="mission-section-locked"><span>🔒</span><strong>ΕΝΟΤΗΤΑ '+String(sectionIndex+1).padStart(2,"0")+' · ΚΛΕΙΔΩΜΕΝΗ</strong><small>Ολοκλήρωσε την προηγούμενη αποστολή για να αποκαλυφθεί.</small></div></div>';
        }
        const reward=(scene.rewards||[]).length?'<div class="mission-step-reward">ΑΝΤΑΜΟΙΒΗ: '+scene.rewards.map(escapeHtml).join(" · ")+'</div>':"";
        const sectionReward=Array.isArray(scene.choices)&&scene.choices.length?"":reward;
        const heading=String(scene.title||"").replace(/^\s*βήματα?\s*[:·—-]?\s*/i,"").replace(/\s*[·—-]?\s*\d[\d.,]*\s*βήματα?\s*$/i,"").trim();
        return '<details id="mission-section-'+escapeHtml(scene.id)+'" class="mission-section'+(done?' is-complete':' is-current')+'">'+
          '<summary><span class="mission-section-heading">'+escapeHtml(scene.section_label||("Ενότητα "+(sectionIndex+1)))+(heading?' · '+escapeHtml(heading):'')+'</span><span class="mission-section-status">'+(done?'✓':isCurrent?'●':'')+'</span></summary>'+
          '<div class="mission-section-content"><p class="mission-section-story">'+escapeHtml(scene.story||"")+'</p>'+
          renderChoiceButtons(scene)+sectionReward+
          '<span class="mission-section-foot">'+(done?'ΟΛΟΚΛΗΡΩΘΗΚΕ':isCurrent?'ΤΡΕΧΟΥΣΑ ΑΠΟΣΤΟΛΗ':'ΔΕΝ ΕΧΕΙ ΟΛΟΚΛΗΡΩΘΕΙ')+'</span></div></details>';
      }).join(""):'<div class="mission-section-locked chapter-locked"><span>🔒</span><strong>ΤΟ ΚΕΦΑΛΑΙΟ ΔΕΝ ΕΧΕΙ ΞΕΚΛΕΙΔΩΘΕΙ</strong><small>Ολοκλήρωσε το προηγούμενο κεφάλαιο για να συνεχίσεις.</small></div>';
      const mainDone=bookScenes.filter(scene=>completedMissionSteps.has(scene.id)).length;
      return '<details class="mission-chapter'+(chapterUnlocked?' is-unlocked':' is-locked')+'"'+(index===activeQuestIndex?' open':'')+'>'+
        '<summary><span>'+(chapterUnlocked?escapeHtml(bookTitle):'🔒 ΚΕΦΑΛΑΙΟ '+String(quest.chapter).padStart(2,"0")+' · ΚΛΕΙΔΩΜΕΝΟ')+'</span><small>'+(completed?'ΟΛΟΚΛΗΡΩΘΗΚΕ':chapterUnlocked?'ΞΕΚΛΕΙΔΩΜΕΝΟ':'ΚΛΕΙΔΩΜΕΝΟ')+' · '+mainDone+'/'+bookScenes.length+'</small></summary>'+
        '<div class="mission-chapter-body"><div class="mission-section-list">'+sections+'</div></div></details>';
    }).join("");
    const optionalMissionGroups=QUESTS.map((quest,questIndex)=>{
      if(!isZeldaChapterUnlocked(questIndex))return "";
      const items=(quest.missions||[]).filter(item=>item.kind==="optional");
      if(!items.length)return "";
      return '<details class="sidequest-category-frame"><summary><span>ΚΕΦΑΛΑΙΟ '+String(quest.chapter).padStart(2,"0")+' · ΠΡΟΑΙΡΕΤΙΚΕΣ ΑΠΟΣΤΟΛΕΣ</span><small>'+items.filter(item=>completedMissionSteps.has(item.id)).length+'/'+items.length+'</small></summary>'+
        items.map(item=>{
          const done=completedMissionSteps.has(item.id),plan=getSideQuestTravelPlan(item);
          return '<article class="sidequest-card"><div class="sidequest-card-head"><strong>'+escapeHtml(item.title)+'</strong><span>'+escapeHtml(item.location||"")+'</span></div>'+
            '<p>'+escapeHtml(item.story||"")+'</p><details class="sidequest-route"><summary>Δες οδηγίες αποστολής</summary><p>'+escapeHtml(item.route||item.completion||"")+'</p></details>'+
            renderSideQuestAction("mission",item,done,false)+
            (plan.required?'<small class="sidequest-travel-note">Η μετάβαση από '+escapeHtml(plan.from)+' προς '+escapeHtml(plan.to)+' απαιτεί βήματα, χωρίς να καταναλώνει ημέρα της κύριας περιπέτειας.</small>':"")+
            ((item.rewards||[]).length?'<small class="sidequest-reward">ΑΝΤΑΜΟΙΒΗ: '+item.rewards.map(escapeHtml).join(" · ")+'</small>':"")+'</article>';
        }).join("")+'</details>';
    }).join("");
    const checklistGroups=(QUEST_DATA.optional_checklist||[]).map(group=>{
      const items=group.items||[],done=items.filter(item=>completedOptionalSteps.has(item.id)).length;
      return '<details class="sidequest-category-frame"><summary><span>'+escapeHtml(group.name||group.id)+'</span><small>'+done+'/'+items.length+'</small></summary>'+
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
    window.dispatchEvent(new Event("zelda:sidequest-context-updated"));
    if(preserveMissionsScroll){
      requestAnimationFrame(()=>{
        if(missionsUsesInnerScroll&&missionsScrollContainer){
          // Mobile: restore only the actual scrolling panel; do not touch window.
          missionsScrollContainer.scrollTop=savedMissionsContainerScrollTop;
        }else{
          // Desktop: the document/window is the scrolling surface.
          const root=document.documentElement;
          const previousBehavior=root.style.scrollBehavior;
          root.style.scrollBehavior="auto";
          window.scrollTo(0,savedMissionsScrollY);
          root.style.scrollBehavior=previousBehavior;
        }
      });
    }
  }

  // Read-only bridge for advisory UI. It never starts quests or changes game progress.
  window.ZeldaTraveler = window.ZeldaTraveler || {};
  window.ZeldaTraveler.hasAvailableSideQuestForStoryChoice=hasAvailableSideQuestForStoryChoice;
  window.ZeldaTraveler.refreshSideQuests=()=>renderMissions();
  window.ZeldaTraveler.getSideQuestReminderContext = function() {
    if(!Array.isArray(QUESTS)||!QUESTS.length||!QUEST_DATA)return {ready:false};
    const chapter=Math.max(1,Number(QUESTS[activeQuestIndex]?.chapter)||1);
    const candidates=[];
    QUESTS.forEach((quest,index)=>{
      if(Number(quest.chapter)>chapter||!isZeldaChapterUnlocked(index))return;
      (quest.missions||[]).filter(item=>item.kind==="optional").forEach(item=>{
        if(completedMissionSteps.has(item.id)||!sideQuestRequirementsMet(item))return;
        if(activeSideQuestType==="mission"&&activeSideQuestId===String(item.id))return;
        const rewards=Array.isArray(item.rewards)?item.rewards.filter(Boolean):[];
        if(!rewards.length)return;
        candidates.push({
          id:String(item.id),type:"mission",title:String(item.title||"Παράπλευρη αποστολή"),
          rewards:rewards.map(String),location:String(item.location||""),
          category:/sword|shield|mail|upgrade|armor|boots|glove|hammer|bow|hookshot/i.test(rewards.join(" "))?"upgrade":"equipment",
          target:getSideQuestTarget(item),
          progress:Math.max(0,Number(sideQuestProgressById[sideQuestProgressKey("mission",item.id)])||0)
        });
      });
    });
    const reminderChecklistGroups = new Set(["magic_medallions","equipment_upgrades","heart_containers"]);
    (QUEST_DATA.optional_checklist||[]).forEach(group=>{
      if(!reminderChecklistGroups.has(group.id))return;
      (group.items||[]).forEach(item=>{
        if(completedOptionalSteps.has(item.id)||!sideQuestRequirementsMet(item))return;
        if(activeSideQuestType==="checklist"&&activeSideQuestId===String(item.id))return;
        const reward=String(item.reward||item.name||"").trim();
        if(!reward)return;
        candidates.push({
          id:String(item.id),type:"checklist",title:String(item.name||item.title||"Παράπλευρη αποστολή"),
          rewards:[reward],location:String(item.location||""),
          category:/sword|shield|mail|upgrade|armor|boots|glove|hammer|bow|hookshot|magic/i.test(reward+" "+group.id)?"upgrade":"equipment",
          target:getSideQuestTarget(item),
          progress:Math.max(0,Number(sideQuestProgressById[sideQuestProgressKey("checklist",item.id)])||0)
        });
      });
    });
    return {
      ready:true,
      chapter,
      storyReady:chapter>1||completedChapters.has(1),
      activeSideQuest:!!activeSideQuestId,
      pending:candidates
    };
  };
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
    const normalize=value=>String(value||"").trim().toLocaleLowerCase("en").replace(/[\s_-]+/g,"");
    const requested=normalize(itemName);
    if(!requested)return false;
    const catalog=Array.isArray(QUEST_DATA.inventory_catalog)?QUEST_DATA.inventory_catalog:[];
    const catalogMatch=catalog.find(item=>normalize(item.id)===requested||normalize(item.name)===requested);
    const questItems=QUESTS.flatMap(quest=>quest.major_items||[]);
    const bossItems=(BATTLE_DATA.bosses||[]).flatMap(boss=>boss.helpful_items||[]);
    const known=[...questItems,...bossItems.flatMap(item=>[item.id,item.name]),...catalog.flatMap(item=>[item.id,item.name]),...inventoryArtSlots.flatMap(item=>[item.id,item.label,...(item.tokens||[])])];
    const matched=known.find(value=>normalize(value)===requested);
    if(!matched&&!catalogMatch)return false;
    const canonical=catalogMatch?.id||matched||itemName;
    unlockedItemNames.add(String(canonical));
    const alias=Object.entries(bossItemAliases).find(([key,value])=>normalize(key)===requested||normalize(value)===requested);
    if(alias)unlockedItemNames.add(catalogMatch?.id||alias[1]);
    localStorage.setItem("zeldaTravelerUnlockedItems",JSON.stringify([...unlockedItemNames]));
    queueGameStateSave();
    renderInventory();
    return true;
  }

  // Game/progress integration contract: call this only after the actual game confirms an item pickup.
  window.ZeldaTraveler = window.ZeldaTraveler || {};
  window.ZeldaTraveler.unlockItem = unlockItem;
  window.ZeldaTraveler.startSideQuest = startSideQuest;
  window.ZeldaTraveler.listSideQuestsAt = function(location){
    const normalize=value=>String(value||"").toLocaleLowerCase("el-GR").replace(/[^\p{L}\p{N}]+/gu,"");
    const target=normalize(location),items=[];
    const aliases={"villageofoutcasts":["thievestown","thieves"],"ganonstower":["pyramidofpower"],"deathmountain":["darkdeathmountain"]};
    const matchesLocation=value=>{
      const candidate=normalize(value);
      if(!target||!candidate)return false;
      if(candidate===target||candidate.startsWith(target)||candidate.includes(target))return true;
      return (aliases[target]||[]).some(alias=>candidate.includes(alias));
    };
    const activeChapter=Number(QUESTS[activeQuestIndex]?.chapter)||1;
    (QUESTS||[]).forEach(quest=>(quest.missions||[]).filter(item=>item.kind==="optional").forEach(item=>{
      if(!matchesLocation(item.location))return;
      const chapterAvailable=(Number(quest.chapter)||1)<=activeChapter;
      if(!chapterAvailable)return;
      items.push({type:"mission",id:String(item.id),title:item.title||"Υποαποστολή",description:item.story||item.objective||"",reward:(item.rewards||[]).join(" · "),completed:completedMissionSteps.has(String(item.id)),locked:!sideQuestRequirementsMet(item)});
    }));
    (QUEST_DATA.optional_checklist||[]).forEach(group=>(group.items||[]).forEach(item=>{
      if(!matchesLocation(item.location))return;
      items.push({type:"checklist",id:String(item.id),title:item.name||item.title||item.id,description:item.details||item.objective||"",reward:item.reward||"",completed:completedOptionalSteps.has(String(item.id)),locked:!sideQuestRequirementsMet(item)});
    }));
    return items;
  };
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
      // Tab navigation only switches views; it must not move the page or inner scroll panel.
    });
  });

  async function loadQuestIndex() {
    try {
      const response = await fetch(QUEST_INDEX_URL, { cache: "no-cache" });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const data = await response.json();
      if (!Array.isArray(data.main_quests) || data.main_quests.length !== 14) {
        throw new Error("Το quest index δεν περιέχει τα αναμενόμενα 14 κεφάλαια.");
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
  (async()=>{
    const bootStartedAt=performance.now();
    const bootMessage=document.getElementById("ztBootMessage");
    let dataTimedOut=false;
    try{
      // Only static game data gates the first screen. Account and Activity
      // network checks run in the background so a slow API cannot trap the user.
      await Promise.race([
        Promise.all([loadQuestIndex(),loadBattleAndScenes()]),
        new Promise(resolve=>window.setTimeout(()=>{dataTimedOut=true;resolve();},12000))
      ]);
      if(dataTimedOut&&bootMessage){
        bootMessage.textContent="Η φόρτωση καθυστερεί. Ανοίγουμε την περιπέτεια και συνεχίζουμε στο παρασκήνιο…";
      }
      initializeWelcomeMessage();
      window.__ztWelcomeReady = true;
      document.dispatchEvent(new Event("ztWelcomeReady"));
      Promise.resolve().then(()=>initializeZeldaPlayer()).catch(error=>{
        console.error("Zelda account initialization failed:",error);
      });
      Promise.resolve().then(()=>initializeZeldaActivity()).catch(error=>{
        console.error("Zelda Activity initialization failed:",error);
      });
      window.setInterval(()=>{
        if(getZeldaPlayerToken())syncZeldaActivitySteps().catch(error=>console.warn("Zelda activity refresh:",error));
        syncZeldaCloudStateIfNewer().catch(error=>console.warn("Zelda cloud refresh:",error));
      },30*1000);
    }catch(error){
      console.error("Zelda Traveler startup failed:",error);
      if(bootMessage)bootMessage.textContent="Κάποια δεδομένα δεν φόρτωσαν. Μπορείς να συνεχίσεις και να γίνει νέα προσπάθεια.";
    }finally{
      // Keep the opening screen visible for at least three seconds.
      // If the game data takes longer, the existing loading gate keeps it up.
      const minimumVisibleMs=2700;
      const elapsedMs=performance.now()-bootStartedAt;
      window.setTimeout(
        ()=>document.body.classList.remove("zt-loading"),
        Math.max(0,minimumVisibleMs-elapsedMs)
      );
    }
  })();
  document.addEventListener("visibilitychange",()=>{
    if(document.visibilityState==="visible"){syncZeldaActivitySteps();syncZeldaCloudStateIfNewer();}
  });
