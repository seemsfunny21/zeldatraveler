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
    markStorySceneOpened(zeldaLocalDate(),STORY_SCENES.filter(scene=>scene.chapter===Number(QUESTS[index]?.chapter)||index+1)[0]?.id||"");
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

    renderStoryScene();
    applyPendingZeldaActivitySteps();
  }

  // SPEC §14: no Previous/Next buttons. Tapping the scene uses the same
  // progression gate (advanceStoryScene) as the two story choices.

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
    {id:"Green Tunic",label:"Tunic",asset:"39_green_tunic.png",x:509,y:211,w:37,h:42,tokens:["Green Tunic","Blue Mail","Red Mail"]},
    {id:"Mushroom",label:"Mushroom",asset:"42_mushroom.png",x:393,y:281,w:37,h:42,tokens:["Mushroom"]},
    {id:"Golden Bee",label:"Golden Bee",asset:"43_bee_or_bird_cage.png",x:451,y:278,w:37,h:42,tokens:["Golden Bee","Good Bee","Bee","Bird's Cage"]},
    {id:"Super Bomb",label:"Super Bomb",asset:"44_super_bomb.png",x:509,y:278,w:37,h:42,tokens:["Super Bomb"]}
  ];
  function inventoryNormalize(value){return String(value||"").toLocaleLowerCase("en").replace(/[\s_-]+/g,"");}
  function inventoryItemUnlocked(item){
    if(item.id==="Green Tunic")return true; // αρχικός εξοπλισμός από την αρχή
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
  // Bottle contents are derived from battleState on every render, so a
  // purchase, a use in battle/shop, a reward or a reload/sync immediately
  // changes the bottle image in Items: red/green/blue potion, bee, golden
  // bee or fairy fill the owned bottles in that order; the rest stay empty.
  function bottleContents(){
    const owned=Math.max(Number(battleState.bottles)||0,unlockedItemNames.has("Bottle ×2")?2:0);
    const kinds=[
      ["red-potion","Red Potion","Κόκκινο φίλτρο",battleState.potions?.red],
      ["green-potion","Green Potion","Πράσινο φίλτρο",battleState.potions?.green],
      ["blue-potion","Blue Potion","Μπλε φίλτρο",battleState.potions?.blue],
      ["bee","Bee","Μέλισσα",battleState.bees],
      ["golden-bee","Golden Bee","Χρυσή μέλισσα",battleState.goldenBees],
      ["fairy-bottle","Fairy","Νεράιδα",battleState.fairies]
    ];
    const contents=[];
    for(const [slug,detailKey,label,count] of kinds)
      for(let i=0;i<Math.max(0,Math.floor(Number(count)||0));i++)contents.push({slug,detailKey,label});
    return contents.slice(0,Math.max(0,Math.min(4,owned)));
  }
  function bottleContentFor(item){
    if(!item?.bottleIndex)return null;
    return bottleContents()[item.bottleIndex-1]||null;
  }
  function inventoryItemSlug(name){return String(name||"").toLocaleLowerCase("en").replace(/['’]/g,"").replace(/×/g,"x").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");}
  function inventoryAssetUrl(item){
    // HD pixel-art item portraits (user-approved samples); PNG fallback via onerror.
    // Distinct slots (each Bottle/Crystal/Pendant and the Lantern) show their
    // own image; detailKey still drives the shared description text.
    const content=bottleContentFor(item);
    if(content)return "./images/items/"+content.slug+".svg";
    const imageKey=(item.bottleIndex||/^(Crystal|Pendant of) /.test(item.id)||item.id==="Lantern")?item.id:inventoryDetailKey(item);
    return "./images/items/"+inventoryItemSlug(imageKey)+".svg";
  }
  function inventoryFallbackUrl(item){return "./assets/items/"+item.asset;}
  function inventoryDetailKey(item){
    const content=bottleContentFor(item);
    if(content)return content.detailKey;
    if(item.id==="Fighter's Sword"){
      for(const key of ["Golden Sword","Tempered Sword","Master Sword"])if(unlockedItemNames.has(key))return key;
    }
    if(item.id==="Fighter's Shield"){
      for(const key of ["Mirror Shield","Red Shield"])if(unlockedItemNames.has(key))return key;
    }
    if(item.id==="Boomerang"&&unlockedItemNames.has("Magical Boomerang"))return "Magical Boomerang";
    if(item.id==="Bow"&&unlockedItemNames.has("Silver Arrows"))return "Silver Arrows";
    if(item.id==="Power Glove"&&unlockedItemNames.has("Titan's Mitt"))return "Titan's Mitt";
    if(item.id==="Green Tunic"&&unlockedItemNames.has("Red Mail"))return "Red Mail";
    if(item.id==="Green Tunic"&&unlockedItemNames.has("Blue Mail"))return "Blue Mail";
    return item.detailKey||item.id;
  }
  function renderInventoryArtLights(){
    const board=document.getElementById("inventoryArtBoard");
    const layer=document.getElementById("inventoryArtLights");
    if(!board||!layer)return;
    /* Πάνω τετράγωνο πλαίσιο εξοπλισμού (2026-12-27, σχέδιο αναφοράς
       Άγγελου): κεντρικός Link σε οβάλ, εξοπλισμός γύρω σε style01
       πλαίσια. Μόνο αποκτημένα/canonical αντικείμενα δείχνουν εικόνα·
       τα κλειδωμένα μένουν άδεια πλαίσια χωρίς αποκάλυψη. Το κάτω grid
       αντικειμένων δεν αλλάζει. */
    board.classList.add("inventory-hero-board");
    const byId=id=>inventoryArtSlots.find(item=>item.id===id);
    const slot=id=>{
      const item=byId(id);if(!item)return "";
      const unlocked=inventoryItemUnlocked(item);
      const detailKey=inventoryDetailKey(item);
      const label=unlocked?escapeHtml(detailKey):"Κλειδωμένο";
      const image=unlocked?'<span class="inventory-item-art inventory-item-art-image" aria-hidden="true"><img src="'+escapeHtml(inventoryAssetUrl(item))+'" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=\''+escapeHtml(inventoryFallbackUrl(item))+'\'"></span>':'<span class="zt-hero-slot-empty" aria-hidden="true">?</span>';
      return '<button type="button" class="zt-hero-slot '+(unlocked?'unlocked':'locked')+'" title="'+label+'" data-item-key="'+escapeHtml(item.id)+'" data-item-asset="'+escapeHtml(item.asset)+'" data-item-id="'+(unlocked?escapeHtml(detailKey):'')+'" data-item-description-key="'+(unlocked?escapeHtml(detailKey):'')+'" aria-label="'+(unlocked?'Πληροφορίες: '+escapeHtml(detailKey)+' · αποκτήθηκε':'Κλειδωμένο αντικείμενο')+'" '+(unlocked?'':'disabled')+'>'+image+'</button>';
    };
    const mini=id=>{
      const item=byId(id);if(!item)return "";
      const unlocked=inventoryItemUnlocked(item);
      const detailKey=inventoryDetailKey(item);
      const image=unlocked?'<span class="inventory-item-art inventory-item-art-image" aria-hidden="true"><img src="'+escapeHtml(inventoryAssetUrl(item))+'" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=\''+escapeHtml(inventoryFallbackUrl(item))+'\'"></span>':'<span class="zt-hero-slot-empty" aria-hidden="true">·</span>';
      return '<button type="button" class="zt-hero-mini '+(unlocked?'unlocked':'locked')+'" data-item-key="'+escapeHtml(item.id)+'" data-item-asset="'+escapeHtml(item.asset)+'" data-item-id="'+(unlocked?escapeHtml(detailKey):'')+'" data-item-description-key="'+(unlocked?escapeHtml(detailKey):'')+'" aria-label="'+(unlocked?'Πληροφορίες: '+escapeHtml(detailKey)+' · αποκτήθηκε':'Κλειδωμένο αντικείμενο')+'" '+(unlocked?'':'disabled')+'>'+image+'</button>';
    };
    const tunicItem=byId("Green Tunic");
    const tunicName=tunicItem?inventoryDetailKey(tunicItem):"Green Tunic";
    const hearts=Math.max(0,Math.min(20,Math.floor(Number(battleState.hearts)||0)));
    const maxHearts=Math.max(hearts,Math.min(20,Math.floor(Number(battleState.maxHearts)||hearts)));
    const heartsHtml=window.ZeldaBattleHistory.heartsHtml(hearts,maxHearts);
    layer.innerHTML=
      '<div class="zt-hero-equipment" aria-label="Εξοπλισμός σε πλαϊνές στήλες γύρω από τον Link">'+
        '<div class="zt-hero-rail zt-hero-rail-left">'+
          slot("Fighter\'s Sword")+slot("Fighter\'s Shield")+slot("Pegasus Boots")+slot("Power Glove")+
        '</div>'+
        '<div class="zt-hero-center"><div class="zt-hero-oval"><img src="./images/link-battle.svg" alt="Link με τον εξοπλισμό του" loading="lazy"></div>'+
          '<p class="zt-hero-tunic">'+escapeHtml(tunicName)+'</p></div>'+
        '<div class="zt-hero-rail zt-hero-rail-right">'+
          slot("Green Tunic")+slot("Magic Mirror")+slot("Zora\'s Flippers")+slot("Moon Pearl")+
        '</div>'+
      '</div>'+
      '<p class="zt-hero-vitals"><span class="zt-hero-hearts" aria-label="'+hearts+' από '+maxHearts+' καρδιές, συνολικά 20 θέσεις">'+heartsHtml+'</span></p>'+
      '<p class="zt-hero-rupees">🪙 '+Math.max(0,Math.floor(Number(battleState.rupees)||0)).toLocaleString("el-GR")+'</p>'+
      '<div class="zt-hero-collection" aria-label="Μενταγιόν και κρύσταλλοι">'+
        ["Pendant of Courage","Pendant of Power","Pendant of Wisdom","Crystal 1","Crystal 2","Crystal 3","Crystal 4","Crystal 5","Crystal 6","Crystal 7"].map(mini).join("")+
      '</div>';
  }
  function renderInventory(){
    if(!QUESTS.length)return;
    window.ensureZeldaSwordShieldForCurrentProgress?.();
    const allItems=inventoryArtSlots;
    const num=value=>Math.max(0,Math.floor(Number(value)||0));
    const consumableInfo=item=>{
      if(item.id==="Bombs")return{label:"Βόμβες",quantity:num(battleState.bombs)+" / "+Math.max(10,num(battleState.maxBombs)||10)};
      if(item.bottleIndex){const content=bottleContentFor(item);return{label:content?content.label:"Άδειο μπουκάλι",quantity:"1 / 1"};}
      if(item.id==="Golden Bee")return{label:"Χρυσή μέλισσα",quantity:num(battleState.goldenBees)+" / 1"};
      if(item.id==="Super Bomb")return{label:"Υπερβόμβα",quantity:"1 / 1"};
      if(item.id==="Bow")return{quantity:num(battleState.arrows)+" / "+Math.max(30,num(battleState.maxArrows)||30)};
      return null;
    };
    const consumableIds=new Set(["Bombs","Golden Bee","Super Bomb"]);
    const isConsumable=item=>consumableIds.has(item.id)||Boolean(item.bottleIndex);
    const consumables=allItems.filter(item=>isConsumable(item)&&inventoryItemUnlocked(item));
    const rest=allItems.filter(item=>!consumables.includes(item));
    const card=item=>{
      const unlocked=inventoryItemUnlocked(item);
      const detailKey=inventoryDetailKey(item);
      const icon=unlocked?'<span class="inventory-item-art inventory-item-art-image" aria-hidden="true"><img src="'+escapeHtml(inventoryAssetUrl(item))+'" alt="" loading="lazy" decoding="async" onerror="this.onerror=null;this.src=\''+escapeHtml(inventoryFallbackUrl(item))+'\'"></span>':'<span class="inventory-item-art inventory-item-art-hidden" aria-hidden="true"></span>';
      const content=unlocked?bottleContentFor(item):null;
      const info=unlocked?consumableInfo(item):null;
      const label=unlocked?escapeHtml(info?.label||item.label):"Άγνωστο";
      const state=info?.quantity||"ΑΠΟΚΤΗΘΗΚΕ";
      return '<button type="button" class="inventory-item-card '+(unlocked?'unlocked':'locked')+'" data-item-key="'+escapeHtml(item.id)+'" data-item-asset="'+escapeHtml(item.asset)+'" data-item-id="'+(unlocked?escapeHtml(detailKey):'')+'" data-item-description-key="'+(unlocked?escapeHtml(detailKey):'')+'"'+(item.bottleIndex?' data-bottle-content="'+escapeHtml(content?content.slug:"empty")+'"':'')+' aria-label="'+(unlocked?'Πληροφορίες: '+label+' · '+escapeHtml(state):'Κλειδωμένο αντικείμενο')+'" '+(unlocked?'':'disabled')+'>'+icon+'<span class="inventory-item-name">'+label+'</span><span class="inventory-item-state">'+(unlocked?escapeHtml(state):'ΚΛΕΙΔΩΜΕΝΟ')+'</span></button>';
    };
    unlockedItemsStrip.innerHTML=
      '<section class="inventory-consumables" aria-label="Αναλώσιμα που έχεις τώρα">'+
        '<h3 class="inventory-section-title">ΑΝΑΛΩΣΙΜΑ</h3>'+
        (consumables.length
          ?'<div class="inventory-item-grid inventory-consumables-grid">'+consumables.map(card).join("")+'</div>'
          :'<p class="inventory-consumables-empty">Δεν έχεις ακόμη αναλώσιμα.</p>')+
      '</section>'+
      '<section class="inventory-rest" aria-label="Υπόλοιπα αντικείμενα">'+
        '<h3 class="inventory-section-title">ΥΠΟΛΟΙΠΑ ΑΝΤΙΚΕΙΜΕΝΑ</h3>'+
        '<div class="inventory-item-grid">'+rest.map(card).join("")+'</div>'+
      '</section>';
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
  const normalizeZeldaItemId=value=>String(value||"").toLocaleLowerCase("en").replace(/[^a-z0-9]/g,"");
  const permanentItemProgressEvents=Object.freeze({
    lamp:["lamp_obtained"],
    lantern:["lamp_obtained"],
    mushroom:["mushroom_obtained"],
    magicpowder:["magic_powder_obtained"],
    halfmagic:["half_magic_obtained"],
    fighterssword:["fighter_sword_obtained"],
    fightersshield:["fighter_shield_obtained"],
    zorasflippers:["zora_flippers_obtained"],
    ethermedallion:["ether_medallion_obtained"],
    quakemedallion:["quake_medallion_obtained"],
    bombosmedallion:["bombos_medallion_obtained"],
    boomerang:["boomerang_obtained"],
    firerod:["fire_rod_obtained"],
    caneofsomaria:["cane_of_somaria_obtained"],
    icerod:["ice_rod_obtained"],
    bow:["bow_obtained"],
    mastersword:["master_sword_claimed","master_sword_obtained"],
    powerglove:["power_glove_obtained"],
    moonpearl:["moon_pearl_obtained"],
    magichammer:["magic_hammer_obtained"],
    titansmitt:["titans_mitt_obtained"],
    hookshot:["hookshot_obtained"],
    pegasusboots:["pegasus_boots_obtained"],
    magicmirror:["magic_mirror_obtained"],
    shovel:["shovel_obtained"],
    flute:["flute_obtained"],
    temperedsword:["tempered_sword_obtained"],
    goldensword:["golden_sword_obtained"],
    redshield:["red_shield_obtained"],
    mirrorshield:["mirror_shield_obtained"],
    bluemail:["blue_mail_obtained"],
    redmail:["red_mail_obtained"],
    magicalboomerang:["magical_boomerang_obtained"],
    silverarrows:["silver_arrows_obtained"],
    bigkey:["big_key_obtained"],
    icepalacebigkey:["ice_palace_big_key_obtained"],
    turtlerockbigkey:["turtle_rock_big_key_obtained"],
    ganonstowerbigkey:["ganons_tower_big_key_obtained"]
  });
  function getZeldaItemProgressEvents(itemName){
    return permanentItemProgressEvents[normalizeZeldaItemId(itemName)]||[];
  }
  function hasUnlockedItem(itemId) {
    const key=normalizeZeldaItemId(itemId);
    if(["fighterssword","mastersword","temperedsword","goldensword","swordupgrade","fightersshield","redshield","mirrorshield"].includes(key))window.ensureZeldaSwordShieldForCurrentProgress?.();
    if(key==="bottle"&&Number(battleState.bottles||0)>0)return true;
    const matches=value=>normalizeZeldaItemId(value)===key;
    const alias=Object.entries(bossItemAliases).find(([name,canonical])=>matches(name)||matches(canonical));
    return [...unlockedItemNames].some(matches) ||
      (!!alias&&(unlockedItemNames.has(alias[0])||[...unlockedItemNames].some(matches)));
  }
  function sideQuestProgressKey(type,id) { return String(type)+":"+String(id); }

  // Regional mini-stories (2026-12-27): one offered story per unlocked
  // region, three stages, progress only from the 5,000 exploration steps
  // (above 5,000 story + 2,000 bonus). The definition is encoded in the id
  // so an active story survives reload/cloud/next day exactly, with no save
  // schema change and no canonical item ever offered or granted.
  const REGIONAL_LOCATIONS=["Link's House","Hyrule Castle","Sanctuary","Kakariko Village","Eastern Hyrule","Desert of Mystery","Death Mountain","Lost Woods","Dark World","Palace of Darkness","Great Swamp","Skull Woods","Village of Outcasts","Pyramid Shop","Ice Palace","Misery Mire","Ganon's Tower","Lake Hylia","Skeleton Forest","Lake of Ill Omen","Ice Lake","Magic Shop","Zora's Domain","Haunted Grove","Graveyard","Turtle Rock","Bomb Shop"];
  const REGIONAL_DARK=new Set(["Dark World","Palace of Darkness","Great Swamp","Skull Woods","Village of Outcasts","Pyramid Shop","Ice Palace","Misery Mire","Ganon's Tower","Skeleton Forest","Lake of Ill Omen","Ice Lake","Turtle Rock","Bomb Shop"]);
  const REGIONAL_ENEMIES=[
    {id:"octorok",name:"Octorok",world:"light",difficulty:1,minChapter:1,locations:["Link's House","Hyrule Castle","Eastern Hyrule","Lake Hylia","Kakariko Village"]},
    {id:"moblin",name:"Moblin",world:"light",difficulty:2,minChapter:1,locations:["Lost Woods","Kakariko Village","Haunted Grove","Sanctuary","Skeleton Forest","Village of Outcasts"]},
    {id:"leever",name:"Leever",world:"light",difficulty:2,minChapter:2,locations:["Desert of Mystery","Eastern Hyrule","Lake Hylia"]},
    {id:"zora",name:"Zora",world:"light",difficulty:3,minChapter:3,locations:["Zora's Domain","Lake Hylia","Magic Shop"]},
    {id:"hinox",name:"Hinox",world:"dark",difficulty:3,minChapter:6,locations:["Dark World","Great Swamp","Skull Woods","Village of Outcasts","Pyramid Shop"]},
    {id:"pikit",name:"Pikit",world:"dark",difficulty:3,minChapter:7,locations:["Skeleton Forest","Skull Woods","Village of Outcasts","Dark World"]},
    {id:"stalfos",name:"Stalfos",world:"dark",difficulty:4,minChapter:8,locations:["Ice Palace","Ice Lake","Lake of Ill Omen","Turtle Rock","Ganon's Tower"]},
    {id:"gibdo",name:"Gibdo",world:"dark",difficulty:4,minChapter:9,locations:["Misery Mire","Great Swamp","Graveyard","Dark World","Palace of Darkness"]}
  ];
  const regionalSlug=value=>String(value||"").toLocaleLowerCase("en").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  const regionalHash=text=>{let h=2166136261;for(const ch of String(text)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)>>>0;}return h>>>0;};
  const regionalToday=()=>typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10);
  const regionalChapter=()=>Math.max(1,Math.min(14,Number(QUESTS[activeQuestIndex]?.chapter)||1));
  function regionalRewardOptions(chapter,index){
    const options=[{code:"rupees"+(30+chapter*10+index*10),label:(30+chapter*10+index*10)+" Rupees"},
      {code:"heart1",label:"+1 καρδιά (αν λείπει· αλλιώς 30 Rupees)"},
      {code:"info",label:"Πληροφορία για την περιοχή + 20 Rupees"}];
    if(hasUnlockedItem("Bow"))options.push({code:"arrows10",label:"+10 βέλη"});
    if(hasUnlockedItem("Bombs"))options.push({code:"bombs5",label:"+5 βόμβες"});
    if(["Fire Rod","Ice Rod","Cane of Somaria","Cane of Byrna","Magic Powder"].some(item=>hasUnlockedItem(item)))options.push({code:"magic",label:"Γέμισμα μαγικής ενέργειας"});
    const filled=(Number(battleState.fairies)||0)+(Number(battleState.bees)||0)+(Number(battleState.goldenBees)||0)+Object.values(battleState.potions||{}).reduce((sum,n)=>sum+(Number(n)||0),0);
    if((Number(battleState.bottles)||0)>filled)options.push({code:"fairy",label:"Νεράιδα σε άδειο μπουκάλι"});
    return options;
  }
  function regionalDefinitionFromId(id){
    const match=/^regional_(\d{8})_([a-z0-9-]+)_([0-2])_ch(\d{1,2})_([a-z0-9]+)_([a-z]+)$/.exec(String(id||""));
    if(!match)return null;
    const location=REGIONAL_LOCATIONS.find(name=>regionalSlug(name)===match[2]);
    if(!location)return null;
    const date=match[1].slice(0,4)+"-"+match[1].slice(4,6)+"-"+match[1].slice(6,8);
    const index=Number(match[3]),chapter=Math.max(1,Math.min(14,Number(match[4])||1)),rewardCode=match[5];
    const enemy=REGIONAL_ENEMIES.find(item=>item.id===match[6])||REGIONAL_ENEMIES[0];
    const total=Math.min(3300,1200+chapter*150+index*200);
    const stageSteps=[Math.round(total*0.4/50)*50,Math.round(total*0.35/50)*50,0];
    stageSteps[2]=total-stageSteps[0]-stageSteps[1];
    const rewardLabel=rewardCode.startsWith("rupees")?rewardCode.slice(6)+" Rupees":
      {heart1:"+1 καρδιά (αν λείπει· αλλιώς 30 Rupees)",info:"Πληροφορία για την περιοχή + 20 Rupees",arrows10:"+10 βέλη",bombs5:"+5 βόμβες",magic:"Γέμισμα μαγικής ενέργειας",fairy:"Νεράιδα σε άδειο μπουκάλι"}[rewardCode]||"30 Rupees";
    const seeds=[
      ["Το χαμένο ίχνος","Ένας ταξιδιώτης έχασε το σημάδι του μονοπατιού","ακολουθείς τα ίχνη χωρίς να βγεις από την περιοχή","φτάνεις στο παλιό σημάδι και το στήνεις ξανά"],
      ["Το σβησμένο φανάρι","Το φανάρι της διαδρομής έσβησε και οι περαστικοί διστάζουν","ψάχνεις στεγνό ξύλο και ίχνη από παλιά φωτιά","ανάβεις το φανάρι για όσους περνούν"],
      ["Η κλειστή πύλη","Μια μικρή πύλη έπεσε και έκλεισε το πέρασμα","ελέγχεις τους μεντεσέδες και καθαρίζεις το μονοπάτι","σηκώνεις την πύλη και ανοίγεις ξανά τον δρόμο"],
      ["Το μήνυμα στον άνεμο","Ένα μήνυμα χάθηκε στον άνεμο της περιοχής","ακολουθείς τα κομμάτια του από σημείο σε σημείο","παραδίδεις το μήνυμα ολόκληρο"],
      ["Η σπασμένη γέφυρα","Λίγες σανίδες λείπουν από ένα μικρό πέρασμα","μαζεύεις γερά κλαδιά και δένεις το πέρασμα","δοκιμάζεις τη γέφυρα και τη αφήνεις ασφαλή"],
      ["Ο ήχος στο σκοτάδι","Ένας παράξενος ήχος ανησυχεί όσους περνούν","πλησιάζεις προσεκτικά και εντοπίζεις την πηγή του","ησυχάζει η περιοχή και ο δρόμος ανοίγει"]
    ];
    const seed=seeds[regionalHash(date+"|"+location+"|"+index)%seeds.length];
    const modeBonus=Math.max(0,Math.min(2,Number(window.ZeldaGameModes?.getProfile?.().enemyDifficultyBonus)||0));
    const difficulty=Math.min(5,enemy.difficulty+modeBonus);
    return {id:String(id),type:"regional",regional:true,location,date,index,chapter,rewardCode,reward:rewardLabel,
      title:seed[0]+" · "+location,description:seed[1]+" στο "+location+".",
      step_target:total,cost:total,enemyId:enemy.id,enemyName:enemy.name,difficulty,
      step_stages:[
        {title:"Στάδιο 1 · "+seed[2],target:stageSteps[0]},
        {title:"Στάδιο 2 · "+enemy.name+" · δυσκολία "+difficulty+"/5",target:stageSteps[1]},
        {title:"Στάδιο 3 · "+seed[3],target:stageSteps[2]}
      ]};
  }
  function regionalOfferForLocation(location){
    const name=REGIONAL_LOCATIONS.find(item=>item===String(location||"").trim());
    if(!name)return null;
    if(typeof window.ZeldaWorldTravel?.isLocationUnlocked==="function"&&!window.ZeldaWorldTravel.isLocationUnlocked(name))return null;
    if(activeSideQuestType==="regional"&&activeSideQuestId){
      const active=regionalDefinitionFromId(activeSideQuestId);
      if(active&&active.location===name)return active;
    }
    const today=regionalToday(),prefix="regional_"+today.replace(/-/g,"")+"_"+regionalSlug(name)+"_";
    const completedToday=[...completedStoryEvents].filter(id=>id.startsWith(prefix)).length;
    if(completedToday>=3)return null;
    const chapter=regionalChapter(),index=completedToday;
    const dark=REGIONAL_DARK.has(name);
    const enemies=REGIONAL_ENEMIES.filter(enemy=>enemy.minChapter<=chapter&&enemy.world===(dark?"dark":"light")&&(enemy.locations.includes(name)||chapter>=enemy.minChapter));
    const localEnemies=enemies.filter(enemy=>enemy.locations.includes(name));
    const pool=localEnemies.length?localEnemies:enemies.length?enemies:[REGIONAL_ENEMIES[dark?4:0]];
    const seed=regionalHash(today+"|"+name+"|"+index+"|ch"+chapter);
    const enemy=pool[seed%pool.length];
    const rewards=regionalRewardOptions(chapter,index);
    const reward=rewards[Math.floor(seed/pool.length)%rewards.length];
    const id=prefix+index+"_ch"+chapter+"_"+reward.code+"_"+enemy.id;
    if(completedStoryEvents.has(id))return null;
    return regionalDefinitionFromId(id);
  }
  function regionalProgress(item){
    const key=sideQuestProgressKey("regional",item.id);
    const progress=Math.min(item.step_target,Math.max(0,Number(sideQuestProgressById[key])||0));
    let left=progress,stageIndex=3;
    const stages=item.step_stages.map((stage,i)=>{
      const done=Math.min(stage.target,Math.max(0,left));left-=done;
      if(stageIndex===3&&done<stage.target)stageIndex=i;
      return {...stage,progress:done,done:done>=stage.target};
    });
    return {progress,stages,stageIndex:Math.min(2,stageIndex),ready:progress>=item.step_target};
  }
  function grantRegionalReward(item){
    const code=item.rewardCode;
    if(code.startsWith("rupees"))battleState.rupees=Math.max(0,Number(battleState.rupees||0))+Math.max(0,Number(code.slice(6))||0);
    else if(code==="heart1"){
      if(Number(battleState.hearts||0)<Number(battleState.maxHearts||3))battleState.hearts=Math.min(Number(battleState.maxHearts||3),Number(battleState.hearts||0)+1);
      else battleState.rupees=Math.max(0,Number(battleState.rupees||0))+30;
    }else if(code==="arrows10"&&hasUnlockedItem("Bow"))battleState.arrows=Math.min(Number(battleState.maxArrows||30),Number(battleState.arrows||0)+10);
    else if(code==="bombs5"&&hasUnlockedItem("Bombs"))battleState.bombs=Math.min(Number(battleState.maxBombs||10),Number(battleState.bombs||0)+5);
    else if(code==="magic"&&["Fire Rod","Ice Rod","Cane of Somaria","Cane of Byrna","Magic Powder"].some(name=>hasUnlockedItem(name)))battleState.magicPower=Number(battleState.maxMagic||100);
    else if(code==="fairy"){
      const filled=(Number(battleState.fairies)||0)+(Number(battleState.bees)||0)+(Number(battleState.goldenBees)||0)+Object.values(battleState.potions||{}).reduce((sum,n)=>sum+(Number(n)||0),0);
      if((Number(battleState.bottles)||0)>filled)battleState.fairies=Math.min(4,Number(battleState.fairies||0)+1);
      else battleState.rupees=Math.max(0,Number(battleState.rupees||0))+30;
    }else battleState.rupees=Math.max(0,Number(battleState.rupees||0))+(code==="info"?20:30);
    localStorage.setItem("zeldaTravelerBattleState",JSON.stringify(battleState));
  }
  function completeRegionalSideQuest(item){
    if(!item||completedStoryEvents.has(item.id))return false;
    if(!regionalProgress(item).ready)return false;
    completedStoryEvents.add(item.id);
    grantRegionalReward(item);
    if(activeSideQuestType==="regional"&&activeSideQuestId===item.id){activeSideQuestId="";activeSideQuestType="";}
    localStorage.setItem("zeldaTravelerCompletedStoryEvents",JSON.stringify([...completedStoryEvents]));
    localStorage.setItem("zeldaTravelerActiveSideQuestId",activeSideQuestId);
    localStorage.setItem("zeldaTravelerActiveSideQuestType",activeSideQuestType);
    queueGameStateSave();renderInventory();renderMissions();renderBossPanel();
    window.ZeldaDailyBonus?.queueNotice?.("Ολοκληρώθηκε η μικρή ιστορία «"+item.title+"». Κέρδος: "+item.reward+". Η επόμενη ιστορία της ίδιας περιοχής είναι ήδη στην πινέζα της.");
    window.dispatchEvent(new Event("zelda:sidequest-context-updated"));
    return true;
  }
  // Credit only exploration steps (above story+bonus), once per date across
  // all regional stories. The shared ledger makes re-sync/reload idempotent
  // and lets the next story in the same region use the day's remaining
  // exploration without ever counting a step twice.
  function syncRegionalExploration(date,explorationSteps){
    if(activeSideQuestType!=="regional"||!activeSideQuestId)return false;
    const item=regionalDefinitionFromId(activeSideQuestId);if(!item)return false;
    const key=sideQuestProgressKey("regional",item.id);
    const travel=sideQuestTravelProgressById[key]||{from:regionalToday(),to:item.location,required:item.step_target,progress:0};
    const started=/^\d{4}-\d{2}-\d{2}$/.test(String(travel.from||""))?travel.from:item.date;
    if(!/^\d{4}-\d{2}-\d{2}$/.test(String(date||""))||date<started||date>regionalToday())return false;
    const creditKey="regionalcredit:"+date;
    const credited=Math.max(0,Math.min(5000,Number(sideQuestProgressById[creditKey])||0));
    const exploration=Math.max(0,Math.min(5000,Math.floor(Number(explorationSteps)||0)));
    const available=Math.max(0,exploration-credited);
    if(!available)return regionalProgress(item).ready?completeRegionalSideQuest(item):false;
    const progress=Math.min(item.step_target,Math.max(0,Number(sideQuestProgressById[key])||0));
    const used=Math.min(available,item.step_target-progress);
    if(used<=0)return regionalProgress(item).ready?completeRegionalSideQuest(item):false;
    sideQuestProgressById[key]=progress+used;
    sideQuestProgressById[creditKey]=credited+used;
    travel.progress=progress+used;travel.required=item.step_target;travel.to=item.location;
    sideQuestTravelProgressById[key]=travel;
    localStorage.setItem("zeldaTravelerSideQuestProgress",JSON.stringify(sideQuestProgressById));
    localStorage.setItem("zeldaTravelerSideQuestTravelProgress",JSON.stringify(sideQuestTravelProgressById));
    queueGameStateSave();renderMissions();
    window.dispatchEvent(new Event("zelda:sidequest-context-updated"));
    if(regionalProgress(item).ready)return completeRegionalSideQuest(item);
    return true;
  }
  function findSideQuest(type,id) {
    if(type==="regional") return regionalDefinitionFromId(id);
    if(type==="event") return {id,title:"Επιβεβαίωση γεγονότος",step_target:2000 /* SPEC §5 side-quest budget */};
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
  // SPEC §5: travel + quest together cost at most 2000 /* SPEC §5 side-quest budget */ extra
  // steps. Existing saves with a larger stored travel requirement simply get
  // a smaller (possibly zero) remaining quest target; progress is preserved.
  function getSideQuestTarget(item, travelRequired=0) {
    if(item?.regional)return Math.max(1,Math.floor(Number(item.step_target)||0));
    const budget=Math.max(0,2000 /* SPEC §5 side-quest budget */-Math.max(0,Math.floor(Number(travelRequired)||0)));
    if(!budget)return 0;
    const base=Array.isArray(item?.step_stages)&&item.step_stages.length
      ? item.step_stages.reduce((sum,stage)=>sum+scaleAdaptiveStepTarget(stage.target),0)
      : scaleAdaptiveStepTarget(item?.step_target||2000 /* SPEC §5 side-quest budget */);
    return Math.min(budget,Math.max(1,base));
  }
  function sideQuestRequirementsMet(item) {
    const required=Array.isArray(item?.requires_items)?item.requires_items:[];
    const any=Array.isArray(item?.requires_any_items)?item.requires_any_items:[];
    const excluded=Array.isArray(item?.requires_missing_items)?item.requires_missing_items:[];
    const missing=required.some(req=>!hasUnlockedItem(req));
    const missingAny=any.length>0&&!any.some(req=>hasUnlockedItem(req));
    const hasExcluded=excluded.some(req=>hasUnlockedItem(req));
    return !missing&&!missingAny&&!hasExcluded&&(!item?.requires_event||hasZeldaStoryEvent(item.requires_event));
  }
  function renderSideQuestAction(type,item,checked,disabled=false) {
    const id=String(item.id),key=sideQuestProgressKey(type,id);
    const plan=getSideQuestTravelPlan(item);
    const target=getSideQuestTarget(item,plan.required);
    const progress=Math.min(target,Math.max(0,Number(sideQuestProgressById[key])||0));
    const active=activeSideQuestId===id&&activeSideQuestType===type;
    const travel=sideQuestTravelProgressById[key]||{from:plan.from,to:plan.to,required:plan.required,progress:0};
    const travelRequired=Number(travel.required??plan.required??0);
    const travelRemaining=Math.max(0,travelRequired-Number(travel.progress||0));
    const requirementsMet=sideQuestRequirementsMet(item)&&sideQuestChapterAvailable(type,id);
    const rewardAlreadyOwned=type==="checklist"&&!!item.reward&&(item.requires_missing_items||[]).some(required=>hasUnlockedItem(required));
    if(checked)return '<span class="side-quest-state">✓ ΟΛΟΚΛΗΡΩΘΗΚΕ</span>';
    if(rewardAlreadyOwned)return '<span class="side-quest-state">✓ Η ΑΝΑΒΑΘΜΙΣΗ ΕΧΕΙ ΗΔΗ ΑΠΟΚΤΗΘΕΙ</span>';
    if(active){
      const progressControl=progress>=target&&travelRemaining===0
        ?'<button type="button" class="side-quest-action complete" data-sidequest-complete="1">ΟΛΟΚΛΗΡΩΣΕ ΤΗΝ ΑΠΟΣΤΟΛΗ · '+progress.toLocaleString("el-GR")+" / "+target.toLocaleString("el-GR")+'</button>'
        :'<span class="side-quest-state">'+(travelRemaining>0?'ΜΕΤΑΒΑΣΗ · '+(Number(travel.progress)||0).toLocaleString("el-GR")+' / '+travelRequired.toLocaleString("el-GR")+' ΒΗΜΑΤΑ':'ΕΝΕΡΓΗ ΑΠΟΣΤΟΛΗ · '+progress.toLocaleString("el-GR")+' / '+target.toLocaleString("el-GR")+' ΒΗΜΑΤΑ')+' · ΧΩΡΙΣ ΑΠΩΛΕΙΑ ΗΜΕΡΑΣ</span>';
      return '<div class="side-quest-active-actions">'+progressControl+'<button type="button" class="side-quest-action cancel" data-sidequest-cancel="1">ΑΚΥΡΩΣΗ · ΕΠΙΣΤΡΟΦΗ ΣΤΗΝ ΙΣΤΟΡΙΑ</button></div>';
    }
    const label=plan.required?'ΕΝΑΡΞΗ · ΜΕΤΑΒΑΣΗ ΜΕ ΒΗΜΑΤΑ':'ΕΝΑΡΞΗ ΑΠΟΣΤΟΛΗΣ';
    return '<button type="button" class="side-quest-action" data-sidequest-start="'+type+'" data-sidequest-id="'+escapeHtml(id)+'" '+((disabled||!requirementsMet)?'disabled':'')+'>'+label+'</button>';
  }
  function bindPendingStoryChoiceToSideQuest(value,type,id){
    const current=String(value||"");
    const safeType=["mission","checklist","event"].includes(type)?type:"";
    const safeId=String(id||"").trim();
    if(!safeType||!safeId||safeId.length>180)return current;
    const dated=current.match(/^(.*:pending):(\d{4}-\d{2}-\d{2})$/);return dated?dated[1]+":"+safeType+":"+safeId+":"+dated[2]:current.endsWith(":pending")?current+":"+safeType+":"+safeId:current;
  }
  function isMatchingPendingSideQuest(value,type,id){
    if(!["mission","checklist","event"].includes(type))return false;
    const safeId=String(id||"").trim();
    if(!safeId||safeId.length>180)return false;
    const v=String(value||"");return v.endsWith(":pending:"+type+":"+safeId)||new RegExp(":pending:"+type+":"+safeId.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+":\\d{4}-\\d{2}-\\d{2}$").test(v);
  }
  function sideQuestChapterAvailable(type,id) {
    if(type==="event")return true;
    if(type==="regional"){
      const item=regionalDefinitionFromId(id);
      return !!item&&item.chapter<=regionalChapter()&&
        (typeof window.ZeldaWorldTravel?.isLocationUnlocked!=="function"||window.ZeldaWorldTravel.isLocationUnlocked(item.location));
    }
    if(!["mission","checklist"].includes(type))return false;
    const item=findSideQuest(type,String(id));
    if(!item)return false;
    if(type==="mission"){
      const owner=(QUESTS||[]).find(quest=>(quest.missions||[]).some(step=>step.id===String(id)&&step.kind==="optional"));
      if(!owner)return false;
      const active=Number(QUESTS[activeQuestIndex]?.chapter)||1;
      if((Number(owner.chapter)||1)>active)return false;
    }
    if(type==="checklist"&&Number(item.min_chapter)>0&&(Number(QUESTS[activeQuestIndex]?.chapter)||1)<Number(item.min_chapter))return false;
    const location=String(item.location||"").trim();
    if(location){
      const canonical=typeof normalizeTravelLocation==="function"?normalizeTravelLocation(location):location;
      if(typeof window.ZeldaWorldTravel?.isLocationUnlocked!=="function"||!window.ZeldaWorldTravel.isLocationUnlocked(canonical))return false;
    }
    return true;
  }
  function startSideQuest(type,id) {
    const item=findSideQuest(type,id);
    if(type==="regional"){
      if(!item||completedStoryEvents.has(item.id)||!sideQuestChapterAvailable(type,id))return false;
      if(activeSideQuestId&&(activeSideQuestId!==String(id)||activeSideQuestType!==type)){
        const status=document.getElementById("zeldaAccountStatus");
        if(status)status.textContent="Έχεις ήδη ενεργή αποστολή. Ολοκλήρωσέ την πρώτα· η πρόοδός της παραμένει αποθηκευμένη.";
        return false;
      }
      const key=sideQuestProgressKey(type,id);
      const existing=sideQuestTravelProgressById[key];
      sideQuestTravelProgressById[key]=existing&&existing.to===item.location?existing:{from:regionalToday(),to:item.location,required:item.step_target,progress:Math.max(0,Number(sideQuestProgressById[key])||0)};
      activeSideQuestId=String(id);activeSideQuestType=type;
      localStorage.setItem("zeldaTravelerActiveSideQuestId",activeSideQuestId);
      localStorage.setItem("zeldaTravelerActiveSideQuestType",activeSideQuestType);
      localStorage.setItem("zeldaTravelerSideQuestTravelProgress",JSON.stringify(sideQuestTravelProgressById));
      queueGameStateSave();renderMissions();
      window.dispatchEvent(new Event("zelda:sidequest-context-updated"));
      const flow=window.ZeldaWorldTravel?.flowToday?.();
      if(flow)syncRegionalExploration(regionalToday(),flow.exploration);
      // Then let the extra-step bank fill any remainder (once, consumed).
      if(activeSideQuestType==="regional")applyPendingZeldaActivitySteps();
      return true;
    }
    if(!item||!["mission","checklist","event"].includes(type))return false;
    if(!sideQuestChapterAvailable(type,id))return false;
    if(type==="mission"&&completedMissionSteps.has(id))return false;
    if(type==="checklist"&&completedOptionalSteps.has(id))return false;
    if(type==="event"&&completedStoryEvents.has(id))return false;
    if(type==="checklist"&&!item.reward&&!(Array.isArray(item.completes_checklist_ids)&&item.completes_checklist_ids.length))return false;
    if(type!=="event"&&!sideQuestRequirementsMet(item))return false;
    if(activeSideQuestId&&(activeSideQuestId!==String(id)||activeSideQuestType!==type)){
      {
      const status=document.getElementById("zeldaAccountStatus");
      if(status)status.textContent="Έχεις ήδη ενεργή προαιρετική αποστολή. Ολοκλήρωσέ την ή συνέχισέ την πριν ξεκινήσεις άλλη· η πρόοδός της παραμένει αποθηκευμένη.";
      return false;
      }
    }
    const key=sideQuestProgressKey(type,id),plan=getSideQuestTravelPlan(item);
    const existing=sideQuestTravelProgressById[key];
    sideQuestTravelProgressById[key]=existing&&existing.from===plan.from&&existing.to===plan.to?existing:{from:plan.from,to:plan.to,required:plan.required,progress:0};
    activeSideQuestId=String(id);activeSideQuestType=type;
    const currentStoryScene=STORY_SCENES.filter(scene=>scene.chapter===Number(QUESTS[activeQuestIndex]?.chapter))[storySceneIndex];
    if(currentStoryScene?.id){
      const previousChoice=String(storyChoiceSelections[currentStoryScene.id]||"");
      const pendingChoiceId=previousChoice.split(":")[0];
      const pendingChoice=(currentStoryScene.choices||[]).find(choice=>String(choice.id)===pendingChoiceId);
      const exactPendingChoice=previousChoice===pendingChoiceId+":pending"||previousChoice.startsWith(pendingChoiceId+":pending:");
      const exactSideQuest=pendingChoice?.requires_side_quest===true&&String(pendingChoice.side_quest_id||"")===String(id);
      if(exactPendingChoice&&exactSideQuest){
        const boundChoice=bindPendingStoryChoiceToSideQuest(previousChoice,type,id);
        if(boundChoice!==previousChoice){storyChoiceSelections[currentStoryScene.id]=boundChoice;localStorage.setItem("zeldaTravelerStoryChoices",JSON.stringify(storyChoiceSelections));}
      }
    }
    localStorage.setItem("zeldaTravelerActiveSideQuestId",activeSideQuestId);
    localStorage.setItem("zeldaTravelerActiveSideQuestType",activeSideQuestType);
    localStorage.setItem("zeldaTravelerSideQuestTravelProgress",JSON.stringify(sideQuestTravelProgressById));
    queueGameStateSave();renderMissions();applyPendingZeldaActivitySteps();return true;
  }
  function cancelActiveSideQuest(){
    if(!activeSideQuestId||!activeSideQuestType)return false;
    const type=activeSideQuestType,id=activeSideQuestId;
    let releasedStoryChoice=false;
    for(const [sceneId,value] of Object.entries(storyChoiceSelections)){
      if(!isMatchingPendingSideQuest(value,type,id))continue;
      delete storyChoiceSelections[sceneId];
      releasedStoryChoice=true;
    }
    activeSideQuestId="";activeSideQuestType="";
    localStorage.setItem("zeldaTravelerActiveSideQuestId","");
    localStorage.setItem("zeldaTravelerActiveSideQuestType","");
    if(releasedStoryChoice)localStorage.setItem("zeldaTravelerStoryChoices",JSON.stringify(storyChoiceSelections));
    // Keep sideQuestProgressById and sideQuestTravelProgressById intact so
    // the player can resume later. No steps, day markers or rewards are reset.
    queueGameStateSave();
    renderMissions();
    if(releasedStoryChoice&&typeof renderStoryScene==="function")renderStoryScene();
    window.dispatchEvent(new Event("zelda:sidequest-context-updated"));
    return true;
  }
  function grantZeldaRewards(rewards) {
    for(const raw of (Array.isArray(rewards)?rewards:[rewards])) {
      const reward=String(raw||"").trim();
      if(!reward) continue;
      const lower=reward.toLocaleLowerCase("en");
      const bombCapacity=/^maximum\s+(\d+)\s+bombs?$/i.exec(reward);
      const arrowCapacity=/^maximum\s+(\d+)\s+arrows?$/i.exec(reward);
      if(bombCapacity)battleState.maxBombs=Math.max(10,Math.min(50,Number(bombCapacity[1])||10));
      if(arrowCapacity)battleState.maxArrows=Math.max(30,Math.min(70,Number(arrowCapacity[1])||30));
      if(lower.includes("piece of heart")) {
        battleState.heartPieces=Math.max(0,Number(battleState.heartPieces)||0)+1;
        if(battleState.heartPieces>=4) {
          battleState.heartPieces-=4;
          battleState.maxHearts=Math.min(20,(Number(battleState.maxHearts)||Number(battleState.hearts)||3)+1);
          battleState.hearts=battleState.maxHearts;
        }
      }
      if(lower.includes("heart container")) {
        battleState.maxHearts=Math.min(20,Number(battleState.maxHearts)||Number(battleState.hearts)||3);
        battleState.maxHearts=Math.min(20,battleState.maxHearts+1);
        battleState.hearts=battleState.maxHearts;
      }
      if(/^bottle\s+\d+\s*\/\s*4$/i.test(reward)||lower==="bottle") battleState.bottles=Math.min(4,(Number(battleState.bottles)||0)+1);
      if(reward==="Arrows") battleState.arrows=Math.min(Number(battleState.maxArrows||30),(Number(battleState.arrows)||0)+10);
      if(reward==="Bombs") battleState.bombs=Math.min(Number(battleState.maxBombs||10),(Number(battleState.bombs)||0)+10);
      if(lower==="fairy"||lower==="fairy bottle"){
        const filled=(Number(battleState.fairies)||0)+(Number(battleState.bees)||0)+(Number(battleState.goldenBees)||0)+Object.values(battleState.potions||{}).reduce((sum,n)=>sum+(Number(n)||0),0);
        if((Number(battleState.bottles)||0)>filled)battleState.fairies=Math.min(4,(Number(battleState.fairies)||0)+1);
        else battleState.rupees=Math.max(0,Number(battleState.rupees||0))+20;
      }
      const rupeeMatch=/rupees?\s*(\d+)/i.exec(reward);
      if(rupeeMatch) battleState.rupees=Math.max(0,(Number(battleState.rupees)||0)+Number(rupeeMatch[1]||0));
      const catalog=(QUEST_DATA.inventory_catalog||[]);
      const normalizeReward=value=>String(value||"").toLocaleLowerCase("en").replace(/[^a-z0-9]/g,"");
      const rewardKey=normalizeReward(reward);
      const found=catalog.find(item=>normalizeReward(item.name)===rewardKey || normalizeReward(item.id)===rewardKey);
      if(found) unlockedItemNames.add(found.id);
      if(QUESTS.some(quest=>(quest.major_items||[]).some(item=>normalizeReward(item)===rewardKey))) unlockedItemNames.add(reward);
      if(rewardKey.includes("bigkey")) unlockedItemNames.add(reward);
      const storyEvents={"zelda rescued":["zelda_rescued"],"sanctuary reached":["sanctuary_reached"],"dark world unlocked":["dark_world_unlocked"],"pegasus boots":["pegasus_boots_obtained"],"zora's flippers":["zora_flippers_obtained"],"shovel":["shovel_obtained"],"flute":["flute_obtained"],"magic mirror":["magic_mirror_obtained"],"ether medallion":["ether_medallion_obtained"],"quake medallion":["quake_medallion_obtained"],"silver arrows":["silver_arrows_obtained"],"golden sword":["golden_sword_obtained"]};
      [...getZeldaItemProgressEvents(reward),...(storyEvents[lower]||[])].forEach(eventId=>completedStoryEvents.add(eventId));
      if(lower==="silver arrows"){unlockedItemNames.add("silver_arrows");unlockedItemNames.add("Silver Arrows");}
      if(["master sword","tempered sword","golden sword"].includes(lower)){unlockedItemNames.add(reward);unlockedItemNames.add("sword_upgrade");}
    }
    localStorage.setItem("zeldaTravelerUnlockedItems",JSON.stringify([...unlockedItemNames]));
    localStorage.setItem("zeldaTravelerCompletedStoryEvents",JSON.stringify([...completedStoryEvents]));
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
    const effectiveRewards=Array.isArray(mission.rewards)&&mission.rewards.length?mission.rewards:(Array.isArray(scene.rewards)?scene.rewards:[]);
    grantZeldaRewards(effectiveRewards);
    const completionEvents=[...(Array.isArray(mission.event_ids)?mission.event_ids:[]),...(Array.isArray(mission.events)?mission.events:[]),...(Array.isArray(scene.event_ids)?scene.event_ids:[]),...(Array.isArray(scene.events)?scene.events:[])];
    for(const eventId of [mission.completes_event,scene.completes_event])if(typeof eventId==="string")completionEvents.push(eventId);
    [...new Set(completionEvents)].filter(id=>typeof id==="string"&&id.trim()).forEach(id=>completedStoryEvents.add(id.trim()));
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
    const eventIds=[...(Array.isArray(item.event_ids)?item.event_ids:[]),...(Array.isArray(item.events)?item.events:[])];
    if(typeof item.completes_event==="string")eventIds.push(item.completes_event);
    [...new Set(eventIds.filter(eventId=>typeof eventId==="string").map(eventId=>eventId.trim()).filter(eventId=>eventId&&eventId.length<=180))].forEach(eventId=>completedStoryEvents.add(eventId));
  }

  function completeActiveSideQuest() {
    if(activeSideQuestType==="regional"&&activeSideQuestId)return completeRegionalSideQuest(regionalDefinitionFromId(activeSideQuestId));
    if(!activeSideQuestId||!activeSideQuestType) return false;
    const type=activeSideQuestType,id=activeSideQuestId;
    const item=findSideQuest(type,id);
    if(!item) return false;
    if((type==="mission"&&completedMissionSteps.has(id))||(type==="checklist"&&completedOptionalSteps.has(id))||(type==="event"&&completedStoryEvents.has(id))){
      activeSideQuestId="";activeSideQuestType="";
      localStorage.setItem("zeldaTravelerActiveSideQuestId","");localStorage.setItem("zeldaTravelerActiveSideQuestType","");
      return false;
    }
    const key=sideQuestProgressKey(type,id);
    if(!sideQuestRequirementsMet(item))return false;
    const fullTarget=getSideQuestTarget(item,Number(sideQuestTravelProgressById[key]?.required??getSideQuestTravelPlan(item).required));
    const fullTravel=sideQuestTravelProgressById[key]||{required:getSideQuestTravelPlan(item).required,progress:0};
    const alreadyFull=(Number(sideQuestProgressById[key])||0)>=fullTarget&&Number(fullTravel.progress||0)>=Number(fullTravel.required??0);
    // A quest that was legitimately started and is already full must never
    // stay stuck because the player moved / a location gate changed.
    if(!alreadyFull&&!sideQuestChapterAvailable(type,id))return false;
    if((Number(sideQuestProgressById[key])||0)<fullTarget) return false;
    let rupeeCost=Math.max(0,Math.floor(Number(item.rupee_cost)||0));
    if(id==="ch01_step_14"&&(completedOptionalSteps.has("bottle_01")||completedStoryEvents.has("bottle_01_obtained")))rupeeCost=0;
    if(rupeeCost&&(Number(battleState.rupees)||0)<rupeeCost){
      const status=document.getElementById("zeldaAccountStatus");
      if(status)status.textContent="Χρειάζεσαι "+rupeeCost.toLocaleString("el-GR")+" Rupees για αυτή την αγορά· έχεις "+(Number(battleState.rupees)||0).toLocaleString("el-GR")+". Η πρόοδος της αποστολής κρατιέται.";
      return false;
    }
    const plan=getSideQuestTravelPlan(item);
    const travelState=sideQuestTravelProgressById[key]||{required:plan.required,progress:0};
    if(Number(travelState.progress||0)<Number(travelState.required??plan.required??0))return false;
    if(rupeeCost)battleState.rupees=Math.max(0,(Number(battleState.rupees)||0)-rupeeCost);
    if(type==="mission") {
      completedMissionSteps.add(id);
      // Alternate entry points for the same canonical collectible must grant
      // it once: skip mission rewards whose linked checklist entry was
      // already completed (and therefore already rewarded) first.
      const rewardBase=value=>String(value||"").toLocaleLowerCase("en").replace(/\s*\d+\/\d+\s*$/,"").trim();
      const alreadyRewarded=new Map();
      (item.completes_checklist_ids||[])
        .filter(linkedId=>completedOptionalSteps.has(String(linkedId)))
        .map(linkedId=>findSideQuest("checklist",String(linkedId))?.reward)
        .filter(Boolean).map(rewardBase)
        .forEach(base=>alreadyRewarded.set(base,(alreadyRewarded.get(base)||0)+1));
      grantZeldaRewards((item.rewards||[]).filter(reward=>{
        const base=rewardBase(reward),count=alreadyRewarded.get(base)||0;
        if(!count)return true;
        alreadyRewarded.set(base,count-1);return false;
      }));
      const missionEvents=[...(Array.isArray(item.event_ids)?item.event_ids:[]),...(Array.isArray(item.events)?item.events:[])];
      if(typeof item.completes_event==="string")missionEvents.push(item.completes_event);
      [...new Set(missionEvents.filter(eventId=>typeof eventId==="string").map(eventId=>eventId.trim()).filter(eventId=>eventId&&eventId.length<=180))].forEach(eventId=>completedStoryEvents.add(eventId));
      // Story choices can be alternate entry points for the same canonical checklist quest.
      // Mark the linked checklist complete without granting its reward a second time.
      let linkedChecklistCompleted=false;
      for(const linkedId of (item.completes_checklist_ids||[])){
        const linked=findSideQuest("checklist",String(linkedId));
        if(!linked||completedOptionalSteps.has(String(linkedId)))continue;
        completedOptionalSteps.add(String(linkedId));
        recordChecklistStoryEvents(linked);
        linkedChecklistCompleted=true;
      }
      if(linkedChecklistCompleted)localStorage.setItem("zeldaTravelerCompletedOptionalSteps",JSON.stringify([...completedOptionalSteps]));
      localStorage.setItem("zeldaTravelerCompletedMissionSteps",JSON.stringify([...completedMissionSteps]));
    } else if(type==="checklist") {
      completedOptionalSteps.add(id);
      // If a linked mission already granted this collectible, do not grant
      // the checklist copy a second time.
      const grantedByMission=(QUESTS||[]).some(quest=>(quest.missions||[]).some(mission=>
        completedMissionSteps.has(mission.id)&&(mission.completes_checklist_ids||[]).map(String).includes(String(id))));
      if(item.reward&&!grantedByMission) grantZeldaRewards([item.reward]);
      recordChecklistStoryEvents(item);
      // A completed side quest can atomically award a linked checklist collectible.
      for(const linkedId of (item.completes_checklist_ids||[])){
        const linked=findSideQuest("checklist",String(linkedId));
        if(!linked||completedOptionalSteps.has(String(linkedId))||!sideQuestRequirementsMet(linked)||!sideQuestChapterAvailable("checklist",String(linkedId)))continue;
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
    const pendingStoryScene=STORY_SCENES.find(scene=>{
      const value=String(storyChoiceSelections[scene.id]||"");
      if(!isMatchingPendingSideQuest(value,type,id))return false;
      const selectedId=value.split(":")[0];
      return (scene.choices||[]).some(choice=>String(choice.id)===selectedId&&choice.requires_side_quest===true&&String(choice.side_quest_id)===String(id));
    });
    if(pendingStoryScene){
      const returnQuestIndex=QUESTS.findIndex(quest=>Number(quest.chapter)===Number(pendingStoryScene.chapter));
      const returnSceneIndex=STORY_SCENES.filter(scene=>Number(scene.chapter)===Number(pendingStoryScene.chapter)).findIndex(scene=>scene.id===pendingStoryScene.id);
      if(returnQuestIndex>=0&&returnSceneIndex>=0){
        activeQuestIndex=returnQuestIndex;
        storySceneIndex=returnSceneIndex;
        const selectedChoiceId=String(storyChoiceSelections[pendingStoryScene.id]).split(":")[0];
        const selectedOption=(pendingStoryScene.choices||[]).find(choice=>String(choice.id)===selectedChoiceId);
        const resolvedEventId=String(selectedOption?.event_id||("story_choice_"+pendingStoryScene.id+"_"+selectedChoiceId)).trim();
        if(resolvedEventId&&resolvedEventId.length<=180)completedStoryEvents.add(resolvedEventId);
        const pendingDateMatch=String(storyChoiceSelections[pendingStoryScene.id]).match(/(\d{4}-\d{2}-\d{2})$/);
        window.__zeldaDetourSkipDailyMark=!!pendingDateMatch&&pendingDateMatch[1]<(typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10));
        storyChoiceSelections[pendingStoryScene.id]=selectedChoiceId;
        localStorage.setItem("zeldaTravelerCompletedStoryEvents",JSON.stringify([...completedStoryEvents]));
        resolvedStoryChoice=true;
      }
    }
    if(resolvedStoryChoice)localStorage.setItem("zeldaTravelerStoryChoices",JSON.stringify(storyChoiceSelections));
    queueGameStateSave();
    renderInventory();
    renderMissions();
    renderBossPanel();
    if(resolvedStoryChoice){
      // A completed detour returns the player to the exact story branch that requested it.
      // User rule: detour costs extra steps only, never a day. If the choice
      // was made on an earlier date, advancing now must not consume today.
      advanceStoryScene(false,{skipDailyMark:window.__zeldaDetourSkipDailyMark===true});
      window.__zeldaDetourSkipDailyMark=false;
      document.querySelector('.nav-btn[data-tab="chronicle"]')?.click();
      renderStoryScene();
      window.scrollTo({top:0,behavior:"auto"});
    }
    applyPendingZeldaActivitySteps();
    return true;
  }

  // STEP-FORMULA-HELPER-START
  // Pure step estimate. Side quests and daily bonuses share the same
  // extra-step pool, so optional work is charged only for the part that
  // the simulated daily extra steps cannot cover (never double-counted).
  function stepFormulaAdaptiveGoal(history, fallbackGoal) {
    const values=(Array.isArray(history)?history:[]).map(v=>Math.max(0,Number(v)||0)).filter(v=>v>0).slice(-7);
    if(!values.length)return Math.max(1000,Math.min(12000,Math.round(Number(fallbackGoal)||5000)));
    const average=values.reduce((a,b)=>a+b,0)/values.length;
    let raw;
    if(average<=2000)raw=Math.max(1000,average*0.9);
    else if(average<=5000)raw=1800+(average-2000)*(3200/3000);
    else raw=Math.min(12000,5000+(average-5000)*0.6);
    return Math.max(1000,Math.min(12000,Math.round(raw/50)*50));
  }
  function calculateStepFormula(input) {
    const data=input||{};
    const already=Math.max(0,Math.floor(Number(data.alreadySteps)||0));
    const todaySteps=Math.max(0,Math.floor(Number(data.todaySteps)||0));
    const currentGoal=Math.max(1000,Math.min(12000,Math.round(Number(data.currentGoal)||5000)));
    const history=(Array.isArray(data.history)?data.history:[]).map(v=>Math.max(0,Math.floor(Number(v)||0))).filter(v=>v>0).slice(-7);
    const average7=Math.max(0,Math.round(Number(data.average7)||(history.length?history.reduce((a,b)=>a+b,0)/history.length:currentGoal)));
    const sections=Math.max(0,Math.floor(Number(data.remainingSections)||0));
    const simulate=mode=>{
      if(!sections)return {remaining:0,total:already,days:0,extraPool:0};
      let left=sections,days=0,remaining=0,extraPool=0;
      let sceneRemaining=Math.max(0,Math.floor(Number(data.currentSectionRemaining)||0))||null;
      const rolling=history.length?[...history]:[average7||currentGoal];
      let first=true;
      while(left>0&&days<1000){
        const goal=first?currentGoal:stepFormulaAdaptiveGoal(rolling,currentGoal);
        const target=sceneRemaining===null?goal:sceneRemaining;
        const planned=mode==="minimum"?goal:mode==="full"?goal+2000:Math.max(1,average7||goal);
        let effective=planned;
        if(first&&!data.advancedToday){
          remaining+=Math.max(0,planned-todaySteps);
          effective=Math.max(planned,todaySteps);
        }else remaining+=planned;
        extraPool+=Math.min(2000,Math.max(0,effective-goal));
        rolling.push(effective);while(rolling.length>7)rolling.shift();
        days++;
        if(effective>=target){left--;sceneRemaining=null;}
        else sceneRemaining=target-effective;
        first=false;
      }
      const optional=mode==="full"?Math.max(0,Number(data.optionalCost)||0):Math.max(0,Number(data.mandatoryCost)||0);
      const recovery=Math.max(0,Number(data.recoveryUncovered)||0);
      remaining+=Math.max(0,optional+recovery-extraPool);
      remaining=Math.round(remaining/100)*100;
      return {remaining,total:already+remaining,days,extraPool:Math.round(extraPool)};
    };
    return {already,average7,currentGoal,remainingSections:sections,
      minimum:simulate("minimum"),normal:simulate("normal"),full:simulate("full")};
  }
  if(typeof module!=="undefined"&&module.exports)module.exports={calculateStepFormula,stepFormulaAdaptiveGoal};
  // STEP-FORMULA-HELPER-END

  function stepFormulaTaskCosts() {
    const requiredEvents=new Set();
    (QUESTS||[]).forEach(quest=>(quest.required_events||[]).forEach(eventId=>{
      if(!completedStoryEvents.has(eventId))requiredEvents.add(eventId);
    }));
    // Canonical gates that are enforced outside required_events.
    ["old_man_route_completed","zora_flippers_obtained","ether_medallion_obtained","quake_medallion_obtained"]
      .forEach(eventId=>{if(!completedStoryEvents.has(eventId))requiredEvents.add(eventId);});
    const tasks=new Map();
    const addTask=(type,item,checklistId)=>{
      if(!item||!item.id)return;
      const key=checklistId||String(item.id);
      const existing=tasks.get(key);
      // A linked mission/checklist pair is one job, not two. Prefer the
      // mission record because it carries the live progress/travel plan.
      if(existing&&existing.type==="mission")return;
      tasks.set(key,{type,item,checklistId:checklistId||""});
    };
    (QUESTS||[]).forEach(quest=>(quest.missions||[]).filter(item=>item.kind==="optional").forEach(item=>{
      addTask("mission",item,(item.completes_checklist_ids||[])[0]||"");
    }));
    (QUEST_DATA.optional_checklist||[]).forEach(group=>(group.items||[]).forEach(item=>{
      // Checklist rows with no reward/action are acquisition markers; they
      // cannot be started as side quests, so they add no walking cost.
      if(!item.reward&&!(item.completes_checklist_ids||[]).length&&!item.completes_event)return;
      addTask("checklist",item,String(item.id));
    }));
    let mandatoryCost=0,optionalCost=0,mandatoryCount=0,optionalCount=0;
    tasks.forEach(({type,item,checklistId})=>{
      const done=(type==="mission"&&completedMissionSteps.has(String(item.id)))||
        (checklistId&&completedOptionalSteps.has(checklistId))||
        (type==="checklist"&&completedOptionalSteps.has(String(item.id)))||
        ((item.requires_missing_items||[]).length>0&&(item.requires_missing_items||[]).some(required=>hasUnlockedItem(required)));
      if(done)return;
      const plan=typeof getSideQuestTravelPlan==="function"?getSideQuestTravelPlan(item):{required:0};
      const travel=sideQuestTravelProgressById[sideQuestProgressKey(type,item.id)]||{};
      const travelRequired=Math.max(0,Number(travel.required??plan.required)||0);
      const travelRemaining=Math.max(0,travelRequired-Math.max(0,Number(travel.progress)||0));
      const target=getSideQuestTarget(item,travelRequired);
      const progress=Math.min(target,Math.max(0,Number(sideQuestProgressById[sideQuestProgressKey(type,item.id)])||0));
      const cost=Math.min(2000,travelRemaining+Math.max(0,target-progress));
      if(cost<=0)return;
      const events=[...(item.event_ids||[]),item.completes_event].filter(Boolean);
      const mandatory=events.some(eventId=>requiredEvents.has(eventId));
      optionalCost+=cost;optionalCount++;
      if(mandatory){mandatoryCost+=cost;mandatoryCount++;}
    });
    return {mandatoryCost,optionalCost,mandatoryCount,optionalCount};
  }

  function renderStepFormula() {
    const card=document.getElementById("stepFormulaCard");
    if(!card||!QUESTS.length||!STORY_SCENES.length)return;
    const today=zeldaLocalDate();
    const earned=row=>Math.max(0,Math.floor(Number(row?.steps)||0)-Math.max(0,Math.floor(Number(zeldaResetBaselineByDate[String(row?.activity_date)])||0)));
    const byDate=new Map();
    (latestZeldaActivityRows||[]).forEach(row=>{
      const date=String(row?.activity_date||"");
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>today)return;
      if(campaignStartDate&&date<campaignStartDate)return;
      byDate.set(date,Math.max(byDate.get(date)||0,earned(row)));
    });
    const todaySteps=Math.max(byDate.get(today)||0,Math.max(0,Math.floor(Number(latestZeldaTodaySteps)||0)-Math.max(0,Math.floor(Number(zeldaResetBaselineByDate[today])||0))));
    if(todaySteps>0)byDate.set(today,todaySteps);
    const already=[...byDate.values()].reduce((a,b)=>a+b,0);
    const history=[...byDate.entries()].filter(([date])=>date<today).sort((a,b)=>a[0].localeCompare(b[0])).slice(-7).map(([,steps])=>steps);
    const average7=history.length?Math.round(history.reduce((a,b)=>a+b,0)/history.length):todaySteps;
    const chapter=Number(QUESTS[activeQuestIndex]?.chapter)||1;
    const chapterScenes=STORY_SCENES.filter(scene=>Number(scene.chapter)===chapter);
    const current=chapterScenes[Math.min(storySceneIndex,Math.max(0,chapterScenes.length-1))];
    const currentFlat=Math.max(0,STORY_SCENES.indexOf(current));
    const remainingScenes=STORY_SCENES.slice(currentFlat).filter(scene=>!completedMissionSteps.has(scene.id));
    const advancedToday=zeldaStoryAdvancedByDate[today]===true;
    const currentGoal=getDailyStepGoal();
    const costs=stepFormulaTaskCosts();
    const extraToday=Math.max(0,todaySteps-currentGoal);
    const recoveryUncovered=worldTravelState?.recovery?Math.max(0,100-extraToday):0;
    const deaths=Math.max(Object.keys(zeldaDeathLostDays||{}).length,
      (Array.isArray(battleState?.battleHistory)?battleState.battleHistory.filter(entry=>entry?.wentHome).length:0));
    const result=calculateStepFormula({
      alreadySteps:already,todaySteps,currentGoal,average7,history,
      remainingSections:remainingScenes.length,
      currentSectionRemaining:current?Math.max(0,getSceneStepTarget(current)-storySceneSteps):0,
      advancedToday,mandatoryCost:costs.mandatoryCost,optionalCost:costs.optionalCost,recoveryUncovered
    });
    const fmt=value=>Math.round(Number(value)||0).toLocaleString("el-GR");
    const set=(id,text)=>{const el=document.getElementById(id);if(el)el.textContent=text;};
    set("stepFormulaMeta",(getZeldaDisplayName?getZeldaDisplayName():"Παίκτης")+" · είσαι στην ενότητα "+(current?.section_number||"—")+". Σήμερα ο στόχος σου είναι "+fmt(currentGoal)+" βήματα και τις τελευταίες ημέρες περπατάς περίπου "+fmt(average7)+" βήματα την ημέρα.");
    set("stepFormulaAlready",fmt(result.already));
    set("stepFormulaSections",remainingScenes.length?("Μπροστά σου έχεις ακόμη "+remainingScenes.length+" ενότητες μαζί με αυτή που διαβάζεις τώρα. Μέχρι σήμερα έχεις επιστρέψει σπίτι από μάχη "+deaths+(deaths===1?" φορά.":" φορές.")):"Η ιστορία ολοκληρώθηκε. Συγχαρητήρια για όλο το ταξίδι!");
    set("stepFormulaMinimum","≈ "+fmt(result.minimum.total)+" σύνολο");
    set("stepFormulaMinimumNote","Θα χρειαστείς περίπου "+fmt(result.minimum.remaining)+" ακόμη βήματα, σε περίπου "+result.minimum.days+" ημέρες, αν κάνεις μόνο όσα χρειάζονται για να προχωρήσει η ιστορία.");
    set("stepFormulaNormal","≈ "+fmt(result.normal.total)+" σύνολο");
    set("stepFormulaNormalNote","Θα χρειαστείς περίπου "+fmt(result.normal.remaining)+" ακόμη βήματα, σε περίπου "+result.normal.days+" ημέρες, αν συνεχίσεις με τον ρυθμό που έχεις τώρα.");
    set("stepFormulaFull","≈ "+fmt(result.full.total)+" σύνολο");
    set("stepFormulaFullNote","Θα χρειαστείς περίπου "+fmt(result.full.remaining)+" ακόμη βήματα, σε περίπου "+result.full.days+" ημέρες, αν θέλεις να κάνεις όλες τις προαιρετικές αποστολές και να πάρεις όλα τα καθημερινά bonus.");
    set("stepFormulaNote","Δεν υπάρχει σωστός ή λάθος τρόπος. Μπορείς να πας γρήγορα στην ιστορία ή να απολαύσεις κάθε παράκαμψη. Η εκτίμηση απλώς σου δείχνει πόσο μεγάλο μπορεί να γίνει το ταξίδι."+(recoveryUncovered?" Για την τωρινή επιστροφή σου λείπουν ακόμη "+fmt(recoveryUncovered)+" βήματα.":""));
  }
  window.renderStepFormula=renderStepFormula;

  // Auto-complete rescue: a side quest whose travel + quest progress is
  // full completes by itself (reward once, guarded by the completed sets
  // inside completeActiveSideQuest) on load, step sync, missions render
  // and map listing. This also rescues saves stuck at e.g. 2.000/2.000
  // for days, including a full quest that is no longer the active one.
  let rescuingFullSideQuest=false;
  function sideQuestReadyToComplete(type,id,item){
    if(!item)return false;
    if(type==="regional")return !completedStoryEvents.has(String(id))&&regionalProgress(item).ready;
    if(type==="mission"&&completedMissionSteps.has(String(id)))return false;
    if(type==="checklist"&&completedOptionalSteps.has(String(id)))return false;
    if(type==="event"&&completedStoryEvents.has(String(id)))return false;
    if(type!=="event"&&!sideQuestRequirementsMet(item))return false;
    const key=sideQuestProgressKey(type,String(id));
    const travel=sideQuestTravelProgressById[key]||{required:getSideQuestTravelPlan(item).required,progress:0};
    const travelRequired=Math.max(0,Number(travel.required??getSideQuestTravelPlan(item).required)||0);
    if(Number(travel.progress||0)<travelRequired)return false;
    const target=getSideQuestTarget(item,travelRequired);
    if((Number(sideQuestProgressById[key])||0)<target)return false;
    let rupeeCost=Math.max(0,Math.floor(Number(item.rupee_cost)||0));
    if(String(id)==="ch01_step_14"&&(completedOptionalSteps.has("bottle_01")||completedStoryEvents.has("bottle_01_obtained")))rupeeCost=0;
    if(rupeeCost&&(Number(battleState.rupees)||0)<rupeeCost)return false;
    return true;
  }
  function rescueFullSideQuest(){
    if(rescuingFullSideQuest||!QUESTS.length)return false;
    const candidates=[];
    if(activeSideQuestId&&activeSideQuestType)candidates.push([activeSideQuestType,String(activeSideQuestId)]);
    // Only quests with recorded progress can be full; scanning every
    // mission/checklist on each render would slow page load/intro.
    Object.keys(sideQuestProgressById||{}).forEach(key=>{
      const split=key.indexOf(":");
      if(split>0)candidates.push([key.slice(0,split),key.slice(split+1)]);
    });
    const seen=new Set();
    for(const [type,id] of candidates){
      const key=sideQuestProgressKey(type,id);
      if(seen.has(key))continue;seen.add(key);
      const item=findSideQuest(type,id);
      if(!sideQuestReadyToComplete(type,id,item))continue;
      const previousId=activeSideQuestId,previousType=activeSideQuestType;
      activeSideQuestId=id;activeSideQuestType=type;
      rescuingFullSideQuest=true;
      let done=false;
      try{done=completeActiveSideQuest();}finally{rescuingFullSideQuest=false;}
      if(done)return true;
      activeSideQuestId=previousId;activeSideQuestType=previousType;
      return false;
    }
    return false;
  }
  window.ZeldaTraveler=window.ZeldaTraveler||{};
  window.ZeldaTraveler.rescueFullSideQuest=rescueFullSideQuest;
  function renderMissions() {
    if(!QUESTS.length||!STORY_SCENES.length)return;
    rescueFullSideQuest();
    renderStepFormula();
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
        // Only completed sections and the currently active section are readable.
        // Future sections stay locked until advanceStoryScene unlocks them on a later day.
        const sectionUnlocked=done||isCurrent;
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
      return '<details class="sidequest-category-frame"'+(items.some(item=>activeSideQuestId===item.id)?' open':'')+'><summary><span>ΚΕΦΑΛΑΙΟ '+String(quest.chapter).padStart(2,"0")+' · ΠΡΟΑΙΡΕΤΙΚΕΣ ΑΠΟΣΤΟΛΕΣ</span><small>'+items.filter(item=>completedMissionSteps.has(item.id)).length+'/'+items.length+'</small></summary>'+
        items.map(item=>{
          const done=completedMissionSteps.has(item.id),plan=getSideQuestTravelPlan(item);
          return '<article class="sidequest-card"><div class="sidequest-card-head"><strong>'+escapeHtml(item.title)+'</strong><span>'+escapeHtml(item.location||"")+'</span></div>'+
            '<p>'+escapeHtml(item.story||"")+'</p><p>'+escapeHtml(item.route||"")+'</p>'+((item.requires_items||[]).length?'<small class="sidequest-requirements">ΑΠΑΙΤΟΥΝΤΑΙ: '+item.requires_items.map(escapeHtml).join(" · ")+'</small>':'')+'<small class="sidequest-cost">ΚΟΣΤΟΣ: ΕΩΣ 2.000 ΕΠΙΠΛΕΟΝ ΒΗΜΑΤΑ · ΔΕΝ ΧΑΝΕΤΑΙ ΗΜΕΡΑ</small>'+
            renderSideQuestAction("mission",item,done,false)+
            (plan.required?'<small class="sidequest-travel-note">Η μετάβαση από '+escapeHtml(plan.from)+' προς '+escapeHtml(plan.to)+' απαιτεί βήματα, χωρίς να καταναλώνει ημέρα της κύριας περιπέτειας.</small>':"")+
            ((item.rewards||[]).length?'<small class="sidequest-reward">ΑΝΤΑΜΟΙΒΗ: '+item.rewards.map(escapeHtml).join(" · ")+'</small>':"")+'</article>';
        }).join("")+'</details>';
    }).join("");
    const checklistGroups=(QUEST_DATA.optional_checklist||[]).map(group=>{
      const items=group.items||[],done=items.filter(item=>completedOptionalSteps.has(item.id)||((item.requires_missing_items||[]).some(r=>hasUnlockedItem(r)))).length;
      return '<details class="sidequest-category-frame"><summary><span>'+escapeHtml(group.name||group.id)+'</span><small>'+done+'/'+items.length+'</small></summary>'+
        items.map(item=>{
          const complete=completedOptionalSteps.has(item.id)||((item.requires_missing_items||[]).some(r=>hasUnlockedItem(r))),plan=getSideQuestTravelPlan(item);
          return '<article class="sidequest-card"><div class="sidequest-card-head"><strong>'+escapeHtml(item.name||item.title||item.id)+'</strong><span>'+escapeHtml(item.location||"")+'</span></div>'+
            '<p>'+escapeHtml(item.details||item.objective||"")+'</p>'+
            (item.requires_items?.length?'<small class="sidequest-requirements">ΑΠΑΙΤΟΥΝΤΑΙ: '+item.requires_items.map(escapeHtml).join(" · ")+'</small>':"")+
            renderSideQuestAction("checklist",item,complete,!sideQuestRequirementsMet(item)||!sideQuestChapterAvailable("checklist",String(item.id)))+
            (plan.required?'<small class="sidequest-travel-note">Η μετάβαση απαιτεί επιπλέον βήματα, χωρίς απώλεια ημέρας, από '+escapeHtml(plan.from)+' προς '+escapeHtml(plan.to)+'.</small>':"")+
            (item.reward?'<small class="sidequest-reward">ΑΝΤΑΜΟΙΒΗ: '+escapeHtml(item.reward)+'</small>':"")+'</article>';
        }).join("")+'</details>';
    }).join("");
    const activeRegional=activeSideQuestType==="regional"?regionalDefinitionFromId(activeSideQuestId):null;
    const regionalCard=activeRegional?(()=>{const state=regionalProgress(activeRegional);const titleHasLocation=String(activeRegional.title||"").toLocaleLowerCase("el-GR").includes(String(activeRegional.location||"").toLocaleLowerCase("el-GR"));return '<article class="sidequest-card sidequest-regional-active"><div class="sidequest-card-head"><strong>'+escapeHtml(activeRegional.title)+'</strong>'+(titleHasLocation?"":'<span>'+escapeHtml(activeRegional.location)+'</span>')+'</div><p>'+escapeHtml(activeRegional.description)+'</p><div class="sidequest-stage-lines">'+state.stages.map((stage,i)=>'<small class="sidequest-cost sidequest-stage-line">ΣΤΑΔΙΟ '+(i+1)+'/3 · '+stage.progress.toLocaleString("el-GR")+' / '+stage.target.toLocaleString("el-GR")+' ΒΗΜΑΤΑ ΕΞΕΡΕΥΝΗΣΗΣ'+(stage.done?' ✓':'')+'</small>').join("")+'</div><small class="sidequest-reward">ΚΕΡΔΟΣ: '+escapeHtml(activeRegional.reward)+'</small><div class="side-quest-active-actions"><span class="side-quest-state">'+state.progress.toLocaleString("el-GR")+' / '+activeRegional.step_target.toLocaleString("el-GR")+'</span><button type="button" class="side-quest-action cancel" data-sidequest-cancel="1">ΑΚΥΡΩΣΗ</button></div></article>';})():'<p class="sidequest-empty">Πάτα πινέζα στον χάρτη για side quest.</p>';
    sideMissionList.innerHTML='<div class="sidequest-current-location">ΤΡΕΧΟΥΣΑ ΠΕΡΙΟΧΗ LINK · '+escapeHtml(getCurrentAdventureLocation()||"Άγνωστη περιοχή")+'</div>'+regionalCard+(optionalMissionGroups+checklistGroups||'<p class="sidequest-empty">Δεν υπάρχουν διαθέσιμες προαιρετικές αποστολές.</p>');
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

  window.addEventListener("zelda:travel-config-ready",()=>renderMissions());

  // Read-only bridge for advisory UI. It never starts quests or changes game progress.
  window.ZeldaTraveler = window.ZeldaTraveler || {};
  // Refresh location-gated optional missions after world travel completes.
  window.ZeldaTraveler.refreshSideQuests = () => renderMissions();
  function handleSideQuestActionClick(event) {
    const cancel=event.target.closest("[data-sidequest-cancel]");
    if(cancel){event.preventDefault();cancelActiveSideQuest();return;}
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
    const requested=normalizeZeldaItemId(itemName);
    if(!requested)return false;
    const catalog=Array.isArray(QUEST_DATA.inventory_catalog)?QUEST_DATA.inventory_catalog:[];
    const catalogMatch=catalog.find(item=>normalizeZeldaItemId(item.id)===requested||normalizeZeldaItemId(item.name)===requested);
    const questItems=QUESTS.flatMap(quest=>quest.major_items||[]);
    const bossItems=(BATTLE_DATA.bosses||[]).flatMap(boss=>boss.helpful_items||[]);
    const known=[...questItems,...bossItems.flatMap(item=>[item.id,item.name]),...catalog.flatMap(item=>[item.id,item.name]),...inventoryArtSlots.flatMap(item=>[item.id,item.label,...(item.tokens||[])])];
    const matched=known.find(value=>normalizeZeldaItemId(value)===requested);
    if(!matched&&!catalogMatch)return false;
    const canonical=catalogMatch?.id||matched||String(itemName).trim();
    unlockedItemNames.add(String(canonical));
    const alias=Object.entries(bossItemAliases).find(([key,value])=>normalizeZeldaItemId(key)===requested||normalizeZeldaItemId(value)===requested);
    if(alias)unlockedItemNames.add(catalogMatch?.id||alias[1]);
    const itemEvents=getZeldaItemProgressEvents(canonical);
    itemEvents.forEach(eventId=>completedStoryEvents.add(eventId));
    localStorage.setItem("zeldaTravelerUnlockedItems",JSON.stringify([...unlockedItemNames]));
    if(itemEvents.length)localStorage.setItem("zeldaTravelerCompletedStoryEvents",JSON.stringify([...completedStoryEvents]));
    queueGameStateSave();
    renderInventory();
    return true;
  }

  // Game/progress integration contract: call this only after the actual game confirms an item pickup.
  window.ZeldaTraveler = window.ZeldaTraveler || {};
  window.ZeldaTraveler.unlockItem = unlockItem;
  window.ZeldaTraveler.startSideQuest = startSideQuest;
  window.ZeldaTraveler.completeSideQuest = completeActiveSideQuest;
  window.ZeldaTraveler.cancelSideQuest = cancelActiveSideQuest;
  // Map contract (2026-12-27): exactly one side quest per region, never a
  // list. An active quest in this region wins; then the NPC traveler at
  // Kakariko; otherwise today's regional mini-story. Canonical optional
  // quests stay in Αποστολές and are never pinned as a reward list.
  window.ZeldaTraveler.listSideQuestsAt = function(location){
    rescueFullSideQuest();
    const normalize=value=>String(value||"").toLocaleLowerCase("el-GR").replace(/[^\p{L}\p{N}]+/gu,"");
    const target=normalize(location);
    const matchesLocation=value=>{
      const candidate=normalize(value);
      return !!target&&!!candidate&&(candidate===target||candidate.startsWith(target)||candidate.includes(target));
    };
    const enrich=(type,item,base)=>{
      const key=sideQuestProgressKey(type,String(item.id));
      if(type==="regional"){
        const state=regionalProgress(item);
        const active=activeSideQuestId===String(item.id)&&activeSideQuestType===type;
        const explorationToday=Math.max(0,Math.floor(Number(window.ZeldaWorldTravel?.flowToday?.().exploration)||0));
        const creditedToday=Math.max(0,Math.min(5000,Number(sideQuestProgressById["regionalcredit:"+regionalToday()])||0));
        const bankAvailable=typeof sideQuestExtraStepsAvailable==="function"?Math.max(0,Math.floor(Number(sideQuestExtraStepsAvailable())||0)):0;
        return {...base,location:item.location,cost:item.step_target,travelRequired:0,questTarget:item.step_target,
          progress:state.progress,active,ready:!base.completed&&state.ready,
          availableSteps:base.completed||base.locked?0:Math.min(Math.max(0,item.step_target-state.progress),Math.max(0,explorationToday-creditedToday)+bankAvailable),
          status:base.completed?"completed":active?"active":base.locked?"locked":"available",
          stages:state.stages.map(stage=>stage.title+" · "+stage.progress.toLocaleString("el-GR")+"/"+stage.target.toLocaleString("el-GR")+" βήματα εξερεύνησης"+(stage.done?" ✓":"")),
          stageIndex:state.stageIndex,enemyId:item.enemyId,enemyName:item.enemyName,difficulty:item.difficulty};
      }
      const plan=getSideQuestTravelPlan(item);
      const travel=sideQuestTravelProgressById[key]||{required:plan.required,progress:0};
      const travelRequired=Math.max(0,Number(travel.required??plan.required??0));
      const questTarget=getSideQuestTarget(item,travelRequired);
      const travelProgress=Math.min(travelRequired,Math.max(0,Number(travel.progress)||0));
      const questProgress=Math.min(questTarget,Math.max(0,Number(sideQuestProgressById[key])||0));
      const cost=Math.min(2000,travelRequired+questTarget);
      const progress=Math.min(cost,travelProgress+questProgress);
      const active=activeSideQuestId===String(item.id)&&activeSideQuestType===type;
      return {...base,location:String(item.location||location||""),cost,travelRequired,questTarget,progress,active,ready:!base.completed&&progress>=cost&&cost>0,
        availableSteps:base.completed||base.locked?0:Math.min(Math.max(0,cost-progress),Math.max(0,Math.floor(Number(window.ZeldaWorldTravel?.flowToday?.().exploration)||0))),
        status:base.completed?"completed":active?"active":base.locked?"locked":"available",
        stages:Array.isArray(item.step_stages)?item.step_stages.map(stage=>String(stage.title||stage.name||stage.description||"")).filter(Boolean):[]};
    };
    if(activeSideQuestId&&activeSideQuestType&&activeSideQuestType!=="regional"){
      const item=findSideQuest(activeSideQuestType,activeSideQuestId);
      if(item&&matchesLocation(item.location)){
        const completed=(activeSideQuestType==="mission"&&completedMissionSteps.has(String(item.id)))||
          (activeSideQuestType==="checklist"&&completedOptionalSteps.has(String(item.id)))||
          (activeSideQuestType==="event"&&completedStoryEvents.has(String(item.id)));
        return [enrich(activeSideQuestType,item,{type:activeSideQuestType,id:String(item.id),
          title:item.title||item.name||"Ενεργή αποστολή",description:item.story||item.details||item.objective||"",
          reward:item.reward||(item.rewards||[]).join(" · "),completed,locked:false})];
      }
    }
    const npcQuest=(typeof worldTravelState!=="undefined"&&worldTravelState)?worldTravelState.npcSideQuest:null;
    if(npcQuest&&["offered","accepted"].includes(npcQuest.status)&&matchesLocation(npcQuest.destination||"Kakariko Village")){
      return [{type:"npc",id:"dark_path_traveler",title:"Αποστολή από έναν ταξιδιώτη",
        description:npcQuest.status==="accepted"?"Ο ταξιδιώτης περιμένει βοήθεια στο Kakariko Village. Η διαδρομή δεν αφαιρεί πρόοδο από την κύρια ιστορία.":"Ένας ταξιδιώτης στο μονοπάτι ζητά να μεταφέρεις ένα μήνυμα στο Kakariko Village. Μπορείς να την αποδεχτείς όποτε θέλεις.",
        reward:String(Number(npcQuest.reward)||20)+" Rupees",completed:false,locked:!!activeSideQuestId&&npcQuest.status!=="accepted",
        location:String(npcQuest.destination||"Kakariko Village"),
        cost:Math.min(2000,Math.max(0,Number(npcQuest.required)||2000)),travelRequired:0,questTarget:Math.min(2000,Math.max(0,Number(npcQuest.required)||2000)),
        progress:0,active:npcQuest.status==="accepted",status:npcQuest.status==="accepted"?"active":"available",stages:[],
        availableSteps:Math.min(Math.min(2000,Math.max(0,Number(npcQuest.required)||2000)),Math.max(0,Math.floor(Number(window.ZeldaWorldTravel?.flowToday?.().exploration)||0)))}];
    }
    const regional=regionalOfferForLocation(location);
    if(!regional)return [];
    const locked=!!activeSideQuestId&&!(activeSideQuestType==="regional"&&activeSideQuestId===regional.id);
    return [enrich("regional",regional,{type:"regional",id:regional.id,title:regional.title,
      description:regional.description,reward:regional.reward,completed:completedStoryEvents.has(regional.id),locked})];
  };
  window.ZeldaTraveler.syncRegionalExploration=syncRegionalExploration;
  // Canonical optional quests live in Αποστολές (not on the map list);
  // this read-only state keeps their prerequisite gating verifiable.
  window.ZeldaTraveler.sideQuestState=function(type,id){
    const item=findSideQuest(type,id);if(!item)return null;
    const completed=(type==="mission"&&completedMissionSteps.has(String(id)))||(type==="checklist"&&completedOptionalSteps.has(String(id)))||(type==="event"&&completedStoryEvents.has(String(id)));
    return {type,id:String(id),completed,locked:!completed&&(!sideQuestRequirementsMet(item)||!sideQuestChapterAvailable(type,String(id)))};
  };
  window.ZeldaTraveler.regionalOfferForLocation=regionalOfferForLocation;
  window.addEventListener("zelda:item-unlocked", event => {
    if (event.detail && typeof event.detail.name === "string") unlockItem(event.detail.name);
  });

  // Input coordinates are normalized against the source map image, not the outer viewport.
  // Use the same contain-rectangle transform as the region anchors and fog.
  window.ZeldaTraveler.setMapPosition = function(x, y, label) {
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 100 || y < 0 || y > 100) return false;
    window.ZeldaWorldMapNodes?.setFocusPoint?.([x,y]);
    const point=window.ZeldaWorldMapNodes?.toViewportPoint?.(x,y)||[x,y];
    linkMarker.style.left = point[0] + "%";
    linkMarker.style.top = point[1] + "%";
    linkMarker.hidden = false;
    if(typeof syncLinkMarkerName==="function")syncLinkMarkerName();
    mapPositionStatus.textContent = "ΘΕΣΗ LINK: " + (label || "ΤΕΛΕΥΤΑΙΑ ΕΠΙΒΕΒΑΙΩΜΕΝΗ ΘΕΣΗ");
    mapPositionStatus.classList.add("visible");
    return true;
  };

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[char]));
  }

  const initialMapTab = document.getElementById("tab-map");
  if (initialMapTab) { initialMapTab.classList.remove("active"); initialMapTab.style.setProperty("display", "none", "important"); initialMapTab.setAttribute("aria-hidden", "true"); }

  document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      // Safety net: an open native dialog left inside a tab that is about to
      // hide renders 0x0 while its ::backdrop blocks every tap on the new
      // tab (settings dialog after login). Keep open dialogs at body level.
      document.querySelectorAll("dialog[open]").forEach((dialog) => {
        if (dialog.parentElement !== document.body) document.body.appendChild(dialog);
      });
      const wasChronicle = document.getElementById("tab-chronicle")?.classList.contains("active");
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
      if(target==="chronicle"&&!wasChronicle)delete document.getElementById("bossPanel")?.dataset.dismissedFor;
      // Hidden categories render when opened, not during Chronicle boot.
      if(target==="items"&&typeof renderInventory==="function")renderInventory();
      if(target==="missions"&&typeof renderMissions==="function")renderMissions();
      if(typeof renderBossPanel==="function")renderBossPanel();
      // Every main category starts at its own top. The five tabs share one
      // page scroller, so without this reset the previous tab's scroll
      // position leaked into the next category.
      const resetCategoryScroll=()=>{
        window.scrollTo(0,0);
        document.documentElement.scrollTop=0;
        document.body.scrollTop=0;
        document.querySelector("main.parchment-panel")?.scrollTo?.(0,0);
        const view=document.getElementById("tab-"+target);
        if(view){view.scrollTop=0;view.querySelectorAll("*").forEach(el=>{if(el.scrollTop)el.scrollTop=0;});}
      };
      resetCategoryScroll();
      requestAnimationFrame(resetCategoryScroll);
    });
  });

  window.__ztNavigationReady=true;
  document.dispatchEvent(new Event("ztNavigationReady"));

  async function loadQuestIndex() {
    try {
      const response = await fetch(QUEST_INDEX_URL, { cache: "force-cache", priority: "high" });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const data = await response.json();
      if (!Array.isArray(data.main_quests) || data.main_quests.length !== 14) {
        throw new Error("Το quest index δεν περιέχει τα αναμενόμενα 14 κεφάλαια.");
      }
      QUEST_DATA = data;
      QUESTS = data.main_quests;
      renderQuest();
      renderStoryScene();
      renderBossPanel();
    } catch (error) {
      questBannerText.textContent = "ΑΔΥΝΑΤΗ Η ΦΟΡΤΩΣΗ ΤΩΝ QUESTS";
      storyLine1.textContent = "Δεν ήταν δυνατή η ανάγνωση του data/quest_index_v2.json.";
      storyLine2.textContent = "Έλεγξε ότι το αρχείο έχει ανέβει στο ίδιο GitHub Pages branch.";
      console.error(error);
    }
  }

  (async()=>{
    let dataTimedOut=false;
    try{
      // Fast boot (2026-12-27): verified cached progress is applied first,
      // static data is cache-first, and account/cloud checks then run
      // hidden in the background. The player sees their correct
      // Chronicle and magic words immediately instead of blank gold
      // parchment while the cloud answers.
      window.restoreVerifiedZeldaCachedState?.();
      await Promise.race([
        Promise.all([loadQuestIndex(),loadBattleAndScenes()]),
        new Promise(resolve=>window.setTimeout(()=>{dataTimedOut=true;resolve();},12000))
      ]);
      window.__ztWelcomeReady = true;
      document.dispatchEvent(new Event("ztWelcomeReady"));
      Promise.resolve().then(()=>initializeZeldaPlayer()).catch(error=>{
        console.error("Zelda account initialization failed:",error);
      });
      Promise.resolve().then(()=>initializeZeldaActivity()).catch(error=>{
        console.error("Zelda Activity initialization failed:",error);
      });
      window.setInterval(()=>{
        if(document.visibilityState==="hidden")return;
        if(getZeldaPlayerToken())syncZeldaActivitySteps().catch(error=>console.warn("Zelda activity refresh:",error));
        syncZeldaCloudStateIfNewer().catch(error=>console.warn("Zelda cloud refresh:",error));
      },30*1000);
    }catch(error){
      console.error("Zelda Traveler startup failed:",error);
    }finally{
      // No intro (2026-12-27): the game opens immediately; startup is
      // ready as soon as static data settles, with no artificial delay.
      document.dispatchEvent(new Event("ztStartupReady"));
    }
  })();
  document.addEventListener("visibilitychange",()=>{
    if(document.visibilityState==="visible"){window.requestNativeStepsSync?.();syncZeldaActivitySteps();syncZeldaCloudStateIfNewer();}
  });
