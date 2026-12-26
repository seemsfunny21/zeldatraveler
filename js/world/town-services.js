(function(){
 "use strict";
 const frame=document.getElementById("townServicesPanel"); // inline frame on the Map tab (no dialog)
 const panel=document.getElementById("townServicesContent");
 let shopData=null;
 let message="";
 let selectedWare=null;
 const wareImages={arrows_10:"arrows.svg",bee:"bee.svg",blue_potion:"blue-potion.svg",bombs_10:"bombs.svg",bombs_30:"bombs.svg",fighter_shield:"fighters-shield.svg",green_potion:"green-potion.svg",heart:"heart.svg",red_potion:"red-potion.svg",red_shield:"red-shield.svg",super_bomb:"super-bomb.svg"};
 const esc=value=>typeof escapeHtml==="function"?escapeHtml(String(value)):String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 function emptyBottles(){
  const potions=battleState.potions||{};
  const filled=(Number(battleState.fairies)||0)+(Number(battleState.bees)||0)+(Number(battleState.goldenBees)||0)+Object.values(potions).reduce((sum,n)=>sum+(Number(n)||0),0);
  return Math.max(0,(Number(battleState.bottles)||0)-filled);
 }
 function locationNow(){return String(currentAdventureLocation||getCurrentAdventureLocation?.()||"").trim();}
 function currentWorld(){
  const location=locationNow();
  const darkLocations=["Dark World","Palace of Darkness","Great Swamp","Skull Woods","Village of Outcasts","Pyramid Shop","Pyramid of Power","Ice Palace","Ice Lake","Lake of Ill Omen","Skeleton Forest","Turtle Rock","Bomb Shop"];
  if(darkLocations.includes(location))return "dark";
  const mapWorld=document.getElementById("worldMapImage")?.dataset.world;
  return mapWorld==="dark"?"dark":"light";
 }
 function shopsForLocation(){
  const location=locationNow(),world=currentWorld();
  return (shopData?.shops||[]).filter(shop=>shop.locations.includes(location)).filter(shop=>shop.world===world).filter(shop=>Array.isArray(shop.wares)&&shop.wares.length>0);
 }
 function wareFit(ware){
  if(ware.bombs)return Math.max(0,Math.min(Number(ware.bombs),Number(battleState.maxBombs||10)-Number(battleState.bombs||0)));
  if(ware.arrows)return Math.max(0,Math.min(Number(ware.arrows),Number(battleState.maxArrows||30)-Number(battleState.arrows||0)));
  if(ware.bee)return Math.max(0,Math.min(Number(ware.bee),4-Number(battleState.bees||0)));
  return 1;
 }
 function warePrice(ware){
  // Cap rule: charge only for what actually fits, never the full pack.
  const pack=Number(ware.bombs)||Number(ware.arrows)||Number(ware.bee)||1;
  const fit=wareFit(ware);
  if(fit<=0)return Math.floor(Number(ware.price));
  return Math.max(1,Math.ceil(Number(ware.price)*fit/pack));
 }
 // Daily conditions + offer (ZeldaInteractiveDay): night closes shops
 // (21:00-06:00 Athens) but never blocks story/section steps; the daily
 // offer discounts one consumable purchase per day, ledgered in the
 // cloud-synced dailyAdventureState so reload/sync cannot reuse it.
 function conditionsNow(){return window.ZeldaInteractiveDay?.conditions?.()||null;}
 function todayKey(){return conditionsNow()?.date||(typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10));}
 function offerUsedToday(){return dailyAdventureState?.[todayKey()]?.shopOffer?.used===true;}
 function offerFor(shop,ware){
  const api=window.ZeldaInteractiveDay;if(!api||offerUsedToday())return null;
  const offer=api.shopOffer(todayKey(),shop?.wares||[],shop?.id||"");
  return offer.wareId===ware.id?offer:null;
 }
 function wareBasePrice(ware){return warePrice(ware);}
 function wareFinalPrice(shop,ware){
  const base=wareBasePrice(ware),offer=shop?offerFor(shop,ware):null;
  return offer?window.ZeldaInteractiveDay.offerPrice(base,offer.discount):base;
 }
 function conditionsLine(){
  const cond=conditionsNow();if(!cond)return "";
  const fairy=window.ZeldaInteractiveDay?.fairyStatus?.(cond.date)||{};
  const fairyText=fairy.healUsed?"🧚 θεραπεία νεράιδας χρησιμοποιήθηκε σήμερα":"🧚 νεράιδα συνοδός: +1 καρδιά 1 φορά/ημέρα (πάτα τη στον χάρτη)";
  const battleText=fairy.battleHelpUsed?"βοήθεια μάχης +5% χρησιμοποιήθηκε":"βοήθεια μάχης +5% διαθέσιμη σε 1 μάχη δρόμου";
  const shopText=cond.shopsOpen?"καταστήματα ανοιχτά έως 21:00":"🌙 καταστήματα κλειστά τη νύχτα (21:00–06:00) · η ιστορία συνεχίζεται κανονικά";
  const offerText=offerUsedToday()?"προσφορά ημέρας χρησιμοποιήθηκε":"🎁 προσφορά ημέρας: μία μειωμένη αγορά αναλώσιμου";
  return '<p class="town-conditions" role="status">'+esc(cond.label)+" · "+esc(shopText)+"<br>"+esc(offerText)+" · "+esc(fairyText)+" · "+esc(battleText)+"</p>";
 }
 function canBuy(ware,shop){
  window.ensureZeldaSwordShieldForCurrentProgress?.();
  const cond=conditionsNow();
  if(cond&&!cond.shopsOpen)return "🌙 Το κατάστημα είναι κλειστό τη νύχτα. Ανοίγει στις 06:00. Η ιστορία και τα βήματά σου συνεχίζονται κανονικά.";
  const price=wareFinalPrice(shop,ware);
  if(!Number.isFinite(price)||price<=0)return "Μη έγκυρη τιμή.";
  if(Math.floor(Number(battleState.rupees||0))<price)return "Δεν έχεις αρκετά Rupees.";
  // SPEC §7: no item/upgrade before its prerequisites (arrows need the Bow,
  // Red Shield needs Fighter's Shield, Super Bomb needs Bombs).
  if(ware.arrows&&!unlockedItemNames.has("Bow"))return "Χρειάζεσαι πρώτα το Τόξο.";
  if(ware.requiresItems?.some(item=>!unlockedItemNames.has(item)))return "Λείπει απαραίτητο αντικείμενο: "+ware.requiresItems.filter(item=>!unlockedItemNames.has(item)).join(", ")+".";
  if(ware.bottle&&emptyBottles()<1)return "Χρειάζεσαι άδειο μπουκάλι.";
  if(ware.bombs&&Number(battleState.bombs||0)>=Number(battleState.maxBombs||10))return "Οι βόμβες είναι ήδη στο μέγιστο.";
  if(ware.arrows&&Number(battleState.arrows||0)>=Number(battleState.maxArrows||30))return "Έχεις φτάσει το όριο των βελών.";
  if(ware.potion&&Number(battleState.potions?.[ware.potion]||0)>=4)return "Έχεις ήδη αρκετά φίλτρα αυτού του τύπου.";
  if(ware.bee&&Number(battleState.bees||0)>=4)return "Δεν υπάρχει χώρος για άλλη μέλισσα.";
  if(ware.unlock&&unlockedItemNames.has(ware.unlock))return "Το αντικείμενο βρίσκεται ήδη στο Inventory.";
  if(ware.requiresNot?.some(item=>unlockedItemNames.has(item)))return "Έχεις ήδη ασπίδα ίσης ή ανώτερης βαθμίδας.";
  if(ware.requiresChapters?.some(chapter=>!completedChapters.has(chapter)))return "Δεν έχουν ολοκληρωθεί ακόμη οι απαιτούμενες αποστολές.";
  if(ware.id==="heart"&&Number(battleState.hearts||0)>=(Number(battleState.maxHearts)||Number(battleState.hearts)))return "Οι καρδιές σου είναι ήδη γεμάτες.";
  return "";
 }
 function save(){
  if(typeof saveBattleState==="function")saveBattleState();
  else{localStorage.setItem("zeldaTravelerBattleState",JSON.stringify(battleState));queueGameStateSave?.();}
  if(typeof renderInventory==="function")renderInventory();
 }
 let buying=false;
 async function buy(shopId,wareId){
  if(buying)return;
  const shop=shopsForLocation().find(item=>item.id===shopId),ware=shop?.wares.find(item=>item.id===wareId);
  if(!ware)return;
  const blocked=canBuy(ware,shop);
  if(blocked){message=blocked;render();return;}
  const fit=wareFit(ware),pack=Number(ware.bombs)||Number(ware.arrows)||Number(ware.bee)||1;
  const fitNote=fit<pack?" Μόνο "+fit+" χωράνε, χρεώνεσαι μόνο γι' αυτά.":"";
  // Style01 confirmation (ΝΑΙ/ΑΚΥΡΩΣΗ), never the native browser confirm.
  const ok=typeof window.askZeldaConfirm==="function"
    ? await window.askZeldaConfirm("Αγορά: "+ware.name+" για "+wareFinalPrice(shop,ware)+" Rupees;"+(offerFor(shop,ware)?" 🎁 Προσφορά ημέρας -"+offerFor(shop,ware).discount+"% (κανονική τιμή "+wareBasePrice(ware)+" Rupees, μία φορά σήμερα).":"")+fitNote+" Υπόλοιπο: "+Number(battleState.rupees||0)+" Rupees.")
    : false;
  if(!ok)return;
  // Re-check after the dialog: state may have changed while it was open.
  const blockedNow=canBuy(ware,shop);
  if(blockedNow){message=blockedNow;render();return;}
  buying=true;
  try{
  const offer=offerFor(shop,ware);
  const price=wareFinalPrice(shop,ware);
  battleState.rupees=Math.max(0,Math.floor(Number(battleState.rupees||0))-price);
  if(ware.potion)battleState.potions[ware.potion]=(Number(battleState.potions[ware.potion])||0)+1;
  if(ware.bombs){battleState.bombs=Math.min(Number(battleState.maxBombs||10),(Number(battleState.bombs)||0)+ware.bombs);unlockedItemNames.add("Bombs");localStorage.setItem("zeldaTravelerUnlockedItems",JSON.stringify([...unlockedItemNames]));window.ZeldaDailyBonus?.refreshPendingRewards?.();}
  if(ware.arrows){battleState.arrows=Math.min(Number(battleState.maxArrows||30),(Number(battleState.arrows)||0)+ware.arrows);if(unlockedItemNames.has("Bow"))window.ZeldaDailyBonus?.refreshPendingRewards?.();}
  if(ware.bee)battleState.bees=Math.min(4,(Number(battleState.bees)||0)+ware.bee);
  if(ware.unlock){unlockedItemNames.add(ware.unlock);localStorage.setItem("zeldaTravelerUnlockedItems",JSON.stringify([...unlockedItemNames]));}
  if(ware.id==="heart")battleState.hearts=Math.min(Number(battleState.maxHearts)||20,(Number(battleState.hearts)||0)+1);
  if(offer){
   const date=todayKey();
   if(!dailyAdventureState[date]||typeof dailyAdventureState[date]!=="object")dailyAdventureState[date]={earnedSteps:0,goalSteps:5000,bonusPercent:0,unlockedMilestones:[],extraStepMilestones:[],extraStepRewardsApplied:[],darkPathStatus:"locked",darkPathResult:""};
   dailyAdventureState[date].shopOffer={used:true,shopId:shop.id,wareId:ware.id,discount:offer.discount,basePrice:wareBasePrice(ware),paid:price};
   try{localStorage.setItem("zeldaTravelerDailyAdventureV1",JSON.stringify(dailyAdventureState));}catch(_){}
  }
  message="Αγοράστηκε: "+ware.name+". Αφαιρέθηκαν "+price+" Rupees."+(offer?" 🎁 Χρησιμοποιήθηκε η προσφορά ημέρας (-"+offer.discount+"%).":"");
  save();render();
  }finally{buying=false;}
 }
 function usePotion(type){
  const qty=Number(battleState.potions?.[type]||0);
  if(qty<1)return;
  battleState.potions[type]=qty-1;
  if(type==="red"||type==="blue")battleState.hearts=Number(battleState.maxHearts)||Number(battleState.hearts)||3;
  if(type==="green"||type==="blue")battleState.magicPower=Number(battleState.maxMagic)||100;
  message=({red:"Το κόκκινο φίλτρο αποκατέστησε όλες τις καρδιές.",green:"Το πράσινο φίλτρο αποκατέστησε όλη τη μαγική ενέργεια.",blue:"Το μπλε φίλτρο αποκατέστησε καρδιές και μαγική ενέργεια."})[type];
  save();render();
 }

 function render(){
  if(!panel||!shopData)return;
  const shops=shopsForLocation();
  const heading='<div class="town-services-heading"><h3>🏪 ΚΑΤΑΣΤΗΜΑΤΑ</h3><strong>🪙 '+Number(battleState.rupees||0)+' Rupees</strong></div>';
  if(!shops.length){
   // Clean empty state: only the heading and the clear no-shop line.
   panel.innerHTML=heading+conditionsLine()+'<p class="town-services-muted town-no-shop">Στην περιοχή δεν υπάρχει κάποιο κατάστημα.</p>'+
    (message?'<p class="town-services-message" role="status">'+esc(message)+'</p>':'');
   return;
  }
  const potions=battleState.potions||{};
  const stocks=[
   ["Καρδιές",Number(battleState.hearts||0)+" / "+Number(battleState.maxHearts||battleState.hearts||3)],
   ["Μαγική ενέργεια",Number(battleState.magicPower??100)+" / "+Number(battleState.maxMagic||100)],
   ["Μπουκάλια",emptyBottles()+" άδεια / "+Number(battleState.bottles||0)],
   ["Βόμβες",Number(battleState.bombs||0)+" / "+Number(battleState.maxBombs||10)],
   ["Βέλη",Number(battleState.arrows||0)+" / "+Number(battleState.maxArrows||30)]
  ];
  const potionsHtml=[["red","Κόκκινο",potions.red],["green","Πράσινο",potions.green],["blue","Μπλε",potions.blue]].filter(x=>Number(x[2])>0).map(([id,label,count])=>'<button class="town-service-use" type="button" data-use-potion="'+id+'">Χρήση '+label+' φίλτρου × '+count+'</button>').join("");
  panel.innerHTML=heading+conditionsLine()+
   '<p class="town-services-location">'+esc(locationNow()||"Δεν έχει οριστεί")+' · '+(currentWorld()==="dark"?"Σκοτεινός Κόσμος":"Φωτεινός Κόσμος")+'</p>'+
   '<div class="town-services-wallet">'+stocks.map(([name,value])=>'<span>'+name+': '+value+'</span>').join("")+'</div>'+
   shops.map(shop=>'<section class="town-shop-section" data-shop-id="'+esc(shop.id)+'" data-shop-world="'+esc(shop.world)+'"><h4>'+esc(shop.name)+'</h4><div class="town-services-grid">'+shop.wares.map(ware=>{const reason=canBuy(ware,shop);const sel=selectedWare&&selectedWare.shopId===shop.id&&selectedWare.wareId===ware.id;const offer=offerFor(shop,ware);const finalPrice=wareFinalPrice(shop,ware);return '<article class="town-service-card shop-ware-card'+(sel?' is-selected':'')+(offer?' has-daily-offer':'')+'" data-select-shop="'+esc(shop.id)+'" data-select-ware="'+esc(ware.id)+'" tabindex="0" aria-pressed="'+!!sel+'"><img class="shop-ware-img" loading="lazy" src="./images/items/'+(wareImages[ware.id]||"bottle.svg")+'" alt="">'+(offer?'<span class="shop-offer-badge">🎁 ΠΡΟΣΦΟΡΑ ΗΜΕΡΑΣ -'+offer.discount+'%</span>':'')+'<strong>'+esc(ware.name)+'</strong><p>'+esc(ware.description)+'</p><p class="shop-ware-price">🪙 '+finalPrice+' Rupees'+(offer?' <s>'+wareBasePrice(ware)+'</s>':'')+'</p>'+(reason?'<p class="shop-ware-reason">'+esc(reason)+'</p>':'')+(sel?'<button type="button" data-buy-shop="'+esc(shop.id)+'" data-buy-ware="'+esc(ware.id)+'" '+(reason?'disabled':'')+'>ΕΠΙΒΕΒΑΙΩΣΗ ΑΓΟΡΑΣ · '+finalPrice+' Rupees'+(wareFit(ware)<(Number(ware.bombs)||Number(ware.arrows)||Number(ware.bee)||1)?' ('+wareFit(ware)+' χωράνε)':'')+'</button>':'<span class="shop-select-hint">Πάτα για επιλογή</span>')+'</article>';}).join("")+'</div></section>').join("")+
   (potionsHtml?'<h4>Περιεχόμενο μπουκαλιών</h4><div class="town-service-stock">'+potionsHtml+'</div>':'')+
   '<p class="town-services-message" role="status">'+esc(message)+'</p>';
  panel.querySelectorAll("[data-select-ware]").forEach(card=>{const select=()=>{selectedWare={shopId:card.dataset.selectShop,wareId:card.dataset.selectWare};render();};card.addEventListener("click",event=>{if(event.target.closest("[data-buy-ware]"))return;select();});card.addEventListener("keydown",event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();select();}});});
  panel.querySelectorAll("[data-buy-ware]").forEach(button=>button.addEventListener("click",()=>buy(button.dataset.buyShop,button.dataset.buyWare)));
  panel.querySelectorAll("[data-use-potion]").forEach(button=>button.addEventListener("click",()=>usePotion(button.dataset.usePotion)));
 }
 fetch("./data/runtime/shop_catalog_v1.json?v=4").then(r=>{if(!r.ok)throw new Error("shop catalog");return r.json();}).then(data=>{shopData=data;render();}).catch(error=>{console.warn("Zelda shops unavailable",error);if(panel)panel.innerHTML='<p class="town-services-muted">Τα καταστήματα δεν φόρτωσαν. Δοκίμασε ξανά αργότερα.</p>';});
