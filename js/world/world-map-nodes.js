(function(){
 "use strict";
 let data=null;
 const viewport=()=>document.getElementById("mapViewport");
 const image=()=>document.getElementById("worldMapImage");
 const mapToggle=()=>document.getElementById("worldMapToggle");
 const destinationName=node=>String(node?.destination_name||node?.name||"");
 const destinationCard=name=>Array.from(document.querySelectorAll("#worldTravelDestinations [data-world-destination]")).find(node=>node.dataset.worldDestination===name);
 const escapeText=value=>String(value??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/\x27/g,"&#39;");
 function activeWorld(){return image()?.dataset.world==="dark"?"dark":"light";}
 const MAP_IMAGE_DIMENSIONS={light:[1920,1744],dark:[2280,2280]};
 // Larger live zoom around Link (2026-12-20): the existing real ALttP maps
 // stay unchanged; only the camera moves closer so terrain and fog read
 // clearly on a phone. Every layer uses this same transform.
 const MAP_ZOOM=1.8;
 let mapZoomTransform={zoom:MAP_ZOOM,offsetX:-40,offsetY:-40,focus:[50,50]};
 let mapZoomFocusName="";
 let mapZoomFocusKey="";
 let mapPanKey="";
 let mapDrag=null;
 let suppressMapAnchorClickUntil=0;
 function containedMapPoint(x,y,world=activeWorld()){
  const root=viewport();
  const [imageWidth,imageHeight]=MAP_IMAGE_DIMENSIONS[world]||MAP_IMAGE_DIMENSIONS.light;
  const width=Number(root?.clientWidth)||0;
  const height=Number(root?.clientHeight)||0;
  const viewportAspect=width>0&&height>0?width/height:1.1;
  return window.ZeldaMapGeometry?.mapPointToViewport?.(x,y,imageWidth,imageHeight,viewportAspect)||[x,y];
 }
 function applyMapZoomCss(){
  const root=viewport();
  if(!root)return;
  root.style.setProperty("--zt-map-zoom",String(mapZoomTransform.zoom));
  root.style.setProperty("--zt-map-offset-x",mapZoomTransform.offsetX+"%");
  root.style.setProperty("--zt-map-offset-y",mapZoomTransform.offsetY+"%");
  root.dataset.mapZoom=String(mapZoomTransform.zoom);
 }
 function setMapZoomFocus(rawPoint,world=activeWorld(),name="",force=false){
  if(!Array.isArray(rawPoint))return mapZoomTransform;
  const focusKey=world+":"+rawPoint[0]+","+rawPoint[1];
  if(!force&&focusKey===mapZoomFocusKey){applyMapZoomCss();return mapZoomTransform;}
  mapZoomFocusKey=focusKey;mapPanKey="";
  const contained=containedMapPoint(rawPoint[0],rawPoint[1],world);
  if(!contained)return mapZoomTransform;
  mapZoomTransform=window.ZeldaMapGeometry?.getMapZoomTransform?.(contained,MAP_ZOOM)||mapZoomTransform;
  mapZoomFocusName=String(name||"");
  applyMapZoomCss();
  return mapZoomTransform;
 }
 function setMapZoomFocusByName(name,world=activeWorld(),force=false){
  const node=(data?.nodes||[]).find(item=>(destinationName(item)===String(name||"")||item.name===String(name||""))&&item.world===world)
   ||(data?.nodes||[]).find(item=>destinationName(item)===String(name||"")||item.name===String(name||""));
  if(node)return setMapZoomFocus(node.point,world,destinationName(node),force);
  mapZoomFocusName=String(name||"");
  return mapZoomTransform;
 }
 function mapPointToViewport(x,y,world=activeWorld()){
  const contained=containedMapPoint(x,y,world);
  return window.ZeldaMapGeometry?.applyMapZoom?.(contained,mapZoomTransform)||contained;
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
 function fogCellOpacity(distance,zoom=1){
  // Fog stays solid over unvisited Hyrule, but the real terrain around
  // visited/current locations must actually be visible. Distances here are
  // zoomed viewport units, so the clear/gradient radii scale with zoom:
  // the same real area is revealed, only drawn larger.
  const d=Number(distance),z=Math.max(1,Number(zoom)||1);
  if(!Number.isFinite(d))return 1;
  if(d<=13*z)return 0;
  if(d>=19*z)return 1;
  return Math.round((d-13*z)/(6*z)*100)/100;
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
  const cols=48,rows=39;
  let html="";
  for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
   const cx=(col+0.5)*100/cols,cy=(row+0.5)*100/rows;
   const nearest=points.length?Math.min(...points.map(([x,y])=>Math.hypot(cx-x,(cy-y)*0.82))):Infinity;
   const opacity=fogCellOpacity(nearest,MAP_ZOOM);
   if(opacity>0)html+='<span class="world-map-fog-cell" style="left:'+(col*100/cols)+'%;top:'+(row*100/rows)+'%;opacity:'+opacity+';background:#000"></span>';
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
 function ensureMapPanControls(root,currentName,world){
  let button=document.getElementById("mapResetFocusBtn");
  if(!button){
   button=document.createElement("button");
   button.id="mapResetFocusBtn";
   button.type="button";
   button.className="map-reset-focus-btn";
   button.textContent="⌖ Link";
   button.setAttribute("aria-label","Επιστροφή χάρτη στη θέση του Link");
   root.appendChild(button);
   button.addEventListener("click",event=>{
    event.stopPropagation();
    mapPanKey="";
    const name=String(localStorage.getItem("zeldaTravelerCurrentLocation")||"").trim();
    if(name)setMapZoomFocusByName(name,activeWorld(),true);
    renderAnchors();
    window.ZeldaPartyUI?.loadTravelersOnMap?.();
   });
  }else if(button.parentElement!==root)root.appendChild(button);
  root.dataset.mapPan=currentName&&mapPanKey===world+":"+currentName?"1":"0";
 }
 function clampMapPan(){
  const min=100-100*MAP_ZOOM;
  mapZoomTransform.offsetX=Math.min(0,Math.max(min,mapZoomTransform.offsetX));
  mapZoomTransform.offsetY=Math.min(0,Math.max(min,mapZoomTransform.offsetY));
 }
 function bindMapPan(){
  const root=viewport();
  if(!root||root.dataset.mapPanBound==="1")return;
  root.dataset.mapPanBound="1";
  root.querySelectorAll("img").forEach(img=>{img.draggable=false;});
  root.addEventListener("pointerdown",event=>{
   if(event.target.closest("#mapResetFocusBtn"))return;
   if(event.pointerType==="mouse"&&event.button!==0)return;
   if(!event.target.closest("button"))event.preventDefault();
   mapDrag={id:event.pointerId,startX:event.clientX,startY:event.clientY,offsetX:mapZoomTransform.offsetX,offsetY:mapZoomTransform.offsetY,moved:false};
  });
  root.addEventListener("pointermove",event=>{
   if(!mapDrag||event.pointerId!==mapDrag.id)return;
   const dx=event.clientX-mapDrag.startX,dy=event.clientY-mapDrag.startY;
   if(!mapDrag.moved&&Math.hypot(dx,dy)<6)return;
   if(!mapDrag.moved)root.setPointerCapture?.(event.pointerId);
   mapDrag.moved=true;
   const width=Math.max(1,root.clientWidth),height=Math.max(1,root.clientHeight);
   mapZoomTransform.offsetX=mapDrag.offsetX+dx/width*100;
   mapZoomTransform.offsetY=mapDrag.offsetY+dy/height*100;
   clampMapPan();applyMapZoomCss();
   const currentName=String(localStorage.getItem("zeldaTravelerCurrentLocation")||"").trim();
   mapPanKey=activeWorld()+":"+currentName;
   // Do not rebuild anchors/fog mid-drag: replacing the pointer target can
   // cancel pointer capture. CSS translates every layer by the pan delta;
   // release re-registers exact coordinates.
   root.style.setProperty("--zt-map-pan-dx",(mapZoomTransform.offsetX-mapDrag.offsetX)+"%");
   root.style.setProperty("--zt-map-pan-dy",(mapZoomTransform.offsetY-mapDrag.offsetY)+"%");
   root.classList.add("is-map-panning");
  });
  const finish=event=>{
   if(!mapDrag||event.pointerId!==mapDrag.id)return;
   const moved=mapDrag.moved;mapDrag=null;
   if(moved){
    suppressMapAnchorClickUntil=Date.now()+350;
    root.classList.remove("is-map-panning");
    root.style.setProperty("--zt-map-pan-dx","0%");
    root.style.setProperty("--zt-map-pan-dy","0%");
    renderAnchors();
    window.ZeldaPartyUI?.loadTravelersOnMap?.();
   }
  };
  root.addEventListener("pointerup",finish);
  root.addEventListener("pointercancel",finish);
  root.addEventListener("click",event=>{
   if(Date.now()<suppressMapAnchorClickUntil&&event.target.closest("[data-map-anchor]")){
    event.preventDefault();event.stopPropagation();
   }
  },true);
 }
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
  // Fog clears only where Link has actually been (plus current location),
  // not everywhere progression merely unlocked. Real ALttP map artwork and
  // node positions are unchanged.
  const currentName=String(localStorage.getItem("zeldaTravelerCurrentLocation")||"").trim();
  if(currentName)markVisited(currentName);
  const visited=new Set(visitedLocations());const pins=new Set(mapPins());
  // Camera follows the current region before any layer is positioned,
  // unless the player has panned this same view to inspect another area.
  if(currentName&&mapPanKey!==world+":"+currentName)setMapZoomFocusByName(currentName,world);else applyMapZoomCss();
  ensureMapPanControls(root,currentName,world);
  const fogNodes=nodes.filter(node=>visited.has(destinationName(node))||destinationName(node)===currentName);
  renderFog(fogNodes.map(node=>{
   const [rawX,rawY]=node.point;
   return mapPointToViewport(rawX,rawY,world);
  }));
  syncMapToggle();
  layer.innerHTML=nodes.map(node=>{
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
   // Unvisited: no name/area shows (solid fog); only a dim gem remains so
   // travel to a newly unlocked region stays possible.
   return '<button type="button" class="world-map-anchor'+(node.kind==="crystal-dungeon"?" is-crystal":"")+(selected?" is-selected":"")+(here?" is-current":"")+(seen?"":" is-unvisited")+'" data-map-anchor="'+escapeText(destinationName(node))+'" style="left:'+Number(x)+'%;top:'+Number(y)+'%" aria-label="'+(seen?"Επιλογή περιοχής "+escapeText(node.label):"Διαθέσιμη περιοχή για μετακίνηση")+'" title="'+(seen?escapeText(node.label):"Διαθέσιμη περιοχή")+'">'+'<span class="world-map-anchor-gem" aria-hidden="true"></span>'+'<span class="world-map-anchor-label">'+escapeText(seen?node.label:"ΔΙΑΘΕΣΙΜΗ · ΠΑΤΑ")+'</span>'+(seen&&pins.has(destinationName(node))?'<span class="world-map-pin" aria-label="Πινέζα">📌</span>':'')+'</button>';
  }).join("");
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
  if(marker&&marker.parentElement===root)root.appendChild(marker);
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
  zoom:MAP_ZOOM,
  fogCellOpacity,darkWorldUnlocked,mapPins,togglePin,
  render:renderAnchors
 };
 let mapSideQuestDetail=null;
 function sideQuestStatusText(item){
  if(item.completed||item.status==="completed")return "Ολοκληρώθηκε ✓";
  if(item.active||item.status==="active")return "Σε εξέλιξη";
  if(item.locked||item.status==="locked")return "Κλειδωμένη — θα γίνει διαθέσιμη όταν αποκτήσεις τα απαιτούμενα αντικείμενα/πρόοδο";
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
    dialog.close();
    document.getElementById("mapTravelConfirmation")?.close?.();
    const current=String(localStorage.getItem("zeldaTravelerCurrentLocation")||"").trim();
    if(current!==target){
     window.ZeldaWorldTravel?.startRouteTo?.(target);
    }else{
     document.querySelector('.nav-btn[data-tab="missions"]')?.click();
     document.getElementById("sideMissionList")?.scrollIntoView({behavior:"smooth",block:"start"});
    }
   });
  }
  mapSideQuestDetail={item,destination};
  const cost=Math.min(2000,Math.max(0,Number(item.cost)||0));
  const progress=Math.min(cost,Math.max(0,Number(item.progress)||0));
  const remaining=Math.max(0,cost-progress);
  const rows=[
   ["Περιοχή",item.location||destination],
   ["Τι κάνεις",item.description||"Προαιρετική εξερεύνηση εκτός κύριας ιστορίας."],
   ["Εξέλιξη",progress.toLocaleString("el-GR")+" / "+cost.toLocaleString("el-GR")+" βήματα"+(remaining?" · απομένουν "+remaining.toLocaleString("el-GR")+" βήματα":"")],
   ["Κόστος","Έως "+cost.toLocaleString("el-GR")+" επιπλέον βήματα (μετακίνηση + αποστολή) · δεν χάνεται ημέρα, δεν μπλοκάρει την κύρια ιστορία"],
   ["Αν κερδίσεις / ανταμοιβή",item.reward||"Προμήθειες και βοήθεια στις μάχες"],
   ["Κατάσταση",sideQuestStatusText(item)]
  ];
  if(Array.isArray(item.stages)&&item.stages.length)rows.splice(2,0,["Στάδια",item.stages.join(" → ")]);
  dialog.querySelector(".map-travel-confirmation__title").textContent=item.title||"Side quest";
  dialog.querySelector(".map-location-options").innerHTML=rows.map(([label,value])=>'<div class="map-location-choice"><strong>'+escapeText(label)+'</strong><span style="display:block">'+escapeText(value)+'</span></div>').join("");
  dialog.querySelector(".map-location-feedback").textContent=item.completed?"Την έχεις ήδη ολοκληρώσει.":item.locked?"Δεν μπορεί να ξεκινήσει ακόμη.":item.active?"Είναι ήδη ενεργή· συνέχισε με τα βήματά σου.":"Πάτα ΕΝΑΡΞΗ όταν θέλεις εσύ· τίποτα δεν ξεκινά αυτόματα.";
  const startBtn=dialog.querySelector("[data-sidequest-detail-start]");
  startBtn.disabled=!!(item.completed||item.locked);
  startBtn.textContent=item.active?"ΣΥΝΕΧΕΙΑ SIDE QUEST":"ΕΝΑΡΞΗ SIDE QUEST";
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
       dialog.close();
       document.querySelector('.nav-btn[data-tab="missions"]')?.click();
       document.getElementById("sideMissionList")?.scrollIntoView({behavior:"smooth",block:"start"});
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
   options.push('<p>Αγόρασε αντικείμενα που βοηθούν στην εξερεύνηση και στις μάχες.</p>');
   shops.forEach(shop=>{
    const wares=shop.wares.map(ware=>'<li><strong>'+escapeText(ware.name)+'</strong><span class="map-location-ware-description">'+escapeText(ware.description)+'</span><small>'+Number(ware.price).toLocaleString("el-GR")+' Rupees</small></li>').join("");
    options.push('<button type="button" class="map-location-choice map-location-choice--shop" data-map-location-choice data-type="shop" data-id="'+escapeText(shop.id)+'"><strong>'+escapeText(shop.name)+'</strong><ul>'+wares+'</ul><small class="map-location-action-hint">Επίλεξε για να δεις το κατάστημα και να κάνεις αγορά.</small></button>');
   });
  }else{
   options.push('<p class="map-location-empty">Στην περιοχή δεν υπάρχει κάποιο κατάστημα</p>');
  }
  options.push('</section>');
  options.push('<section class="map-location-group map-location-group--quests"><h4>SIDE QUESTS · ΠΡΟΑΙΡΕΤΙΚΕΣ ΑΠΟΣΤΟΛΕΣ ΠΕΡΙΟΧΗΣ</h4>');
  if(sidequests.length){
   options.push('<p>Πάτα μια side quest για πληροφορίες εξέλιξης, κόστος και ανταμοιβή πριν ξεκινήσει.</p>');
   sidequests.forEach(item=>{
    const cost=Math.min(2000,Math.max(0,Number(item.cost)||0));
    const progress=Math.min(cost,Math.max(0,Number(item.progress)||0));
    options.push('<button type="button" class="map-location-choice map-location-choice--quest" data-map-location-choice data-type="sidequest" data-id="'+escapeText(item.id)+'" data-sidequest-type="'+escapeText(item.type)+'"><strong>'+escapeText(item.title)+'</strong><span>'+escapeText(item.description)+'</span><small>Κόστος: έως '+cost.toLocaleString("el-GR")+' βήματα · Εξέλιξη: '+progress.toLocaleString("el-GR")+' / '+cost.toLocaleString("el-GR")+'</small>'+(item.reward?'<small>Κερδίζεις: '+escapeText(item.reward)+'</small>':'')+'<small>Κατάσταση: '+escapeText(sideQuestStatusText(item))+'</small><small class="map-location-action-hint">Πάτα για πληροφορίες και έναρξη.</small></button>');
   });
  }else{
   options.push('<p class="map-location-empty">Στην περιοχή δεν υπάρχει κάποια side quest.</p>');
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
  if(open){window.ZeldaShops?.render?.();panel.scrollIntoView({behavior:"smooth",block:"start"});}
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