/* Animations everywhere — visual only. No mechanic, save, probability,
   reward or step logic is touched; this layer only adds/removes CSS
   classes and decorative coin elements. Reduced motion disables it. */
(function(){
  "use strict";
  var reduced=false;
  try{reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;}catch(e){}
  function athensDate(){
    try{return new Intl.DateTimeFormat("en-CA",{timeZone:"Europe/Athens"}).format(new Date());}
    catch(e){return new Date().toISOString().slice(0,10);}
  }
  function athensHour(){
    try{return Number(new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Athens",hour:"2-digit",hour12:false}).format(new Date()))%24;}
    catch(e){return new Date().getHours();}
  }

  /* Map: weather + day-part overlay (water shimmer / fire flicker in CSS) */
  function weatherClass(){
    var api=window.ZeldaInteractiveDay;
    var id="sun";
    if(api&&typeof api.weatherInfo==="function"){
      try{id=String(api.weatherInfo(athensDate()).id||"sun");}catch(e){}
    }
    var map={rain:"zt-weather-rain",fog:"zt-weather-fog",wind:"zt-weather-wind",
      sun:"zt-weather-sun",clear:"zt-weather-sun",cloud:"zt-weather-fog"};
    var hour=athensHour();
    var part=hour>=21||hour<6?" zt-night":hour>=18?" zt-evening":"";
    return "zt-map-fx "+(map[id]||"zt-weather-sun")+part;
  }
  function ensureMapFx(){
    var viewport=document.getElementById("mapViewport");
    if(!viewport)return null;
    var fx=viewport.querySelector(".zt-map-fx");
    if(!fx){
      fx=document.createElement("div");
      fx.setAttribute("aria-hidden","true");
      viewport.appendChild(fx);
    }
    fx.className=weatherClass();
    return fx;
  }

  function retrigger(el,cls){
    if(!el||reduced)return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  /* Chronicle: scene text/title/choices fade in when they change */
  function watchChronicle(){
    ["storyLine1","storySceneTitle"].forEach(function(id){
      var el=document.getElementById(id);
      if(!el||!window.MutationObserver)return;
      new MutationObserver(function(){retrigger(el,"zt-anim-in");})
        .observe(el,{childList:true,characterData:true,subtree:true});
    });
    var choices=document.getElementById("storyChoicesPanel");
    if(choices&&window.MutationObserver){
      new MutationObserver(function(){retrigger(choices,"zt-anim-in");})
        .observe(choices,{childList:true});
    }
  }

  /* Items: newly unlocked card glows; heart gain pops */
  var knownUnlocked=null,lastHeartCount=null;
  function scanInventory(){
    var cards=document.querySelectorAll(".inventory-item-card.unlocked[data-item-key]");
    var keys=new Set();
    cards.forEach(function(card){keys.add(card.getAttribute("data-item-key"));});
    if(knownUnlocked&&!reduced){
      cards.forEach(function(card){
        if(!knownUnlocked.has(card.getAttribute("data-item-key"))){
          card.classList.add("zt-new-item");
          setTimeout(function(){card.classList.remove("zt-new-item");},4800);
        }
      });
    }
    if(keys.size)knownUnlocked=keys;
    var hearts=document.querySelectorAll(".zt-hero-hearts .heart-full");
    if(lastHeartCount!==null&&hearts.length>lastHeartCount&&!reduced&&hearts.length){
      retrigger(hearts[hearts.length-1],"zt-heart-pop");
    }
    if(hearts.length||document.querySelector(".zt-hero-hearts"))lastHeartCount=hearts.length;
  }

  /* Missions: completion stamp + reward dialog pop */
  function stampCompleted(){
    document.querySelectorAll(".sidequest-card").forEach(function(card){
      if(card.querySelector(".zt-stamp"))return;
      var text=card.textContent||"";
      if(/ΟΛΟΚΛΗΡΩΘΗΚΕ|ολοκληρώθηκε/.test(text)){
        var stamp=document.createElement("span");
        stamp.className="zt-stamp";
        stamp.setAttribute("aria-hidden","true");
        stamp.textContent="✓ ΟΛΟΚΛΗΡΩΘΗΚΕ";
        card.appendChild(stamp);
      }
    });
    document.querySelectorAll("dialog[open]").forEach(function(d){
      if(/ανταμοιβ|κέρδισες|Piece of Heart|ΟΛΟΚΛΗΡΩΣΗ/i.test(d.textContent||"")){
        d.classList.add("zt-reward-pop");
      }
    });
  }

  /* Shop: rupees fly on buy; bottle fills after purchase */
  function flyRupees(fromEl){
    if(reduced||!fromEl)return;
    var rect=fromEl.getBoundingClientRect();
    for(var i=0;i<6;i++){
      var coin=document.createElement("span");
      coin.className="zt-rupee-fly";
      coin.setAttribute("aria-hidden","true");
      coin.textContent="🪙";
      coin.style.left=(rect.left+rect.width/2+(i-2.5)*16)+"px";
      coin.style.top=(rect.top)+"px";
      coin.style.setProperty("--zt-fly-x",((i-2.5)*34)+"px");
      coin.style.animationDelay=(i*70)+"ms";
      document.body.appendChild(coin);
      setTimeout(function(c){return function(){c.remove();};}(coin),1600);
    }
  }
  function fillBottles(){
    if(reduced)return;
    document.querySelectorAll('.inventory-item-card[data-bottle-content]:not([data-bottle-content="empty"])')
      .forEach(function(card){
        card.classList.remove("zt-bottle-fill");
        void card.offsetWidth;
        card.classList.add("zt-bottle-fill");
        setTimeout(function(){card.classList.remove("zt-bottle-fill");},1800);
      });
  }
  function watchShop(){
    document.addEventListener("click",function(event){
      var buy=event.target&&event.target.closest?event.target.closest("[data-buy-ware]"):null;
      if(!buy||buy.disabled)return;
      flyRupees(buy);
      setTimeout(fillBottles,650);
    },true);
  }

  /* Battle result: victory glow + coin burst, defeat shake, heart pop */
  function coinBurst(el){
    if(reduced||!el)return;
    var rect=el.getBoundingClientRect();
    for(var i=0;i<8;i++){
      var coin=document.createElement("span");
      coin.className="zt-coin-burst";
      coin.setAttribute("aria-hidden","true");
      coin.textContent="🪙";
      coin.style.left=(rect.left+rect.width/2)+"px";
      coin.style.top=(rect.top+rect.height/2)+"px";
      var angle=(i/8)*Math.PI*2;
      coin.style.setProperty("--zt-bx",Math.round(Math.cos(angle)*90)+"px");
      coin.style.setProperty("--zt-by",Math.round(Math.sin(angle)*70-40)+"px");
      document.body.appendChild(coin);
      setTimeout(function(c){return function(){c.remove();};}(coin),1300);
    }
  }
  function watchBattleResults(){
    if(!window.MutationObserver)return;
    document.querySelectorAll(".battle-result").forEach(function(el){
      new MutationObserver(function(){
        var text=(el.textContent||"").trim();
        el.classList.remove("zt-win","zt-lose");
        if(/^Νίκη/.test(text)){void el.offsetWidth;el.classList.add("zt-win");coinBurst(el);}
        else if(/^Ήττα/.test(text)){void el.offsetWidth;el.classList.add("zt-lose");}
      }).observe(el,{childList:true,characterData:true,subtree:true});
    });
  }

  function init(){
    ensureMapFx();
    setInterval(ensureMapFx,10*60*1000);
    watchChronicle();
    watchShop();
    watchBattleResults();
    scanInventory();
    stampCompleted();
    if(window.MutationObserver){
      var pending=false;
      new MutationObserver(function(){
        if(pending)return;
        pending=true;
        setTimeout(function(){pending=false;scanInventory();stampCompleted();ensureMapFx();},350);
      }).observe(document.body,{childList:true,subtree:true});
    }
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);
  else init();

  window.ZeldaAnimations={ensureMapFx:ensureMapFx,weatherClass:weatherClass,
    flyRupees:flyRupees,fillBottles:fillBottles,coinBurst:coinBurst,
    scanInventory:scanInventory,stampCompleted:stampCompleted,reducedMotion:reduced};
})();