// Shops live inline on the Map tab: "open" refreshes the frame and scrolls to it
// (region dropdown / old button handlers keep working through this entry point).
function openShop(){render();frame?.scrollIntoView({behavior:"smooth",block:"start"});}
 function closeShop(){render();}
 // Keep the frame in sync with the current area/world without polling:
 // map tab open, light/dark toggle, and location writes to the hidden status node.
 document.querySelector('[data-tab="map"]')?.addEventListener("click",()=>setTimeout(render,0));
 document.getElementById("worldMapToggle")?.addEventListener("click",()=>setTimeout(render,0));
 const statusNode=document.getElementById("mapPositionStatus");
 if(statusNode&&window.MutationObserver){
  let queued=false;
  new MutationObserver(()=>{if(queued)return;queued=true;setTimeout(()=>{queued=false;render();},0);})
   .observe(statusNode,{childList:true,characterData:true,subtree:true});
 }
window.ZeldaShops={render,openShop,closeShop,conditionsNow,offerUsedToday,wareFinalPrice,getEmptyBottles:emptyBottles,getForLocation(location,world){
    const name=String(location||locationNow()).trim(),realm=world||currentWorld();
    return (shopData?.shops||[]).filter(shop=>shop.world===realm&&shop.locations.includes(name)).map(shop=>({id:shop.id,name:shop.name,wares:shop.wares.map(ware=>({id:ware.id,name:ware.name,price:ware.price,description:ware.description}))}));
  },getState:()=>({rupees:battleState.rupees,bottles:battleState.bottles,potions:{...(battleState.potions||{})},bombs:battleState.bombs,arrows:battleState.arrows,magicPower:battleState.magicPower,goldenBees:battleState.goldenBees})};
})();