(function(){
"use strict";
// Phase B interactive day: local-first, additive. Story progression, bonus
// thresholds and canonical item gating stay in their existing engines; this
// module only allocates today's goal into activities and records optional
// walk/shop/enemy/NPC/hidden-spot outcomes. Rewards are rupees/info only.
const KEY="zeldaTravelerInteractiveDayV1";
const ENEMY_RANGES={story:[1,2],adventure:[2,4],excitement:[5,9],hardcore:[20,20]};
const REWARDS={story:10,adventure:20,excitement:35,hardcore:60};
function splitDay(goal){
 const total=Math.max(0,Math.floor(Number(goal)||0));
 const mission=Math.round(total*0.6/50)*50;
 const walk=Math.round(total*0.2/50)*50;
 const shop=Math.round(total*0.1/50)*50;
 return {total,mission,walk,shop,enemy:Math.max(0,total-mission-walk-shop)};
}
function enemyRange(mode){return (ENEMY_RANGES[mode]||ENEMY_RANGES.story).slice();}
function enemyCount(mode,seed){
 const [min,max]=enemyRange(mode);
 if(min===max)return min;
 let hash=0;const text=String(seed||"");
 for(let i=0;i<text.length;i++)hash=(hash*31+text.charCodeAt(i))>>>0;
 return min+(hash%(max-min+1));
}
function routeChoice(kind){
 return kind==="long"
  ?{kind:"long",label:"Μακρά ασφαλής διαδρομή",stepMultiplier:1.5,enemyMultiplier:0.5,rewardMultiplier:1.5}
  :{kind:"short",label:"Σύντομη διαδρομή με εχθρούς",stepMultiplier:1,enemyMultiplier:1,rewardMultiplier:1};
}
function dayPart(hour){
 const h=Math.max(0,Math.min(23,Math.floor(Number(hour)||0)));
 if(h>=21||h<6)return {id:"night",label:"Νύχτα",enemyBonus:1,shopsOpen:false};
 if(h<12)return {id:"morning",label:"Πρωί",enemyBonus:0,shopsOpen:true};
 if(h<18)return {id:"day",label:"Μέρα",enemyBonus:0,shopsOpen:true};
 return {id:"evening",label:"Σούρουπο",enemyBonus:0,shopsOpen:true};
}
function weatherFor(date){
 const kinds=["Ηλιοφάνεια","Συννεφιά","Ψιλή βροχή","Άνεμος","Ομίχλη"];
 let hash=0;for(const ch of String(date||""))hash=(hash*33+ch.charCodeAt(0))>>>0;
 return kinds[hash%kinds.length];
}
function shopOffer(date){
 const wares=["Καρδιά","Βέλη","Βόμβες","Κόκκινο φίλτρο","Μέλισσα"];
 let hash=0;for(const ch of String(date||""))hash=(hash*37+ch.charCodeAt(0))>>>0;
 return {ware:wares[hash%wares.length],discount:10+(hash%3)*5};
}
function achievements(stats){
 const s=stats||{};const out=[];
 if(Number(s.walks)>0)out.push("Πρώτη βόλτα");
 if(Number(s.enemies)>=10)out.push("10 εχθροί στον δρόμο");
 if(Number(s.shops)>0)out.push("Πρώτο κατάστημα");
 if(Number(s.npc)>0)out.push("Φίλος των χωρικών");
 if(Number(s.hidden)>0)out.push("Ανακάλυψη κρυμμένου σημείου");
 if(Number(s.helped)>0)out.push("Βοήθησες φίλο με βήματα");
 return out;
}
function interpolate(a,b,progress){
 const p=Math.max(0,Math.min(1,Number(progress)||0));
 return [a[0]+(b[0]-a[0])*p,a[1]+(b[1]-a[1])*p];
}
function todayKey(){try{return typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10);}catch(_){return new Date().toISOString().slice(0,10);}}
function playerKey(){try{return localStorage.getItem("zeldaTravelerActivePlayerId")||"guest";}catch(_){return "guest";}}
function read(){
 try{const all=(typeof readStoredObject==="function"?readStoredObject(KEY):{});const mine=all[playerKey()];
  return mine&&typeof mine==="object"?mine:{date:"",done:{},diary:[],stats:{walks:0,enemies:0,shops:0,npc:0,hidden:0,helped:0},route:"short",hiddenSpots:[]};
 }catch(_){return {date:"",done:{},diary:[],stats:{walks:0,enemies:0,shops:0,npc:0,hidden:0,helped:0},route:"short",hiddenSpots:[]};}
}
function write(state){
 try{const all=(typeof readStoredObject==="function"?readStoredObject(KEY):{});all[playerKey()]=state;localStorage.setItem(KEY,JSON.stringify(all));}catch(_){}
}
function ensureToday(state){
 const today=todayKey();
 if(state.date!==today){state.date=today;state.done={};state.diary=[];}
 return state;
}
function todaySteps(){
 const label=document.getElementById("todayStepsTotal")?.textContent||"";
 const match=label.replace(/\./g,"").match(/(\d+)\s*\//);
 if(match)return Number(match[1]);
 return Math.max(0,Math.floor(Number(window.latestZeldaTodaySteps)||0));
}
function dailyGoal(){
 const label=document.getElementById("todayStepsTotal")?.textContent||"";
 const match=label.replace(/\./g,"").match(/\/\s*(\d+)/);
 return match?Number(match[1]):5000;
}
function grantRupees(amount){
 try{
  if(typeof battleState!=="undefined"&&battleState){battleState.rupees=Math.max(0,Math.floor(Number(battleState.rupees)||0))+amount;
   localStorage.setItem("zeldaTravelerBattleState",JSON.stringify(battleState));
   if(typeof queueGameStateSave==="function")queueGameStateSave();}
 }catch(_){}
}
const ACTIVITIES=[
 {id:"mission",label:"Κύρια αποστολή",stat:null},
 {id:"walk",label:"Βόλτα περιοχής",stat:"walks"},
 {id:"shop",label:"Κατάστημα",stat:"shops"},
 {id:"enemy",label:"Εχθρός στον δρόμο",stat:"enemies"},
 {id:"npc",label:"Αποστολή χωρικού",stat:"npc"},
 {id:"hidden",label:"Κρυμμένο σημείο",stat:"hidden"}
];
function thresholds(split){
 return {mission:split.mission,walk:split.mission+split.walk,shop:split.mission+split.walk+split.shop,
  enemy:split.total,npc:split.mission+split.walk,hidden:split.mission+Math.round(split.walk/2)};
}
function complete(id){
 const state=ensureToday(read());const split=splitDay(dailyGoal());const need=thresholds(split)[id]||0;
 if(state.done[id]||todaySteps()<need)return false;
 const mode=window.ZeldaGameModes?.getMode?.()||"story";
 const route=routeChoice(state.route);
 const reward=Math.round((REWARDS[mode]||10)*route.rewardMultiplier);
 state.done[id]=true;
 const activity=ACTIVITIES.find(item=>item.id===id);
 if(activity?.stat)state.stats[activity.stat]=(Number(state.stats[activity.stat])||0)+1;
 if(id==="hidden"){const spot="Κρυμμένο σημείο "+todayKey();if(!state.hiddenSpots.includes(spot))state.hiddenSpots.push(spot);}
 state.diary.push((activity?.label||id)+" ολοκληρώθηκε · +"+reward+" Rupees");
 write(state);grantRupees(reward);render();return true;
}
function render(){
 const host=document.getElementById("interactiveDayPanel");if(!host)return;
 const state=ensureToday(read());const split=splitDay(dailyGoal());const steps=todaySteps();
 const mode=window.ZeldaGameModes?.getMode?.()||"story";
 const part=dayPart(new Date().getHours());const offer=shopOffer(todayKey());
 const enemies=enemyCount(mode,todayKey()+playerKey())+(part.enemyBonus?1:0);
 const need=thresholds(split);
 host.innerHTML=
  '<h3>ΗΜΕΡΑ ΠΕΡΙΠΕΤΕΙΑΣ · '+part.label+' · '+weatherFor(todayKey())+'</h3>'+
  '<p>Στόχος '+split.total.toLocaleString("el-GR")+' = αποστολή '+split.mission.toLocaleString("el-GR")+
  ' + βόλτα '+split.walk.toLocaleString("el-GR")+' + κατάστημα '+split.shop.toLocaleString("el-GR")+
  ' + εχθρός '+split.enemy.toLocaleString("el-GR")+'. Σήμερα: '+steps.toLocaleString("el-GR")+' βήματα.</p>'+
  '<p>Εχθροί στον δρόμο σήμερα: '+enemies+' · Προσφορά ημέρας: '+offer.ware+' -'+offer.discount+'%'+
  (part.shopsOpen?"":" · Τα καταστήματα είναι κλειστά τη νύχτα")+'</p>'+
  '<div class="interactive-route"><button type="button" data-route="short" aria-pressed="'+(state.route!=="long")+'">Σύντομη με εχθρούς</button>'+
  '<button type="button" data-route="long" aria-pressed="'+(state.route==="long")+'">Μακρά ασφαλής · καλύτερη αμοιβή</button></div>'+
  '<div class="interactive-activities">'+ACTIVITIES.map(activity=>{
    const done=!!state.done[activity.id];const ready=steps>=(need[activity.id]||0);
    return '<button type="button" data-activity="'+activity.id+'" '+(done||!ready?"disabled":"")+'>'+
     activity.label+' · '+(done?"Ολοκληρώθηκε":ready?"Έτοιμο":Math.min(steps,need[activity.id]).toLocaleString("el-GR")+" / "+need[activity.id].toLocaleString("el-GR"))+'</button>';
  }).join("")+'</div>'+
  '<p>🧚 Η νεράιδα σε ακολουθεί στον χάρτη, δείχνει κρυμμένα σημεία και προειδοποιεί για εχθρούς.</p>'+
  (achievements(state.stats).length?'<p>Επιτεύγματα: '+achievements(state.stats).join(" · ")+'</p>':"")+
  (state.diary.length?'<h4>Ημερολόγιο ημέρας</h4><ul>'+state.diary.map(line=>"<li>"+line+"</li>").join("")+"</ul>":"");
 host.querySelectorAll("[data-route]").forEach(button=>button.addEventListener("click",()=>{
   const next=ensureToday(read());next.route=button.dataset.route;write(next);render();
 }));
 host.querySelectorAll("[data-activity]").forEach(button=>button.addEventListener("click",()=>complete(button.dataset.activity)));
 renderFairy();
}
function renderFairy(){
 const viewport=document.getElementById("mapViewport");if(!viewport)return;
 let fairy=document.getElementById("interactiveFairy");
 if(!fairy){fairy=document.createElement("span");fairy.id="interactiveFairy";fairy.className="interactive-fairy";
  fairy.textContent="🧚";fairy.title="Νεράιδα συνοδός";viewport.appendChild(fairy);}
 const marker=document.getElementById("linkMarker");
 if(marker){fairy.style.left=marker.style.left;fairy.style.top=marker.style.top;}
}
function positionOnRoute(){
 const travel=window.ZeldaWorldTravel?.getState?.()||{};const route=travel.route;
 if(!route)return null;
 const from=window.ZeldaWorldMapNodes?.getPoint?.(route.from);
 const to=window.ZeldaWorldMapNodes?.getPoint?.(route.to);
 if(!from||!to||!route.required)return null;
 return interpolate(from,to,Number(route.progress)/Number(route.required));
}
function init(){
 const missions=document.getElementById("tab-missions");
 if(missions&&!document.getElementById("interactiveDayPanel")){
  const panel=document.createElement("section");
  panel.id="interactiveDayPanel";panel.className="interactive-day-panel style-01";
  missions.appendChild(panel);
 }
 render();setInterval(render,30000);
}
window.ZeldaInteractiveDay={splitDay,enemyRange,enemyCount,routeChoice,dayPart,weatherFor,shopOffer,
 achievements,interpolate,complete,render,positionOnRoute,read:()=>ensureToday(read())};
if(typeof document!=="undefined"){
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
}
})();
