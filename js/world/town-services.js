(function(){
 "use strict";
 const dialog=document.getElementById("townServicesPanel");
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
 function canBuy(ware){
  const price=Math.floor(Number(ware.price));
  if(!Number.isFinite(price)||price<=0)return "Μη έγκυρη τιμή.";
  if(Math.floor(Number(battleState.rupees||0))<price)return "Δεν έχεις αρκετά Rupees.";
  // SPEC §7: no item/upgrade before its prerequisites (arrows need the Bow,
  // Red Shield needs Fighter's Shield, Super Bomb needs Bombs).
  if(ware.arrows&&!unlockedItemNames.has("Bow"))return "Χρειάζεσαι πρώτα το Τόξο.";
  if(ware.requiresItems?.some(item=>!unlockedItemNames.has(item)))return "Λείπει απαραίτητο αντικείμενο: "+ware.requiresItems.filter(item=>!unlockedItemNames.has(item)).join(", ")+".";
  if(ware.bottle&&emptyBottles()<1)return "Χρειάζεσαι άδειο μπουκάλι.";
  if(ware.bombs&&Number(battleState.bombs||0)+ware.bombs>Number(battleState.maxBombs||10))return "Δεν υπάρχει αρκετός χώρος για τις βόμβες.";
  if(ware.arrows&&Number(battleState.arrows||0)+ware.arrows>Number(battleState.maxArrows||30))return "Έχεις φτάσει το όριο των βελών.";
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
 function buy(shopId,wareId){
  if(buying)return;
  const shop=shopsForLocation().find(item=>item.id===shopId),ware=shop?.wares.find(item=>item.id===wareId);
  if(!ware)return;
  const blocked=canBuy(ware);
  if(blocked){message=blocked;render();return;}
  if(typeof confirm==="function"&&!confirm("Αγορά: "+ware.name+" για "+ware.price+" Rupees; Υπόλοιπο: "+Number(battleState.rupees||0)+" Rupees."))return;
  buying=true;
  try{
  const price=Math.floor(Number(ware.price));
  battleState.rupees=Math.max(0,Math.floor(Number(battleState.rupees||0))-price);
  if(ware.potion)battleState.potions[ware.potion]=(Number(battleState.potions[ware.potion])||0)+1;
  if(ware.bombs){battleState.bombs=Math.min(Number(battleState.maxBombs||10),(Number(battleState.bombs)||0)+ware.bombs);unlockedItemNames.add("Bombs");localStorage.setItem("zeldaTravelerUnlockedItems",JSON.stringify([...unlockedItemNames]));window.ZeldaDailyBonus?.refreshPendingRewards?.();}
  if(ware.arrows){battleState.arrows=Math.min(Number(battleState.maxArrows||30),(Number(battleState.arrows)||0)+ware.arrows);if(unlockedItemNames.has("Bow"))window.ZeldaDailyBonus?.refreshPendingRewards?.();}
  if(ware.bee)battleState.bees=Math.min(4,(Number(battleState.bees)||0)+ware.bee);
  if(ware.unlock){unlockedItemNames.add(ware.unlock);localStorage.setItem("zeldaTravelerUnlockedItems",JSON.stringify([...unlockedItemNames]));}
  if(ware.id==="heart")battleState.hearts=Math.min(Number(battleState.maxHearts)||20,(Number(battleState.hearts)||0)+1);
  message="Αγοράστηκε: "+ware.name+". Αφαιρέθηκαν "+price+" Rupees.";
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

 function renderMapStatus(){
  const heartsEl=document.getElementById("mapHearts20");
  const rupeesEl=document.getElementById("mapRupees");
  const collectEl=document.getElementById("mapCollectibles");
  const hearts=Math.max(0,Math.min(20,Math.floor(Number(battleState.hearts)||0)));
  if(heartsEl){
   heartsEl.setAttribute("aria-label","Καρδιές: "+hearts+" από 20");
   heartsEl.innerHTML=Array.from({length:20},(_,i)=>'<span class="'+(i<hearts?"heart-full":"heart-empty")+'">♥</span>').join("");
  }
  if(rupeesEl)rupeesEl.textContent="🪙 "+Number(battleState.rupees||0).toLocaleString("el-GR");
  if(collectEl){
   const potions=Object.values(battleState.potions||{}).reduce((sum,n)=>sum+(Number(n)||0),0);
   const items=[
    '<span><img loading="lazy" src="./images/items/arrows.svg" alt="">Βέλη <b>'+Number(battleState.arrows||0)+'/'+Number(battleState.maxArrows||30)+'</b></span>',
    '<span><img loading="lazy" src="./images/items/bombs.svg" alt="">Βόμβες <b>'+Number(battleState.bombs||0)+'/'+Number(battleState.maxBombs||10)+'</b></span>',
    '<span><img loading="lazy" src="./images/items/magic-powder.svg" alt="">Μαγεία <b>'+Number(battleState.magicPower??100)+'/'+Number(battleState.maxMagic||100)+'</b></span>',
    '<span><img loading="lazy" src="./images/items/bottle.svg" alt="">Μπουκάλια <b>'+Number(battleState.bottles||0)+'/4</b></span>',
    '<span><img loading="lazy" src="./images/items/fairy.svg" alt="">Fairies <b>'+Number(battleState.fairies||0)+'</b></span>'
   ];
   if(potions>0)items.push('<span>🧪 Φίλτρα <b>'+potions+'</b></span>');
   if(Number(battleState.bees||0)>0)items.push('<span><img loading="lazy" src="./images/items/bee.svg" alt="">Μελισσάκια <b>'+Number(battleState.bees||0)+'</b></span>');
   if(Number(battleState.goldenBees||0)>0)items.push('<span><img loading="lazy" src="./images/items/golden-bee.svg" alt="">Golden Bee <b>'+Number(battleState.goldenBees||0)+'</b></span>');
   if(typeof unlockedItemNames!=="undefined"&&(unlockedItemNames.has("Small Keys")||unlockedItemNames.has("Big Key")))items.push('<span>🗝️ Κλειδιά <b>✓</b></span>');
   collectEl.innerHTML=items.join("");
  }
 }
 function render(){
  renderMapStatus();
  if(!panel||!shopData)return;
  const shops=shopsForLocation();
  const potions=battleState.potions||{};
  const stocks=[
   ["Καρδιές",Number(battleState.hearts||0)+" / "+Number(battleState.maxHearts||battleState.hearts||3)],
   ["Μαγική ενέργεια",Number(battleState.magicPower??100)+" / "+Number(battleState.maxMagic||100)],
   ["Μπουκάλια",emptyBottles()+" άδεια / "+Number(battleState.bottles||0)],
   ["Βόμβες",Number(battleState.bombs||0)+" / "+Number(battleState.maxBombs||10)],
   ["Βέλη",Number(battleState.arrows||0)+" / "+Number(battleState.maxArrows||30)]
  ];
  const potionsHtml=[["red","Κόκκινο",potions.red],["green","Πράσινο",potions.green],["blue","Μπλε",potions.blue]].filter(x=>Number(x[2])>0).map(([id,label,count])=>'<button class="town-service-use" type="button" data-use-potion="'+id+'">Χρήση '+label+' φίλτρου × '+count+'</button>').join("");
  panel.innerHTML='<div class="town-services-heading"><div><h3>Καταστήματα & προμήθειες</h3><span class="town-services-location">Τοποθεσία Link: '+esc(locationNow()||"Δεν έχει οριστεί")+' · '+(currentWorld()==="dark"?"Σκοτεινός Κόσμος":"Φωτεινός Κόσμος")+'</span></div><strong>🪙 '+Number(battleState.rupees||0)+'</strong></div>'+
   '<div class="town-services-wallet">'+stocks.map(([name,value])=>'<span>'+name+': '+value+'</span>').join("")+'</div>'+
   (shops.length?shops.map(shop=>'<section class="town-shop-section" data-shop-id="'+esc(shop.id)+'" data-shop-world="'+esc(shop.world)+'"><h4>'+esc(shop.name)+'</h4><div class="town-services-grid">'+shop.wares.map(ware=>{const reason=canBuy(ware);const sel=selectedWare&&selectedWare.shopId===shop.id&&selectedWare.wareId===ware.id;return '<article class="town-service-card shop-ware-card'+(sel?' is-selected':'')+'" data-select-shop="'+esc(shop.id)+'" data-select-ware="'+esc(ware.id)+'" tabindex="0" aria-pressed="'+!!sel+'"><img class="shop-ware-img" loading="lazy" src="./images/items/'+(wareImages[ware.id]||"bottle.svg")+'" alt=""><strong>'+esc(ware.name)+'</strong><p>'+esc(ware.description)+'</p><p class="shop-ware-price">🪙 '+ware.price+' Rupees</p>'+(reason?'<p class="shop-ware-reason">'+esc(reason)+'</p>':'')+(sel?'<button type="button" data-buy-shop="'+esc(shop.id)+'" data-buy-ware="'+esc(ware.id)+'" '+(reason?'disabled':'')+'>ΕΠΙΒΕΒΑΙΩΣΗ ΑΓΟΡΑΣ · '+ware.price+' Rupees</button>':'<span class="shop-select-hint">Πάτα για επιλογή</span>')+'</article>';}).join("")+'</div></section>').join(""):'<p class="town-services-muted town-no-shop">Στην περιοχή δεν υπάρχει κάποιο κατάστημα.</p>')+
   (potionsHtml?'<h4>Περιεχόμενο μπουκαλιών</h4><div class="town-service-stock">'+potionsHtml+'</div>':'')+
   '<p class="town-services-message" role="status">'+esc(message)+'</p>';
  panel.querySelectorAll("[data-select-ware]").forEach(card=>card.addEventListener("click",event=>{if(event.target.closest("[data-buy-ware]"))return;selectedWare={shopId:card.dataset.selectShop,wareId:card.dataset.selectWare};render();}));
  panel.querySelectorAll("[data-buy-ware]").forEach(button=>button.addEventListener("click",()=>buy(button.dataset.buyShop,button.dataset.buyWare)));
  panel.querySelectorAll("[data-use-potion]").forEach(button=>button.addEventListener("click",()=>usePotion(button.dataset.usePotion)));
 }
 renderMapStatus();
 fetch("./data/runtime/shop_catalog_v1.json?v=4").then(r=>{if(!r.ok)throw new Error("shop catalog");return r.json();}).then(data=>{shopData=data;render();}).catch(error=>{console.warn("Zelda shops unavailable",error);if(panel)panel.innerHTML='<p class="town-services-muted">Τα καταστήματα δεν φόρτωσαν. Δοκίμασε ξανά αργότερα.</p>';});
function openShop(){render();if(dialog&&!dialog.open){try{dialog.showModal();}catch(e){dialog.setAttribute("open","");}}}
 function closeShop(){if(dialog&&dialog.open)dialog.close();else if(dialog)dialog.removeAttribute("open");}
 document.getElementById("townServicesCloseBtn")?.addEventListener("click",closeShop);
 dialog?.addEventListener("click",event=>{if(event.target===dialog)closeShop();});
window.ZeldaShops={render,renderMapStatus,openShop,closeShop,getEmptyBottles:emptyBottles,getForLocation(location,world){
    const name=String(location||locationNow()).trim(),realm=world||currentWorld();
    return (shopData?.shops||[]).filter(shop=>shop.world===realm&&shop.locations.includes(name)).map(shop=>({id:shop.id,name:shop.name,wares:shop.wares.map(ware=>({id:ware.id,name:ware.name,price:ware.price,description:ware.description}))}));
  },getState:()=>({rupees:battleState.rupees,bottles:battleState.bottles,potions:{...(battleState.potions||{})},bombs:battleState.bombs,arrows:battleState.arrows,magicPower:battleState.magicPower,goldenBees:battleState.goldenBees})};
})();