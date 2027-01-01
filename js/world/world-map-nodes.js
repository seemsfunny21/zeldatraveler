(function(){
 "use strict";
 let data=null;
 const viewport=()=>document.getElementById("mapViewport");
 const image=()=>document.getElementById("worldMapImage");
 const mapToggle=()=>document.getElementById("worldMapToggle");
 const destinationName=node=>String(node?.destination_name||node?.name||"");
 const destinationCard=name=>Array.from(document.querySelectorAll("#worldTravelDestinations [data-world-destination]")).find(node=>node.dataset.worldDestination===name);
 const escapeText=value=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/\x27/g,"&#39;");
 // Idempotent layer render: sync/observer re-renders with identical HTML
 // must not recreate pins (blink/focus restart, map flicker on phone).
 function setLayerHtml(layer,html){if(layer&&layer._ztHtml!==html){layer._ztHtml=html;layer.innerHTML=html;}}
 function activeWorld(){return image()?.dataset.world==="dark"?"dark":"light";}
 const MAP_IMAGE_DIMENSIONS={light:[1920,1744],dark:[2280,2280]};
 // Full-map view: no camera zoom or automatic recentering.
 const MAP_ZOOM=1;
 let mapZoomTransform={zoom:1,offsetX:0,offsetY:0,focus:[50,50]};
 let mapZoomFocusName="";
 function containedMapPoint(x,y,world=activeWorld()){
  const root=viewport();
  const [imageWidth,imageHeight]=MAP_IMAGE_DIMENSIONS[world]||MAP_IMAGE_DIMENSIONS.light;
  const width=Number(root?.clientWidth)||0;
  const height=Number(root?.clientHeight)||0;
  const viewportAspect=width>0&&height>0?width/height:1.1;
  return window.ZeldaMapGeometry?.mapPointToViewport?.(x,y,imageWidth,imageHeight,viewportAspect)||[x,y];
 }
 function setMapZoomFocus(rawPoint,world=activeWorld(),name="",force=false){
  mapZoomFocusName=String(name||"");
  return mapZoomTransform;
 }
 function setMapZoomFocusByName(name,world=activeWorld(),force=false){
  mapZoomFocusName=String(name||"");
  return mapZoomTransform;
 }
 function mapPointToViewport(x,y,world=activeWorld()){
  return containedMapPoint(x,y,world);
 }
 // SPEC §4: fog of war. A region is revealed only when story progression has
 // unlocked it; the Dark World map itself stays locked until a Dark World
 // destination unlocks, so neither map can preview gated areas early.
 const DARK_DESTINATIONS=["Dark World","Palace of Darkness","Great Swamp","Skull Woods","Village of Outcasts","Pyramid Shop","Ice Palace","Misery Mire","Turtle Rock","Ganon's Tower","Skeleton Forest","Lake of Ill Omen","Ice Lake"];
 function nodeUnlocked(node){
  if(window.ZeldaWorldTravel&&typeof window.ZeldaWorldTravel.isLocationUnlocked==="function")return window.ZeldaWorldTravel.isLocationUnlocked(destinationName(node));
  const card=destinationCard(destinationName(node));
  return !!card&&!card.disabled;
 }
 function darkWorldUnlocked(){
  if(activeWorld()==="dark"&&DARK_DESTINATIONS.some(name=>String(localStorage.getItem("zeldaTravelerCurrentLocation")||"")===name))return true;
  return DARK_DESTINATIONS.some(name=>window.ZeldaWorldTravel?.isLocationUnlocked?.(name));
 }
 function visitedLocations(){
  const v=(typeof readStoredArray==="function")?readStoredArray("zeldaTravelerVisitedLocationsV1"):[];return Array.isArray(v)?v.filter(x=>typeof x==="string"):[];
 }
 function mapPins(){const v=(typeof readStoredArray==="function")?readStoredArray("zeldaTravelerMapPinsV1"):[];return Array.isArray(v)?v.filter(x=>typeof x==="string"):[];}
 function togglePin(name){
  if(!name)return false;
  const pins=mapPins();const i=pins.indexOf(name);
  if(i>=0)pins.splice(i,1);else pins.push(name);
  try{localStorage.setItem("zeldaTravelerMapPinsV1",JSON.stringify(pins.slice(-40)));}catch(e){}
  if(typeof queueGameStateSave==="function")queueGameStateSave();
  renderAnchors();return pins.includes(name);
 }
 function markVisited(name){
  if(!name)return;
  const v=visitedLocations();
  if(!v.includes(name)){v.push(name);try{localStorage.setItem("zeldaTravelerVisitedLocationsV1",JSON.stringify(v.slice(-80)));}catch(e){}}
 }
 function removeMapFog(){
  document.getElementById("worldMapFog")?.remove();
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
 function ensureMapPanControls(root){
  document.getElementById("mapResetFocusBtn")?.remove();
  root.dataset.mapPan="0";
 }
 function bindMapPan(){
  const root=viewport();
  if(!root)return;
  // The map is a display surface, not a nested scrolling/dragging area.
  // Let the browser route vertical touch gestures to the page scroller.
  root.style.touchAction="pan-y";
  root.querySelectorAll("img").forEach(img=>{img.draggable=false;});
 }
 // One pin, one story: listSideQuestsAt already returns at most one quest
 // for the region (active, NPC, or today's regional mini-story).
 function bestSideQuestForRegion(quests){
  return (quests||[]).find(item=>!item.completed&&item.status!=="completed")||null;
 }
 function syncSideQuestPinToggle(){
  const button=document.getElementById("worldMapSideQuestToggle");
  const visible=localStorage.getItem("zeldaTravelerShowSideQuestPins")!=="false";
  if(button){button.textContent=visible?"ΑΠΟΚΡΥΨΗ ΥΠΟ-ΑΠΟΣΤΟΛΩΝ":"ΕΜΦΑΝΙΣΗ ΥΠΟ-ΑΠΟΣΤΟΛΩΝ";button.setAttribute("aria-pressed",visible?"true":"false");}
  const layer=document.getElementById("worldMapSideQuestPins");
  if(layer){layer.hidden=!visible;layer.setAttribute("aria-hidden",visible?"false":"true");}
 }
 function bindSideQuestPinToggle(){
  const button=document.getElementById("worldMapSideQuestToggle");
  if(!button||button.dataset.bound==="1")return;
  button.dataset.bound="1";
  button.addEventListener("click",()=>{
   const visible=localStorage.getItem("zeldaTravelerShowSideQuestPins")!=="false";
   try{localStorage.setItem("zeldaTravelerShowSideQuestPins",visible?"false":"true");}catch(e){}
   syncSideQuestPinToggle();
  });
 }
 function renderSideQuestPins(allNodes,world){
  const root=viewport();
  if(!root)return;
  let layer=document.getElementById("worldMapSideQuestPins");
  if(!layer){
   layer=document.createElement("div");
   layer.id="worldMapSideQuestPins";
   layer.className="world-map-sidequest-pins";
   layer.setAttribute("aria-label","Υπο-αποστολές στον χάρτη");
   root.appendChild(layer);
   layer.addEventListener("click",event=>{
    const pin=event.target.closest("[data-sidequest-pin]");
    if(!pin)return;
    const node=(data?.nodes||[]).find(item=>destinationName(item)===pin.dataset.destination&&item.world===activeWorld());
    if(!node)return;
    const item=(window.ZeldaTraveler?.listSideQuestsAt?.(destinationName(node))||[])
      .find(quest=>String(quest.id)===pin.dataset.sidequestId&&String(quest.type)===pin.dataset.sidequestType&&!quest.completed);
    if(item)openSideQuestDetail(item,destinationName(node));
   });
  }
  const entries=[];
  const visited=new Set(visitedLocations());
  const currentName=String(localStorage.getItem("zeldaTravelerCurrentLocation")||"").trim();
  (allNodes||[]).filter(node=>node.world===world&&Array.isArray(node.point)&&nodeUnlocked(node)).forEach(node=>{
   const destination=destinationName(node);
   if(!visited.has(destination)&&destination!==currentName)return; // fog: no quest title before visiting
   const item=bestSideQuestForRegion(window.ZeldaTraveler?.listSideQuestsAt?.(destination)||[]);
   if(!item)return;
   const [x,y]=mapPointToViewport(node.point[0],node.point[1],world);
   const hasAvailableSteps=!item.locked&&!item.completed&&Number(item.availableSteps)>0;
   entries.push('<button type="button" class="world-map-sidequest-pin'+(item.active?' is-active':'')+(item.locked?' is-locked':'')+(hasAvailableSteps?' has-available-steps':'')+'" data-sidequest-pin data-sidequest-id="'+escapeText(item.id)+'" data-sidequest-type="'+escapeText(item.type)+'" data-destination="'+escapeText(destination)+'" style="left:'+Number(x)+'%;top:calc('+Number(y)+'% - 38px)" aria-label="'+escapeText(item.title)+' · '+escapeText(destination)+(hasAvailableSteps?' · διαθέσιμα βήματα':'')+'" title="'+escapeText(item.title)+'">📌</button>');
  });
  setLayerHtml(layer,entries.join(""));
  syncSideQuestPinToggle();
 }
 function syncEnemyPinToggle(){
  const button=document.getElementById("worldMapEnemyToggle");
  const visible=localStorage.getItem("zeldaTravelerShowEnemyPins")!=="false";
  if(button){button.textContent=visible?"ΑΠΟΚΡΥΨΗ ΕΧΘΡΩΝ":"ΕΜΦΑΝΙΣΗ ΕΧΘΡΩΝ";button.setAttribute("aria-pressed",visible?"true":"false");}
  const layer=document.getElementById("worldMapEnemyPins");
  if(layer){layer.hidden=!visible;layer.setAttribute("aria-hidden",visible?"false":"true");}
 }
 function bindEnemyPinToggle(){
  const button=document.getElementById("worldMapEnemyToggle");
  if(!button||button.dataset.bound==="1")return;
  button.dataset.bound="1";
  button.addEventListener("click",()=>{
   const visible=localStorage.getItem("zeldaTravelerShowEnemyPins")!=="false";
   try{localStorage.setItem("zeldaTravelerShowEnemyPins",visible?"false":"true");}catch(e){}
   syncEnemyPinToggle();
  });
 }
 function renderEnemyPins(nodes,world,currentName){
  const root=viewport();if(!root)return;
  let layer=document.getElementById("worldMapEnemyPins");
  if(!layer){
   layer=document.createElement("div");layer.id="worldMapEnemyPins";layer.className="world-map-enemy-pins";
   layer.setAttribute("aria-label","Εχθροί στον χάρτη");root.appendChild(layer);
   layer.addEventListener("click",event=>{
    const pin=event.target.closest("[data-enemy-pin]");if(!pin||pin.disabled||pin.dataset.locked==="1")return;
    event.preventDefault();event.stopPropagation();
    window.ZeldaWorldTravel?.openNextQueuedEncounter?.(pin.dataset.enemyId||"",{date:pin.dataset.date||"",index:Number(pin.dataset.index||0)});
   });
  }
  const enemyNode=nodes.find(node=>destinationName(node)===currentName)
   ||(data?.nodes||[]).find(node=>node.world===world&&destinationName(node)===currentName)
   ||(data?.nodes||[]).find(node=>destinationName(node)===currentName);
  let avatars=(window.ZeldaWorldTravel?.mapEnemyAvatars?.()||window.ZeldaWorldTravel?.owedEnemyAvatars?.()||[]).slice(0,3);
  if(!avatars.length){
   const owed=window.ZeldaWorldTravel?.owedEnemyCount?.()||0;
   avatars=Array.from({length:owed},(_,index)=>({enemyId:"",name:"Εχθρός",image:"",index:index+1,total:owed,extraStepsRequired:2000}));
  }
  if(!avatars.length){setLayerHtml(layer,"");syncEnemyPinToggle();return;}
  const anchorNode=enemyNode||(data?.nodes||[]).find(node=>node.world===world)||(data?.nodes||[])[0];
  if(!anchorNode){setLayerHtml(layer,"");syncEnemyPinToggle();return;}
  const [ex,ey]=mapPointToViewport(anchorNode.point[0],anchorNode.point[1],world);
  const columns=Math.min(10,Math.max(1,Math.ceil(Math.sqrt(avatars.length*2.2))));
  const centerShift=ex<18?54:ex>82?-54:0;
  const below=ey<30;
  setLayerHtml(layer,avatars.map((avatar,index)=>{
   const col=index%columns,row=Math.floor(index/columns);
   const dx=centerShift+(col-(columns-1)/2)*46;
   const dy=(below?66:-66)+(below?row*44:-row*44);
   const steps=Number(avatar.extraStepsRequired)||2000;
   const locked=avatar.locked===true;
   const label=locked
    ?"Κλειδωμένος εχθρός · "+avatar.name+" · ζητά "+steps.toLocaleString("el-GR")+" έξτρα βήματα ημέρας"+(Number(avatar.stepsRemaining)>0?" · μένουν "+Number(avatar.stepsRemaining).toLocaleString("el-GR")+" βήματα σήμερα":"")+"."
    :(avatar.carry?"Χθεσινή μάχη · ":"")+avatar.name+" · ζητά "+steps.toLocaleString("el-GR")+" έξτρα βήματα ημέρας. Πάτα για μάχη.";
   return '<button type="button" class="world-map-enemy-avatar'+(avatar.pending?' is-pending':'')+(locked?' is-locked':'')+'" data-enemy-pin data-enemy-id="'+escapeText(avatar.enemyId)+'" data-date="'+escapeText(avatar.date||"")+'" data-index="'+Number(avatar.index||0)+'"'+(locked?' data-locked="1" disabled aria-disabled="true"':'')+' style="left:calc('+Number(ex)+'% + '+dx+'px);top:calc('+Number(ey)+'% + '+dy+'px)" aria-label="'+escapeText(label)+'" title="'+escapeText(label)+'">'+
    (avatar.image?'<img src="'+escapeText(avatar.image)+'" alt="" loading="lazy" decoding="async" onerror="this.remove()">':'<span aria-hidden="true">⚔</span>')+
    '<span class="world-map-enemy-steps">'+(locked?'🔒 ':'')+steps.toLocaleString("el-GR")+'</span></button>';
  }).join(""));
  syncEnemyPinToggle();
 }
 window.addEventListener("zelda:sidequest-context-updated",()=>renderAnchors());
 bindSideQuestPinToggle();
 bindEnemyPinToggle();
 function renderAnchors(){
  const root=viewport();
  if(!root||!data)return;
  bindMapPan();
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
  const nodes=(data.nodes||[]).filter(node=>node.world===world&&destinationCard(destinationName(node))&&nodeUnlocked(node));
  const currentName=String(localStorage.getItem("zeldaTravelerCurrentLocation")||"").trim();
  if(currentName)markVisited(currentName);
  const visited=new Set(visitedLocations());const pins=new Set(mapPins());
  ensureMapPanControls(root);
  removeMapFog();
  syncMapToggle();
  setLayerHtml(layer,nodes.map(node=>{
   const card=destinationCard(destinationName(node));
   if(!card)return "";
   const [rawX,rawY]=node.point;
   // Points are normalized against the source image itself. Map them through
   // the actual object-fit:contain content rectangle so the square Dark World
   // artwork stays aligned inside the 1.1:1 viewport.
   const [x,y]=mapPointToViewport(rawX,rawY,world);
   const selected=card.classList.contains("is-selected");
   const here=card.classList.contains("is-current")||current.includes("τοποθεσία: "+destinationName(node));
   const seen=visited.has(destinationName(node))||here||destinationName(node)===currentName;
   // Player names win over region labels at the same place: the region
   // gem/tap stays, only its text quiets so names never overlap it.
   const travelerHere=(window.__ztTravelerLocations||[]).includes(destinationName(node));
   const labelQuiet=seen&&(here||destinationName(node)===currentName||travelerHere);
   // Unvisited: no name/area shows (solid fog); only a dim gem remains so
   // travel to a newly unlocked region stays possible.
   return '<button type="button" class="world-map-anchor'+(node.kind==="crystal-dungeon"?" is-crystal":"")+(selected?" is-selected":"")+(here?" is-current":"")+(seen?"":" is-unvisited")+'" data-map-anchor="'+escapeText(destinationName(node))+'" style="left:'+Number(x)+'%;top:'+Number(y)+'%" aria-label="'+(seen?"Επιλογή περιοχής "+escapeText(node.label):"Διαθέσιμη περιοχή για μετακίνηση")+'" title="'+(seen?escapeText(node.label):"Διαθέσιμη περιοχή")+'">'+'<span class="world-map-anchor-gem" aria-hidden="true"></span>'+'<span class="world-map-anchor-label'+(labelQuiet?' is-label-quiet':'')+'">'+escapeText(seen?node.label:"ΔΙΑΘΕΣΙΜΗ · ΠΑΤΑ")+'</span>'+(seen&&pins.has(destinationName(node))?'<span class="world-map-pin" aria-label="Πινέζα">📌</span>':'')+'</button>';
  }).join(""));
  renderSideQuestPins(data.nodes||[],world);
  // Owed road battles wait as small enemy avatars near Link (yesterday's
  // included, immediately, before today's 5,000); today's next slots show
  // locked with their step badge. Tap opens only an owed enemy.
  renderEnemyPins(nodes,world,currentName);
  // Keep the entire map artwork visible; only the map's location/quest pins
  // and Link marker are interactive.
  // Fog/anchors are appended after the static marker. Re-append Link last
  // so DOM order and z-index both keep him above every map layer. When the
  // current region is known, re-register him through the zoom transform;
  // a route position set by the story engine already uses the same helper.
  const marker=document.getElementById("linkMarker");
  const currentNode=nodes.find(node=>destinationName(node)===currentName);
  const routePoint=window.ZeldaInteractiveDay?.positionOnRoute?.();
  if(marker&&(routePoint||currentNode)){
   const raw=routePoint||currentNode.point;
   const [mx,my]=mapPointToViewport(raw[0],raw[1],world);
   marker.style.left=mx+"%";marker.style.top=my+"%";marker.hidden=false;
   marker.classList.toggle("link-marker-flip",mx>72);
  }
  if(marker&&marker.parentElement===root&&root.lastElementChild!==marker)root.appendChild(marker);
 }
 window.ZeldaWorldMapNodes={
  status:"LOADING",
  getPoint(name){const node=(data?.nodes||[]).find(item=>(item.name===String(name||"")||destinationName(item)===String(name||""))&&item.world===activeWorld());return node?node.point.slice():null;},
  getNode(name){const node=(data?.nodes||[]).find(item=>(item.name===String(name||"")||destinationName(item)===String(name||""))&&item.world===activeWorld());return node?JSON.parse(JSON.stringify(node)):null;},
  list(){return JSON.parse(JSON.stringify(data?.nodes||[]));},
  toViewportPoint(x,y,world=activeWorld()){return mapPointToViewport(x,y,world);},
  setFocus(name,world=activeWorld()){const t=setMapZoomFocusByName(name,world);renderAnchors();return t;},
  setFocusPoint(point,world=activeWorld()){const t=setMapZoomFocus(point,world);renderAnchors();return t;},
  getZoomTransform(){return {...mapZoomTransform,focus:mapZoomTransform.focus.slice(),focusName:mapZoomFocusName};},
  zoom:1,
  darkWorldUnlocked,mapPins,togglePin,
  render:renderAnchors
 };
 let mapSideQuestDetail=null;
 function sideQuestStatusText(item){
  if(item.completed||item.status==="completed")return "Ολοκληρώθηκε ✓";
  if(item.active||item.status==="active")return "Σε εξέλιξη";
  if(item.locked||item.status==="locked")return "Κλειδωμένη";
  return "Διαθέσιμη";
 }
 function openSideQuestDetail(item,destination){
  let dialog=document.getElementById("mapSideQuestDetail");
  if(!dialog){
   dialog=document.createElement("dialog");
   dialog.id="mapSideQuestDetail";
   dialog.className="map-travel-confirmation map-sidequest-detail";
   dialog.innerHTML='<div class="map-travel-confirmation__panel"><p class="map-travel-confirmation__eyebrow">SIDE QUEST · ΠΛΗΡΟΦΟΡΙΕΣ</p><h3 class="map-travel-confirmation__title"></h3><div class="map-location-options"></div><p class="map-location-feedback" role="status"></p><div class="map-travel-confirmation__actions"><button type="button" data-sidequest-detail-close>ΑΚΥΡΩΣΗ</button><button type="button" data-sidequest-detail-start>ΕΝΑΡΞΗ SIDE QUEST</button></div></div>';
   document.body.appendChild(dialog);
   dialog.addEventListener("click",event=>{
    if(event.target===dialog||event.target.closest("[data-sidequest-detail-close]")){dialog.close();return;}
    const start=event.target.closest("[data-sidequest-detail-start]");
    if(!start||start.disabled||!mapSideQuestDetail)return;
    const {item:quest,destination:target}=mapSideQuestDetail;
    const feedback=dialog.querySelector(".map-location-feedback");
    const travelState=window.ZeldaWorldTravel?.getState?.()||{};
    if(travelState.recovery&&travelState.recovery.destination!==target){
     if(feedback)feedback.textContent="Πρώτα επιστροφή στο "+travelState.recovery.destination+" από το σπίτι (βήματα επιστροφής από την εξερεύνηση). Μετά ξεκινά η side quest.";
     return;
    }
    if(quest.ready){
     const done=!!window.ZeldaTraveler?.completeSideQuest?.();
     if(done){dialog.close();document.getElementById("mapTravelConfirmation")?.close?.();window.ZeldaTraveler?.refreshSideQuests?.();return;}
     if(feedback)feedback.textContent="Η αποστολή έχει γεμίσει, αλλά δεν ολοκληρώθηκε ακόμη. Έλεγξε αν χρειάζονται Rupees ή κάποιο αντικείμενο.";
     return;
    }
    let started=false;
    if(quest.type==="npc"){
     window.ZeldaDailyBonus?.acceptNpcQuest?.();
     started=true;
    }else{
     started=!!window.ZeldaTraveler?.startSideQuest?.(quest.type||"checklist",quest.id);
    }
    if(!started){
     if(feedback)feedback.textContent="Δεν ήταν δυνατή η έναρξη. Έλεγξε αν έχεις ήδη ενεργή αποστολή ή αν σου λείπει κάποιο αντικείμενο.";
     return;
    }
    document.getElementById("mapTravelConfirmation")?.close?.();
    const current=String(localStorage.getItem("zeldaTravelerCurrentLocation")||"").trim();
    if(current!==target){
     dialog.close();
     window.ZeldaWorldTravel?.startRouteTo?.(target);
    }else{
     // Stay on the map: refresh this popup with the new progress/state
     // (bank steps may already have filled or completed the quest).
     const refreshed=(window.ZeldaTraveler?.listSideQuestsAt?.(target)||[])[0];
     if(refreshed)openSideQuestDetail(refreshed,target);
     else if(feedback)feedback.textContent="Σε εξέλιξη.";
     renderAnchors();
    }
   });
  }
  mapSideQuestDetail={item,destination};
  const cost=Math.max(0,Number(item.cost)||0);
  const progress=Math.min(cost,Math.max(0,Number(item.progress)||0));
  const remaining=Math.max(0,cost-progress);
  const rows=[
   ["Περιοχή",item.location||destination],
   ["Τι ζητά",item.description||""],
   ["Βήματα",progress.toLocaleString("el-GR")+" / "+cost.toLocaleString("el-GR")],
   ["Κέρδος",item.reward||""],
   ["Κατάσταση",sideQuestStatusText(item)]
  ];
  if(item.enemyName)rows.splice(3,0,["Εχθρός",item.enemyName+" · δυσκολία "+(item.difficulty||1)+"/5",item.enemyId]);
  if(Array.isArray(item.stages)&&item.stages.length)item.stages.forEach((stage,i)=>rows.splice(2+i,0,["Στάδιο "+(i+1)+"/"+item.stages.length,stage]));
  dialog.querySelector(".map-travel-confirmation__title").textContent=item.title||"Side quest";
  dialog.querySelector(".map-location-options").innerHTML=rows.map(([label,value,enemyId])=>'<div class="map-location-choice"><strong>'+escapeText(label)+'</strong><span style="display:flex;align-items:center;gap:10px">'+(enemyId?'<img src="./images/enemies/'+escapeText(enemyId)+'.svg" alt="" width="48" height="48" style="width:48px;height:48px;object-fit:cover;border:2px solid #c9a227;border-radius:8px;background:#2a1a0c" onerror="this.remove()">':'')+'<span>'+escapeText(value)+'</span></span></div>').join("");
  dialog.querySelector(".map-location-feedback").textContent=item.completed?"Ολοκληρώθηκε ✓":item.ready?"Έτοιμη για ολοκλήρωση.":item.locked?"Έχεις ήδη ενεργή αποστολή.":item.active?"Σε εξέλιξη.":"";
  const startBtn=dialog.querySelector("[data-sidequest-detail-start]");
  startBtn.disabled=!!(item.completed||(item.locked&&!item.ready));
  startBtn.textContent=item.ready?"ΟΛΟΚΛΗΡΩΣΗ":item.active?"ΣΥΝΕΧΕΙΑ SIDE QUEST":"ΕΝΑΡΞΗ SIDE QUEST";
  if(!dialog.open)dialog.showModal();
 }
 function openTravelConfirmation(destination){
  let dialog=document.getElementById("mapTravelConfirmation");
  if(!dialog){
   dialog=document.createElement("dialog");
   dialog.id="mapTravelConfirmation";
   dialog.className="map-travel-confirmation map-location-explorer";
   dialog.innerHTML='<div class="map-travel-confirmation__panel"><p class="map-travel-confirmation__eyebrow">ΕΞΕΡΕΥΝΗΣΗ ΤΗΣ HYRULE</p><h3 class="map-travel-confirmation__title"></h3><p class="map-travel-confirmation__text">Πάτα ΜΕΤΑΚΙΝΗΣΗ για να πας εδώ, ή διάλεξε κατάστημα / side quest. Τα βήματα εξερεύνησης βήματα μετρούν αμέσως στη διαδρομή.</p><div class="map-location-options"></div><p class="map-location-feedback" role="status"></p><div class="map-travel-confirmation__actions"><button type="button" data-map-travel-cancel>ΑΚΥΡΩΣΗ</button><button type="button" data-map-pin-toggle>📌 ΠΙΝΕΖΑ</button><button type="button" data-map-travel-confirm disabled>ΜΕΤΑΚΙΝΗΣΗ</button></div></div>';
   document.body.appendChild(dialog);
   dialog.addEventListener("click",event=>{
    if(event.target===dialog){dialog.close();return;}
    const pinBtn=event.target.closest("[data-map-pin-toggle]");
    if(pinBtn){
     const target=dialog.dataset.destination||"";
     const seen=visitedLocations().includes(target)||String(localStorage.getItem("zeldaTravelerCurrentLocation")||"").trim()===target;
     const feedback=dialog.querySelector(".map-location-feedback");
     if(!seen){if(feedback)feedback.textContent="Η πινέζα μπαίνει όταν επισκεφθείς την περιοχή, ώστε να μη χαλάει η ομίχλη του χάρτη.";return;}
     const pinned=togglePin(target);
     pinBtn.textContent=pinned?"📌 ΑΦΑΙΡΕΣΕ ΠΙΝΕΖΑ":"📌 ΒΑΛΕ ΠΙΝΕΖΑ";
     if(feedback)feedback.textContent=pinned?"Η πινέζα μπήκε στην περιοχή. Θα τη βλέπεις σε κινητό και υπολογιστή.":"Η πινέζα αφαιρέθηκε.";
     return;
    }
    const cancel=event.target.closest("[data-map-travel-cancel]");
    if(cancel){dialog.close();return;}
    const userBtn=event.target.closest("[data-map-user]");
    if(userBtn){window.ZeldaPartyUI?.openTraveler?.(userBtn.dataset.mapUser);return;}
    const option=event.target.closest("[data-map-location-choice]");
    if(option&&option.dataset.type==="sidequest"){
     const quest=(dialog._sidequests||[]).find(item=>String(item.id)===option.dataset.id&&String(item.type)===option.dataset.sidequestType);
     if(quest)openSideQuestDetail(quest,dialog.dataset.destination||"");
     return;
    }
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
     const travelState=window.ZeldaWorldTravel?.getState?.()||{};
     if(travelState.pendingEncounter&&!travelState.pendingEncounter.resolved){
      if(feedback)feedback.textContent="Υπάρχει ανοιχτή μάχη. Ολοκλήρωσέ την πρώτα· μετά η μετακίνηση ανοίγει αμέσως.";
      return;
     }
     if(travelState.route){
      if(feedback)feedback.textContent="Ήδη ταξιδεύεις: "+travelState.route.from+" → "+travelState.route.to+" ("+Math.min(travelState.route.progress,travelState.route.required).toLocaleString("el-GR")+" / "+travelState.route.required.toLocaleString("el-GR")+" βήματα).";
      return;
     }
     if(travelState.recovery&&travelState.recovery.destination!==target){
      if(feedback)feedback.textContent="Πρώτα επιστροφή στο "+travelState.recovery.destination+" από το σπίτι από τα βήματα εξερεύνησης. Πάτα εκείνη την περιοχή στον χάρτη.";
      return;
     }
     if(type==="sidequest"&& !window.ZeldaTraveler?.startSideQuest?.(dialog.dataset.sidequestType||"checklist",id)){
      if(feedback)feedback.textContent="Δεν ήταν δυνατή η έναρξη της υποαποστολής. Έλεγξε αν έχεις ήδη ενεργή αποστολή ή αν σου λείπει κάποιο αντικείμενο.";
      return;
     }
     const current=String(localStorage.getItem("zeldaTravelerCurrentLocation")||"").trim();
     if(current===target&&!travelState.recovery){
      if(type==="shop"){
       window.ZeldaWorldTravel?.chooseExploration?.();
       dialog.close();
       window.ZeldaShops?.openShop?.();
       document.querySelectorAll(".town-shop-section").forEach(section=>section.classList.toggle("map-shop-highlight",section.dataset.shopId===id));
      }else if(type==="sidequest"){
       // Stay on the map popup, never jump to Αποστολές.
       const quest=(window.ZeldaTraveler?.listSideQuestsAt?.(target)||[])[0];
       dialog.close();
       if(quest)openSideQuestDetail(quest,target);
       renderAnchors();
      }else if(feedback){
       feedback.textContent="Ο Link βρίσκεται ήδη εδώ. Διάλεξε κατάστημα ή side quest, ή πάτα άλλη διαθέσιμη περιοχή στον χάρτη.";
      }
      return;
     }
     window.ZeldaWorldTravel?.chooseExploration?.(false);
     const started=window.ZeldaWorldTravel?.startRouteTo?.(target);
     if(started)dialog.close();
     else if(feedback)feedback.textContent="Δεν ξεκίνησε η μετακίνηση. Η περιοχή μπορεί να μην έχει ξεκλειδώσει ακόμη από την ιστορία.";
    }
   });
  }
  const node=window.ZeldaWorldMapNodes?.getNode?.(destination);
  const world=node?.world||(image()?.dataset.world==="dark"?"dark":"light");
  const shops=window.ZeldaShops?.getForLocation?.(destination,world)||[];
  const sidequests=window.ZeldaTraveler?.listSideQuestsAt?.(destination)||[];
  const options=[];
  const travelState=window.ZeldaWorldTravel?.getState?.()||{};
  const currentLocation=String(localStorage.getItem("zeldaTravelerCurrentLocation")||"").trim();
  const isRecoveryTarget=travelState.recovery&&travelState.recovery.destination===destination;
  const extraToday=window.ZeldaWorldTravel?.flowToday?.().exploration||0;
  const routeRequired=isRecoveryTarget?Math.max(100,Number(travelState.recovery.required)||100):2000;
  const routeCovered=Math.min(routeRequired,extraToday);
  options.push('<section class="map-location-group map-location-group--travel"><h4>ΜΕΤΑΚΙΝΗΣΗ</h4>');
  options.push('<button type="button" class="map-location-choice map-location-choice--explore is-selected" data-map-location-choice data-type="explore" data-id="explore"><strong>'+(isRecoveryTarget?"Επιστροφή στην περιοχή":currentLocation===destination?"Είσαι ήδη εδώ":"Μετακίνηση / εξερεύνηση εδώ")+'</strong><small>'+(currentLocation===destination&&!isRecoveryTarget?"Διάλεξε κατάστημα ή side quest παρακάτω, ή άλλη περιοχή στον χάρτη.":"Διαδρομή "+routeRequired.toLocaleString("el-GR")+" βήματα · βήματα εξερεύνησης "+extraToday.toLocaleString("el-GR")+" · καλύπτονται "+routeCovered.toLocaleString("el-GR")+(routeCovered>=routeRequired?" · φτάνεις αμέσως ✓":" · απομένουν "+(routeRequired-routeCovered).toLocaleString("el-GR")+" νέα βήματα"))+'</small></button>');
  options.push('</section>');
  options.push('<section class="map-location-group map-location-group--shops"><h4>ΜΑΓΑΖΙΑ & ΠΡΟΜΗΘΕΙΕΣ</h4>');
  if(shops.length){
   shops.forEach(shop=>{
    options.push('<button type="button" class="map-location-choice map-location-choice--shop" data-map-location-choice data-type="shop" data-id="'+escapeText(shop.id)+'"><strong>'+escapeText(shop.name)+'</strong><small>'+escapeText(shop.hoursLabel||"")+'</small></button>');
   });
  }else{
   options.push('<p class="map-location-empty">Στην περιοχή δεν υπάρχει κάποιο κατάστημα</p>');
  }
  options.push('</section>');
  options.push('<section class="map-location-group map-location-group--quests"><h4>SIDE QUEST ΠΕΡΙΟΧΗΣ</h4>');
  if(sidequests.length){
   const item=sidequests[0];
   const cost=Math.max(0,Number(item.cost)||0);
   const progress=Math.min(cost,Math.max(0,Number(item.progress)||0));
   options.push('<button type="button" class="map-location-choice map-location-choice--quest" data-map-location-choice data-type="sidequest" data-id="'+escapeText(item.id)+'" data-sidequest-type="'+escapeText(item.type)+'"><strong>'+escapeText(item.title)+'</strong><small>Βήματα: '+progress.toLocaleString("el-GR")+' / '+cost.toLocaleString("el-GR")+(item.type==="regional"?' εξερεύνησης':'')+'</small>'+(item.reward?'<small>Κέρδος: '+escapeText(item.reward)+'</small>':'')+'<small>Κατάσταση: '+escapeText(sideQuestStatusText(item))+'</small></button>');
  }else{
   options.push('<p class="map-location-empty">Οι ιστορίες της περιοχής για σήμερα τελείωσαν. Αύριο θα έχει νέα.</p>');
  }
  options.push('</section>');
  const usersHere=window.ZeldaPartyUI?.getTravelersAt?.(destination)||[];
  options.push('<section class="map-location-group map-location-group--users"><h4>ΧΡΗΣΤΕΣ ΣΤΗΝ ΠΕΡΙΟΧΗ</h4>');
  if(usersHere.length)usersHere.forEach(user=>options.push('<button type="button" class="map-location-choice map-location-choice--user" data-map-user="'+escapeText(user.id)+'"><strong>'+escapeText(user.name)+'</strong><small>Κεφάλαιο '+escapeText(user.chapter||1)+' · πάτα για προφίλ / ομάδα</small></button>'));
  else options.push('<p class="map-location-empty">Δεν υπάρχει άλλος χρήστης εδώ τώρα.</p>');
  options.push('</section>');
  dialog._sidequests=sidequests;
  dialog.dataset.destination=destination;
  dialog.dataset.selectionType="explore";
  dialog.dataset.selectionId="explore";
  dialog.dataset.sidequestType="";
  dialog.querySelector(".map-travel-confirmation__title").textContent=destination;
  dialog.querySelector(".map-location-options").innerHTML=options.join("");
  dialog.querySelectorAll("[data-map-location-choice]").forEach(option=>option.classList.toggle("is-selected",option.dataset.type==="explore"));
  dialog.querySelector(".map-location-feedback").textContent=travelState.recovery&&travelState.recovery.destination!==destination?"Πρώτα επιστροφή στο "+travelState.recovery.destination+" (βήματα επιστροφής).":"Η μετακίνηση είναι προεπιλεγμένη. Πάτα ΜΕΤΑΚΙΝΗΣΗ ή διάλεξε κατάστημα / side quest.";
  const pinBtn=dialog.querySelector("[data-map-pin-toggle]");if(pinBtn)pinBtn.textContent=mapPins().includes(destination)?"📌 ΑΦΑΙΡΕΣΕ ΠΙΝΕΖΑ":"📌 ΒΑΛΕ ΠΙΝΕΖΑ";
  const moveBtn=dialog.querySelector("[data-map-travel-confirm]");moveBtn.disabled=false;moveBtn.textContent=isRecoveryTarget?"ΕΠΙΣΤΡΟΦΗ":"ΜΕΤΑΚΙΝΗΣΗ";
  if(!dialog.open)dialog.showModal();
 }

 function toggleMapBox(buttonId,panelId){
  const button=document.getElementById(buttonId),panel=document.getElementById(panelId);
  if(!button||!panel)return;
  const open=panel.hidden;
  panel.hidden=!open;
  button.setAttribute("aria-expanded",open?"true":"false");
  if(open){window.ZeldaShops?.render?.();panel.scrollIntoView({behavior:"auto",block:"start"});}
 }
 document.addEventListener("click",event=>{
  if(event.target.closest("#mapShopsBtn")){window.ZeldaShops?.openShop?.();return;}
 });
 document.addEventListener("click",event=>{
  const toggle=event.target.closest("#worldMapToggle");
  if(toggle){if(activeWorld()!=="dark"&&!darkWorldUnlocked())return;setActiveWorld(activeWorld()==="dark"?"light":"dark");return;}
  const anchor=event.target.closest("[data-map-anchor]");
  if(!anchor)return;
  const card=destinationCard(anchor.dataset.mapAnchor);
  if(!card)return;
  // Recovery/route/pending disables destination cards, but a map tap must
  // never be silent: open the explorer with the exact reason/action.
  if(!card.disabled)card.click();
  renderAnchors();
  openTravelConfirmation(anchor.dataset.mapAnchor);
 });
 document.querySelector('[data-tab="map"]')?.addEventListener("click",()=>{
  window.ZeldaTraveler?.refreshWorldMap?.();
  requestAnimationFrame(renderAnchors);
 });
 const list=document.getElementById("worldTravelDestinations");
 if(list)new MutationObserver(renderAnchors).observe(list,{childList:true,subtree:true,attributes:true,attributeFilter:["class","disabled"]});
 const mapImage=image();
 if(mapImage)new MutationObserver(()=>{syncMapToggle();renderAnchors();}).observe(mapImage,{attributes:true,attributeFilter:["data-world","src"]});
 syncMapToggle();
 fetch("./data/runtime/world_map_nodes_v1.json?v=7").then(response=>{if(!response.ok)throw new Error("world map anchors");return response.json();}).then(value=>{
  data=value;
  window.ZeldaWorldMapNodes.status=data.status;
  renderAnchors();
  window.ZeldaTraveler?.refreshWorldMap?.();
 }).catch(error=>console.warn("Zelda map anchor data unavailable",error));
})();