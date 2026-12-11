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
        : index>0&&!isZeldaLoggedIn()
          ? "Για να συνεχίσεις μετά το πρώτο κεφάλαιο, δημιούργησε δωρεάν λογαριασμό ή συνδέσου."
          : chapter>=14
            ? "Η τελική περιπέτεια ξεκλειδώνει μετά από 30 ενεργές ημέρες με τουλάχιστον 2.000 βήματα. Πρόοδος: "+getCampaignDayNumber()+"/30."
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
    if(Number(battleState.goldenBees||0)>0)unlockedItemsStrip.innerHTML+='<span class="item-pill unlocked">🐝 Golden Bee × '+battleState.goldenBees+'</span>';
    if(Number(battleState.bombs||0)>0)unlockedItemsStrip.innerHTML+='<span class="item-pill unlocked">💣 Bombs × '+battleState.bombs+' / '+Number(battleState.maxBombs||10)+'</span>';
    if(Number(battleState.arrows||0)>0)unlockedItemsStrip.innerHTML+='<span class="item-pill unlocked">🏹 Arrows × '+battleState.arrows+' / '+Number(battleState.maxArrows||30)+'</span>';
    if(battleState.rupees>0)unlockedItemsStrip.innerHTML+='<span class="item-pill unlocked">🪙 Rupees × '+battleState.rupees+'</span>';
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
    const normalized=String(itemId||"").trim().toLocaleLowerCase("en");
    if(normalized==="bottle")return Number(battleState.bottles||0)>0;
    if(normalized==="bombs")return Number(battleState.bombs||0)>0||unlockedItemNames.has("Bombs");
    if(normalized==="arrows")return Number(battleState.arrows||0)>0||unlockedItemNames.has("Arrows");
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
    const currentChapter=Math.max(1,Number(QUESTS[activeQuestIndex]?.chapter)||1);
    const availableFrom=Math.max(1,Number(item?.available_from_chapter||item?.chapter)||1);
    if(currentChapter<availableFrom)return false;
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
    if(active&&progress>=target&&travelRemaining===0&&requirementsMet)return '<button type="button" class="side-quest-action complete" data-sidequest-complete="1">ΟΛΟΚΛΗΡΩΣΕ ΤΗΝ ΑΠΟΣΤΟΛΗ · '+progress.toLocaleString("el-GR")+' / '+target.toLocaleString("el-GR")+'</button>';
    if(active&&progress>=target&&travelRemaining===0&&!requirementsMet)return '<button type="button" class="side-quest-action" disabled>ΑΠΑΙΤΟΥΝΤΑΙ ΠΡΟΫΠΟΘΕΣΕΙΣ</button>';
    let label;
    if(active&&travelRemaining>0)label='ΜΕΤΑΒΑΣΗ · '+(Number(travel.progress)||0).toLocaleString("el-GR")+' / '+travelRequired.toLocaleString("el-GR")+' ΒΗΜΑΤΑ · ΧΩΡΙΣ ΑΠΩΛΕΙΑ ΗΜΕΡΑΣ';
    else if(active)label='ΕΝΕΡΓΗ ΑΠΟΣΤΟΛΗ · '+progress.toLocaleString("el-GR")+' / '+target.toLocaleString("el-GR")+' ΒΗΜΑΤΑ';
    else label=plan.required?'ΕΝΑΡΞΗ · ΜΕΤΑΒΑΣΗ ΜΕ ΒΗΜΑΤΑ':'ΕΝΑΡΞΗ ΑΠΟΣΤΟΛΗΣ';
    return '<button type="button" class="side-quest-action" data-sidequest-start="'+type+'" data-sidequest-id="'+escapeHtml(id)+'" '+((disabled||!requirementsMet)?'disabled':'')+'>'+label+'</button>';
  }
  function bindPendingStoryChoiceToSideQuest(value,type,id){
    const current=String(value||"");
    const marker=current.indexOf(":pending");
    if(marker<0)return current;
    const suffix=current.slice(marker+":pending".length);
    const allowedPart=suffix.startsWith(":")?suffix.slice(1).split(":")[0]:"";
    if(allowedPart){
      const allowed=allowedPart.split("|").filter(Boolean);
      if(allowed.length&&!allowed.includes(String(type)+"~"+String(id)))return current;
      return current+":"+String(type)+":"+String(id);
    }
    return current.endsWith(":pending")?current+":"+String(type)+":"+String(id):current;
  }
  function isMatchingPendingSideQuest(value,type,id){
    const current=String(value||"");
    const marker=current.indexOf(":pending");
    return marker>=0&&current.endsWith(":"+String(type)+":"+String(id));
  }
  window.ZeldaTraveler=window.ZeldaTraveler||{};
  window.ZeldaTraveler.bindPendingStoryChoice=bindPendingStoryChoiceToSideQuest;
  window.ZeldaTraveler.isSideQuestCompleted=function(key){
    const parts=String(key||"").split("~");
    if(parts.length!==2)return false;
    const [type,id]=parts;
    return type==="mission"?completedMissionSteps.has(id):type==="checklist"?completedOptionalSteps.has(id):type==="event"?completedStoryEvents.has(id):false;
  };
  function startSideQuest(type,id) {
    const item=findSideQuest(type,id);
    if(!item||!["mission","checklist","event"].includes(type))return false;
    if(type==="mission"&&completedMissionSteps.has(id))return false;
    if(type==="checklist"&&completedOptionalSteps.has(id))return false;
    if(type==="event"&&completedStoryEvents.has(id))return false;
    if(type!=="event"&&!sideQuestRequirementsMet(item))return false;
    if(activeSideQuestId&&(activeSideQuestId!==String(id)||activeSideQuestType!==type)){
      const status=document.getElementById("zeldaAccountStatus");
      if(status)status.textContent="Έχεις ήδη ενεργή προαιρετική αποστολή. Ολοκλήρωσέ την ή συνέχισέ την πριν ξεκινήσεις άλλη· η πρόοδός της παραμένει αποθηκευμένη.";
      return false;
    }
    const key=sideQuestProgressKey(type,id),plan=getSideQuestTravelPlan(item);
    const existing=sideQuestTravelProgressById[key];
    sideQuestTravelProgressById[key]=existing&&existing.from===plan.from&&existing.to===plan.to?existing:{from:plan.from,to:plan.to,required:plan.required,progress:0};
    activeSideQuestId=String(id);activeSideQuestType=type;
    const currentStoryScene=STORY_SCENES.filter(scene=>scene.chapter===Number(QUESTS[activeQuestIndex]?.chapter))[storySceneIndex];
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
      if(lower.includes("heart container")) {
        battleState.maxHearts=Math.min(20,Number(battleState.maxHearts)||Number(battleState.hearts)||3);
        battleState.maxHearts=Math.min(20,battleState.maxHearts+1);
        battleState.hearts=battleState.maxHearts;
      }
      if(lower.includes("bottle")){battleState.bottles=Math.min(4,(Number(battleState.bottles)||0)+1);unlockedItemNames.add("Bottle");}
      if(lower==="bombs"){battleState.bombs=Math.min(Number(battleState.maxBombs)||10,(Number(battleState.bombs)||0)+10);unlockedItemNames.add("Bombs");}
      if(lower==="arrows"){battleState.arrows=Math.min(Number(battleState.maxArrows)||30,(Number(battleState.arrows)||0)+10);unlockedItemNames.add("Arrows");}
      if(lower==="maximum 50 bombs"){battleState.maxBombs=50;battleState.bombs=Math.min(50,Number(battleState.bombs)||0);}
      if(lower==="maximum 70 arrows"){battleState.maxArrows=70;battleState.arrows=Math.min(70,Number(battleState.arrows)||0);}
      if(lower==="fairy"||lower==="fairy bottle") battleState.fairies=Math.min(4,(Number(battleState.fairies)||0)+1);
      const rupeeMatch=/rupees?\s*(\d+)/i.exec(reward);
      if(rupeeMatch) battleState.rupees=Math.max(0,(Number(battleState.rupees)||0)+Number(rupeeMatch[1]||0));
      const catalog=(QUEST_DATA.inventory_catalog||[]);
      const found=catalog.find(item=>String(item.name||"").toLocaleLowerCase("en")===lower || String(item.id||"").toLocaleLowerCase("en")===lower);
      if(found) unlockedItemNames.add(found.id);
      if(QUESTS.some(quest=>(quest.major_items||[]).some(item=>String(item).toLocaleLowerCase("en")===lower))) unlockedItemNames.add(reward);
      if(lower.includes("big key")) unlockedItemNames.add(reward);
      if(lower==="silver arrows"){unlockedItemNames.add("silver_arrows");unlockedItemNames.add("Silver Arrows");}
      if(["master sword","tempered sword","golden sword"].includes(lower)){unlockedItemNames.add(reward);unlockedItemNames.add("sword_upgrade");}
    }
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
    const missionRewards=mission.rewards||scene.rewards||[];
    grantZeldaRewards(missionRewards);
    const rewardKeys=new Set(missionRewards.map(value=>String(value||"").trim().toLocaleLowerCase("en")));
    for(const group of (QUEST_DATA.optional_checklist||[])){
      if(group.id!=="permanent_items")continue;
      for(const collectible of (group.items||[])){
        const key=String(collectible.reward||"").trim().toLocaleLowerCase("en");
        if(!key||!rewardKeys.has(key)||completedOptionalSteps.has(collectible.id))continue;
        completedOptionalSteps.add(collectible.id);
        recordChecklistStoryEvents(collectible);
      }
    }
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
    localStorage.setItem("zeldaTravelerCompletedOptionalSteps",JSON.stringify([...completedOptionalSteps]));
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
    if(type!=="event"&&!sideQuestRequirementsMet(item))return false;
    const key=sideQuestProgressKey(type,id);
    if((Number(sideQuestProgressById[key])||0)<getSideQuestTarget(item)) return false;
    const travelState=sideQuestTravelProgressById[key];
    if(travelState&&Number(travelState.progress||0)<Number(travelState.required||0))return false;
    if(type==="mission") {
      completedMissionSteps.add(id);
      grantZeldaRewards(item.rewards||[]);
      (item.event_ids||item.events||[]).forEach(eventId=>completedStoryEvents.add(eventId));
      for(const linkedId of (item.completes_checklist_ids||[])){
        const linked=findSideQuest("checklist",String(linkedId));
        if(!linked||completedOptionalSteps.has(String(linkedId)))continue;
        completedOptionalSteps.add(String(linkedId));
        recordChecklistStoryEvents(linked);
      }
      localStorage.setItem("zeldaTravelerCompletedMissionSteps",JSON.stringify([...completedMissionSteps]));
      localStorage.setItem("zeldaTravelerCompletedOptionalSteps",JSON.stringify([...completedOptionalSteps]));
    } else if(type==="checklist") {
      completedOptionalSteps.add(id);
      if(item.reward) grantZeldaRewards([item.reward]);
      if(Array.isArray(item.grants_items)&&item.grants_items.length)grantZeldaRewards(item.grants_items);
      recordChecklistStoryEvents(item);
      // A completed side quest can atomically award a linked checklist collectible.
      for(const linkedId of (item.completes_checklist_ids||[])){
        const linked=findSideQuest("checklist",String(linkedId));
        if(!linked||completedOptionalSteps.has(String(linkedId))||!sideQuestRequirementsMet(linked))continue;
        completedOptionalSteps.add(String(linkedId));
        if(linked.reward)grantZeldaRewards([linked.reward]);
        recordChecklistStoryEvents(linked);
      }
      for(const missionId of (item.completes_mission_ids||[])){
        const linkedMission=findSideQuest("mission",String(missionId));
        if(!linkedMission||completedMissionSteps.has(String(missionId)))continue;
        completedMissionSteps.add(String(missionId));
        for(const eventId of [...(linkedMission.event_ids||[]),...(linkedMission.events||[])])completedStoryEvents.add(eventId);
      }
      localStorage.setItem("zeldaTravelerCompletedMissionSteps",JSON.stringify([...completedMissionSteps]));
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
      storyChoiceSelections[currentStoryScene.id]=pendingChoice.split(":")[0];
      resolvedStoryChoice=true;
    }
    if(resolvedStoryChoice)localStorage.setItem("zeldaTravelerStoryChoices",JSON.stringify(storyChoiceSelections));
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
    const optionalMissionGroups=QUESTS.map((quest,questIndex)=>{
      if(!isZeldaChapterUnlocked(questIndex))return "";
      const items=(quest.missions||[]).filter(item=>item.kind==="optional");
      if(!items.length)return "";
      return '<details class="sidequest-group"><summary><span>ΚΕΦΑΛΑΙΟ '+String(quest.chapter).padStart(2,"0")+' · ΠΡΟΑΙΡΕΤΙΚΕΣ ΑΠΟΣΤΟΛΕΣ</span><small>'+items.filter(item=>completedMissionSteps.has(item.id)).length+'/'+items.length+'</small></summary>'+
        items.map(item=>{
          const done=completedMissionSteps.has(item.id),plan=getSideQuestTravelPlan(item);
          return '<article class="sidequest-card"><div class="sidequest-card-head"><strong>'+escapeHtml(item.title)+'</strong><span>'+escapeHtml(item.location||"")+'</span></div>'+
            '<p>'+escapeHtml(item.story||"")+'</p>'+(item.requires_items?.length?'<small class="sidequest-requirements">ΑΠΑΙΤΟΥΝΤΑΙ: '+item.requires_items.map(escapeHtml).join(" · ")+'</small>':"")+'<details class="sidequest-route"><summary>Δες οδηγίες αποστολής</summary><p>'+escapeHtml(item.route||item.completion||"")+'</p></details>'+
            renderSideQuestAction("mission",item,done,false)+
            (plan.required?'<small class="sidequest-travel-note">Η μετάβαση από '+escapeHtml(plan.from)+' προς '+escapeHtml(plan.to)+' απαιτεί βήματα, χωρίς να καταναλώνει ημέρα της κύριας περιπέτειας.</small>':"")+
            ((item.rewards||[]).length?'<small class="sidequest-reward">ΑΝΤΑΜΟΙΒΗ: '+item.rewards.map(escapeHtml).join(" · ")+'</small>':"")+'</article>';
        }).join("")+'</details>';
    }).join("");
    const checklistGroups=(QUEST_DATA.optional_checklist||[]).map(group=>{
      const items=group.items||[],done=items.filter(item=>completedOptionalSteps.has(item.id)).length;
      const currentChapter=Math.max(1,Number(QUESTS[activeQuestIndex]?.chapter)||1);
      return '<details class="sidequest-group"><summary><span>'+escapeHtml(group.name||group.id)+'</span><small>'+done+'/'+items.length+'</small></summary>'+
        items.map(item=>{
          const complete=completedOptionalSteps.has(item.id),plan=getSideQuestTravelPlan(item);
          return '<article class="sidequest-card"><div class="sidequest-card-head"><strong>'+escapeHtml(item.name||item.title||item.id)+'</strong><span>'+escapeHtml(item.location||"")+'</span></div>'+
            '<p>'+escapeHtml(item.details||item.objective||"")+'</p>'+
            (item.requires_items?.length?'<small class="sidequest-requirements">ΑΠΑΙΤΟΥΝΤΑΙ: '+item.requires_items.map(escapeHtml).join(" · ")+'</small>':"")+
            (Number(item.available_from_chapter||1)>currentChapter?'<small class="sidequest-requirements">ΔΙΑΘΕΣΙΜΗ ΑΠΟ ΤΟ ΚΕΦΑΛΑΙΟ '+String(item.available_from_chapter)+'</small>':"")+
            renderSideQuestAction("checklist",item,complete,!sideQuestRequirementsMet(item))+
            (plan.required?'<small class="sidequest-travel-note">Απαιτείται μία ημέρα μετακίνησης από '+escapeHtml(plan.from)+' προς '+escapeHtml(plan.to)+'.</small>':"")+
            (item.reward?'<small class="sidequest-reward">ΑΝΤΑΜΟΙΒΗ: '+escapeHtml(item.reward)+'</small>':"")+'</article>';
        }).join("")+'</details>';
    }).join("");
    sideMissionList.innerHTML='<div class="sidequest-current-location">ΤΡΕΧΟΥΣΑ ΠΕΡΙΟΧΗ LINK · '+escapeHtml(getCurrentAdventureLocation()||"Άγνωστη περιοχή")+'</div>'+(optionalMissionGroups+checklistGroups||'<p class="sidequest-empty">Δεν υπάρχουν διαθέσιμες προαιρετικές αποστολές.</p>');
    window.dispatchEvent(new Event("zelda:sidequest-context-updated"));
  }

  // Read-only bridge for advisory UI. It never starts quests or changes game progress.
  window.ZeldaTraveler = window.ZeldaTraveler || {};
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
    const known=[...questItems,...bossItems.flatMap(item=>[item.id,item.name]),...catalog.flatMap(item=>[item.id,item.name])];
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
  (async()=>{
    const bootMessage=document.getElementById("ztBootMessage");
    let dataTimedOut=false;
    try{
      // Only static game data gates the first screen. Account and Activity
      // network checks run in the background so a slow API cannot trap the user.
      await Promise.race([
        (async()=>{const questDataReady=loadQuestIndex();await Promise.all([questDataReady,loadBattleAndScenes(questDataReady)]);})(),
        new Promise(resolve=>window.setTimeout(()=>{dataTimedOut=true;resolve();},12000))
      ]);
      if(dataTimedOut&&bootMessage){
        bootMessage.textContent="Η φόρτωση καθυστερεί. Ανοίγουμε την περιπέτεια και συνεχίζουμε στο παρασκήνιο…";
      }
      initializeWelcomeMessage();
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
      window.setTimeout(()=>document.body.classList.remove("zt-loading"),dataTimedOut?900:450);
    }
  })();
  document.addEventListener("visibilitychange",()=>{
    if(document.visibilityState==="visible"){syncZeldaActivitySteps();syncZeldaCloudStateIfNewer();}
  });
