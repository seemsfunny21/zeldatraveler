(function(){
 "use strict";
 let data=null;
 const viewport=()=>document.getElementById("mapViewport");
 const image=()=>document.getElementById("worldMapImage");
 const mapToggle=()=>document.getElementById("worldMapToggle");
 const destinationCard=name=>Array.from(document.querySelectorAll("#worldTravelDestinations [data-world-destination]")).find(node=>node.dataset.worldDestination===name);
 const escapeText=value=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/\x27/g,"&#39;");
 function activeWorld(){return image()?.dataset.world==="dark"?"dark":"light";}
 // SPEC §4: fog of war. A region is revealed only when story progression has
 // unlocked it; the Dark World map itself stays locked until a Dark World
 // destination unlocks, so neither map can preview gated areas early.
 const DARK_DESTINATIONS=["Dark World","Palace of Darkness","Great Swamp","Skull Woods","Village of Outcasts","Pyramid Shop","Ice Palace","Misery Mire","Turtle Rock","Ganon's Tower","Skeleton Forest","Lake of Ill Omen","Ice Lake"];
 function nodeUnlocked(node){
  if(window.ZeldaWorldTravel&&typeof window.ZeldaWorldTravel.isLocationUnlocked==="function")return window.ZeldaWorldTravel.isLocationUnlocked(node.name);
  const card=destinationCard(node.name);
  return !!card&&!card.disabled;
 }
 function darkWorldUnlocked(){
  if(activeWorld()==="dark"&&DARK_DESTINATIONS.some(name=>String(localStorage.getItem("zeldaTravelerCurrentLocation")||"")===name))return true;
  return DARK_DESTINATIONS.some(name=>window.ZeldaWorldTravel?.isLocationUnlocked?.(name));
 }
 function fogCellOpacity(distance){
  // User playtest: fog revealed far too much. Only a small radius around
  // visited/current locations clears; everything else stays near-opaque.
  const d=Number(distance);
  if(!Number.isFinite(d))return 0.97;
  if(d<=4)return 0;
  if(d>=9)return 0.97;
  return Math.round((d-4)/5*0.97*100)/100;
 }
 function visitedLocations(){
  const v=(typeof readStoredArray==="function")?readStoredArray("zeldaTravelerVisitedLocationsV1"):[];return Array.isArray(v)?v.filter(x=>typeof x==="string"):[];
 }
 function markVisited(name){
  if(!name)return;
  const v=visitedLocations();
  if(!v.includes(name)){v.push(name);try{localStorage.setItem("zeldaTravelerVisitedLocationsV1",JSON.stringify(v.slice(-80)));}catch(e){}}
 }
 function renderFog(points){
  const root=viewport();
  if(!root)return;
  let fog=document.getElementById("worldMapFog");
  if(!fog){
   fog=document.createElement("div");
   fog.id="worldMapFog";
   fog.className="world-map-fog";
   fog.setAttribute("aria-hidden","true");
   root.appendChild(fog);
  }
  const cols=20,rows=16;
  let html="";
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
   const cx=(col+0.5)*100/cols,cy=(row+0.5)*100/rows;
   const nearest=points.length?Math.min(...points.map(([x,y])=>Math.hypot(cx-x,(cy-y)*0.82))):Infinity;
   const opacity=fogCellOpacity(nearest);
   if(opacity>0)html+='<span class="world-map-fog-cell" style="left:'+(col*100/cols)+'%;top:'+(row*100/rows)+'%;opacity:'+opacity+'"></span>';
  }
  fog.innerHTML=html;
 }
 function syncMapToggle(){
  const button=mapToggle();
  if(!button)return;
  const world=activeWorld();
  const darkLocked=!darkWorldUnlocked();
  button.dataset.world=world;
  button.disabled=darkLocked&&world!=="dark";
  button.setAttribute("aria-pressed",world==="dark"?"true":"false");
  button.textContent=world==="dark"?"Σκοτεινός χάρτης":darkLocked?"Φωτεινός χάρτης 🔒":"Φωτεινός χάρτης";
  button.setAttribute("aria-label",darkLocked&&world!=="dark"?"Ο Σκοτεινός χάρτης θα ξεκλειδώσει όταν η ιστορία οδηγήσει τον Link στον Σκοτεινό Κόσμο.":"Εμφανίζεται ο "+(world==="dark"?"Σκοτεινός":"Φωτεινός")+" χάρτης. Πάτησε για εναλλαγή.");
 }
 function setActiveWorld(world){
  const img=image();
  if(!img)return;
  const dark=world==="dark";
  img.src=dark?"./images/darkmap_hd.svg":"./assets/maps/zelda_map_hd.svg";
  img.dataset.world=dark?"dark":"light";
  img.alt=dark?"Σκοτεινός χάρτης της Hyrule":"Φωτεινός χάρτης της Hyrule";
  syncMapToggle();
  renderAnchors();
 }
 function renderAnchors(){
  const root=viewport();
  if(!root||!data)return;
  let layer=document.getElementById("worldMapAnchors");
  if(!layer){
   layer=document.createElement("div");
   layer.id="worldMapAnchors";
   layer.className="world-map-anchors";
   layer.setAttribute("aria-label","Περιοχές του χάρτη");
   root.appendChild(layer);
  }
  const world=activeWorld();
  const current=String(document.getElementById("mapPositionStatus")?.textContent||"");
  const nodes=(data.nodes||[]).filter(node=>node.world===world&&destinationCard(node.name)&&nodeUnlocked(node));
  // Fog clears only where Link has actually been (plus current location),
  // not everywhere progression merely unlocked. Real ALttP map artwork and
  // node positions are unchanged.
  const currentName=String(localStorage.getItem("zeldaTravelerCurrentLocation")||"").trim();
  if(currentName)markVisited(currentName);
  const visited=new Set(visitedLocations());
  const fogNodes=nodes.filter(node=>visited.has(node.name)||node.name===currentName);
  renderFog(fogNodes.map(node=>{
   const [rawX,rawY]=node.point;
   return world==="dark"?[rawX*1.1-5,rawY*1.21-10.5]:[rawX,rawY];
  }));
  syncMapToggle();
  layer.innerHTML=nodes.map(node=>{
   const card=destinationCard(node.name);
   if(!card)return "";
   const [rawX,rawY]=node.point;
   // The Dark World image is square and is cropped/zoomed to match the Light World frame.
   // Keep region anchors registered to that same visible artwork.
   const x=world==="dark"?rawX*1.1-5:rawX;
   const y=world==="dark"?rawY*1.21-10.5:rawY;
   const selected=card.classList.contains("is-selected");
   const here=card.classList.contains("is-current")||current.includes("τοποθεσία: "+node.name);
   return '<button type="button" class="world-map-anchor'+(node.kind==="crystal-dungeon"?" is-crystal":"")+(selected?" is-selected":"")+(here?" is-current":"")+'" data-map-anchor="'+escapeText(node.name)+'" style="left:'+Number(x)+'%;top:'+Number(y)+'%" aria-label="Επιλογή περιοχής '+escapeText(node.label)+'" title="'+escapeText(node.label)+'">'+'<span class="world-map-anchor-gem" aria-hidden="true"></span>'+'<span class="world-map-anchor-label">'+escapeText(node.label)+'</span></button>';
  }).join("");
 }
 window.ZeldaWorldMapNodes={
  status:"LOADING",
  getPoint(name){const node=(data?.nodes||[]).find(item=>item.name===String(name||"")&&item.world===activeWorld());return node?node.point.slice():null;},
  getNode(name){const node=(data?.nodes||[]).find(item=>item.name===String(name||"")&&item.world===activeWorld());return node?JSON.parse(JSON.stringify(node)):null;},
  list(){return JSON.parse(JSON.stringify(data?.nodes||[]));},
  fogCellOpacity,darkWorldUnlocked,
  render:renderAnchors
 };
 function openTravelConfirmation(destination){
  let dialog=document.getElementById("mapTravelConfirmation");
  if(!dialog){
   dialog=document.createElement("dialog");
   dialog.id="mapTravelConfirmation";
   dialog.className="map-travel-confirmation map-location-explorer";
   dialog.innerHTML='<div class="map-travel-confirmation__panel"><p class="map-travel-confirmation__eyebrow">ΕΞΕΡΕΥΝΗΣΗ ΤΗΣ HYRULE</p><h3 class="map-travel-confirmation__title"></h3><p class="map-travel-confirmation__text">Διάλεξε τι θέλεις να κάνεις εδώ: αγόρασε προμήθειες ή ξεκίνα μια προαιρετική αποστολή. Η μετακίνηση γίνεται αφού επιλέξεις.</p><div class="map-location-options"></div><p class="map-location-feedback" role="status"></p><div class="map-travel-confirmation__actions"><button type="button" data-map-travel-cancel>ΑΚΥΡΩΣΗ</button><button type="button" data-map-travel-confirm disabled>ΜΕΤΑΚΙΝΗΣΗ</button></div></div>';
   document.body.appendChild(dialog);
   dialog.addEventListener("click",event=>{
    if(event.target===dialog){dialog.close();return;}
    const cancel=event.target.closest("[data-map-travel-cancel]");
    if(cancel){dialog.close();return;}
    const option=event.target.closest("[data-map-location-choice]");
    if(option){
     dialog.querySelectorAll("[data-map-location-choice]").forEach(node=>node.classList.toggle("is-selected",node===option));
     dialog.dataset.selectionType=option.dataset.type||"explore";
     dialog.dataset.selectionId=option.dataset.id||"";
     dialog.dataset.sidequestType=option.dataset.sidequestType||"";
     const move=dialog.querySelector("[data-map-travel-confirm]");
     if(move)move.disabled=false;
     return;
    }
    const move=event.target.closest("[data-map-travel-confirm]");
    if(move){
     const type=dialog.dataset.selectionType||"explore",id=dialog.dataset.selectionId||"",target=dialog.dataset.destination||"";
     const feedback=dialog.querySelector(".map-location-feedback");
     if(type==="sidequest"&& !window.ZeldaTraveler?.startSideQuest?.(dialog.dataset.sidequestType||"checklist",id)){
      if(feedback)feedback.textContent="Δεν ήταν δυνατή η έναρξη της υποαποστολής. Έλεγξε αν έχεις ήδη ενεργή αποστολή ή αν σου λείπει κάποιο αντικείμενο.";
      return;
     }
     dialog.close();
     const current=String(localStorage.getItem("zeldaTravelerCurrentLocation")||"").trim();
     if(current===target){
      if(type==="shop"){
       const shopsPanel=document.getElementById("townServicesPanel");
       if(shopsPanel)shopsPanel.hidden=false;
       document.getElementById("mapShopsBtn")?.setAttribute("aria-expanded","true");
       document.querySelectorAll(".town-shop-section").forEach(section=>section.classList.toggle("map-shop-highlight",section.dataset.shopId===id));
       document.getElementById("townServicesPanel")?.scrollIntoView({behavior:"smooth",block:"start"});
      }else if(type==="sidequest"){
       document.querySelector('.nav-btn[data-tab="missions"]')?.click();
       document.getElementById("sideMissionList")?.scrollIntoView({behavior:"smooth",block:"start"});
      }
      return;
     }
     const started=window.ZeldaWorldTravel?.startRouteTo?.(target);
     if(!started&&feedback)feedback.textContent="Δεν ήταν δυνατή η έναρξη της μετακίνησης. Έλεγξε αν η περιοχή είναι ξεκλειδωμένη.";
    }
   });
  }
  const node=window.ZeldaWorldMapNodes?.getNode?.(destination);
  const world=node?.world||(image()?.dataset.world==="dark"?"dark":"light");
  const shops=window.ZeldaShops?.getForLocation?.(destination,world)||[];
  const sidequests=window.ZeldaTraveler?.listSideQuestsAt?.(destination)||[];
  const options=[];
  if(shops.length){
   options.push('<section class="map-location-group map-location-group--shops"><h4>ΜΑΓΑΖΙΑ & ΠΡΟΜΗΘΕΙΕΣ</h4><p>Αγόρασε αντικείμενα που βοηθούν στην εξερεύνηση και στις μάχες.</p>');
   shops.forEach(shop=>{
    const wares=shop.wares.map(ware=>'<li><strong>'+escapeText(ware.name)+'</strong><span class="map-location-ware-description">'+escapeText(ware.description)+'</span><small>'+Number(ware.price).toLocaleString("el-GR")+' Rupees</small></li>').join("");
    options.push('<button type="button" class="map-location-choice map-location-choice--shop" data-map-location-choice data-type="shop" data-id="'+escapeText(shop.id)+'"><strong>'+escapeText(shop.name)+'</strong><ul>'+wares+'</ul><small class="map-location-action-hint">Επίλεξε για να δεις το κατάστημα και να κάνεις αγορά.</small></button>');
   });
   options.push('</section>');
  }
  if(sidequests.length){
   options.push('<section class="map-location-group map-location-group--quests"><h4>ΠΡΟΑΙΡΕΤΙΚΕΣ ΑΠΟΣΤΟΛΕΣ</h4><p>Μικρές περιπέτειες έξω από την κύρια ιστορία, με ξεχωριστή ανταμοιβή.</p>');
   sidequests.forEach(item=>{
    options.push('<button type="button" class="map-location-choice map-location-choice--quest" data-map-location-choice data-type="sidequest" data-id="'+escapeText(item.id)+'" data-sidequest-type="'+escapeText(item.type)+'" '+(item.completed||item.locked?'disabled':'')+'><strong>'+escapeText(item.title)+'</strong><span>'+escapeText(item.description)+'</span>'+(item.reward?'<small>Κερδίζεις: '+escapeText(item.reward)+'</small>':'')+(item.completed?'<small>Ολοκληρώθηκε</small>':item.locked?'<small>Θα γίνει διαθέσιμη όταν αποκτήσεις τα απαιτούμενα αντικείμενα.</small>':'<small class="map-location-action-hint">Επίλεξε για να ξεκινήσεις.</small>')+'</button>');
   });
   options.push('</section>');
  }
  const hasAvailableAction=shops.length>0||sidequests.some(item=>!item.completed&&!item.locked);
  if(!hasAvailableAction)options.push('<p class="map-location-empty">Δεν υπάρχει διαθέσιμο κατάστημα ή υποαποστολή σε αυτή την τοποθεσία. Μπορείς να την εξερευνήσεις και να συνεχίσεις.</p><button type="button" class="map-location-choice" data-map-location-choice data-type="explore" data-id="explore"><strong>Εξερεύνηση τοποθεσίας</strong><small>Συνέχισε τη διαδρομή σου χωρίς να ξεκινήσεις προαιρετική δραστηριότητα.</small></button>');
  dialog.dataset.destination=destination;
  dialog.dataset.selectionType="";
  dialog.dataset.selectionId="";
  dialog.dataset.sidequestType="";
  dialog.querySelector(".map-travel-confirmation__title").textContent=destination;
  dialog.querySelector(".map-location-options").innerHTML=options.join("");
  dialog.querySelectorAll("[data-map-location-choice]").forEach(option=>option.classList.remove("is-selected"));
  dialog.querySelector(".map-location-feedback").textContent="Επίλεξε πρώτα ένα κατάστημα ή μία υποαποστολή.";
  dialog.querySelector("[data-map-travel-confirm]").disabled=true;
  if(!dialog.open)dialog.showModal();
 }

 function toggleMapBox(buttonId,panelId){
  const button=document.getElementById(buttonId),panel=document.getElementById(panelId);
  if(!button||!panel)return;
  const open=panel.hidden;
  panel.hidden=!open;
  button.setAttribute("aria-expanded",open?"true":"false");
  if(open){window.ZeldaShops?.render?.();panel.scrollIntoView({behavior:"smooth",block:"start"});}
 }
 document.addEventListener("click",event=>{
  if(event.target.closest("#mapShopsBtn")){toggleMapBox("mapShopsBtn","townServicesPanel");return;}
  if(event.target.closest("#mapDarkBtn")){toggleMapBox("mapDarkBtn","mapDarkPanel");return;}
  if(event.target.closest('.nav-btn[data-tab="map"]'))window.ZeldaShops?.renderMapStatus?.();
 });
 document.addEventListener("click",event=>{
  const toggle=event.target.closest("#worldMapToggle");
  if(toggle){if(activeWorld()!=="dark"&&!darkWorldUnlocked())return;setActiveWorld(activeWorld()==="dark"?"light":"dark");return;}
  const anchor=event.target.closest("[data-map-anchor]");
  if(!anchor)return;
  const card=destinationCard(anchor.dataset.mapAnchor);
  if(!card||card.disabled)return;
  card.click();
  renderAnchors();
  openTravelConfirmation(anchor.dataset.mapAnchor);
 });
 const list=document.getElementById("worldTravelDestinations");
 if(list)new MutationObserver(renderAnchors).observe(list,{childList:true,subtree:true,attributes:true,attributeFilter:["class","disabled"]});
 const mapImage=image();
 if(mapImage)new MutationObserver(()=>{syncMapToggle();renderAnchors();}).observe(mapImage,{attributes:true,attributeFilter:["data-world","src"]});
 syncMapToggle();
 fetch("./data/runtime/world_map_nodes_v1.json?v=3").then(response=>{if(!response.ok)throw new Error("world map anchors");return response.json();}).then(value=>{
  data=value;
  window.ZeldaWorldMapNodes.status=data.status;
  renderAnchors();
  window.ZeldaTraveler?.refreshWorldMap?.();
 }).catch(error=>console.warn("Zelda map anchor data unavailable",error));
})();