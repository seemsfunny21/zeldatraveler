/* Animated battles (Shakes & Fidget style), 2026-12-27.
   Pure presentation layer: the battle outcome, probability, item
   consumption, hearts, reward-once and countdown are all decided by the
   existing battle code before/after this runs. This module only shows
   Link striking, the selected items travelling to the enemy, and the
   enemy answering with a projectile that flies into Link's image.
   Tap anywhere on the overlay to skip; prefers-reduced-motion skips
   straight to the result. Sound is tiny WebAudio blips, best-effort. */
(function(){
  "use strict";
  var DAMAGE={sword:12,arrow:9,boomerang:7,bomb:18,magic:16,bee:10,goldenbee:25,fairy:0};
  var ICON={
    sword:{glyph:"⚔️",label:"ΣΠΑΘΙ"},
    arrow:{img:"./images/items/arrows.svg",label:"ΒΕΛΟΣ"},
    boomerang:{img:"./images/items/boomerang.svg",label:"ΜΠΟΥΜΕΡΑΝΓΚ"},
    bomb:{img:"./images/items/bombs.svg",label:"ΒΟΜΒΑ"},
    magic:{img:"./images/items/fire-rod.svg",label:"ΜΑΓΕΙΑ"},
    bee:{img:"./images/items/bee.svg",label:"ΜΕΛΙΣΣΑΚΙ"},
    goldenbee:{img:"./images/items/golden-bee.svg",label:"GOLDEN BEE"},
    fairy:{img:"./images/items/fairy.svg",label:"FAIRY"}
  };
  var audioCtx=null;
  function blip(freq,dur,type,gain){
    try{
      var AC=window.AudioContext||window.webkitAudioContext;
      if(!AC)return;
      if(!audioCtx)audioCtx=new AC();
      if(audioCtx.state==="suspended")audioCtx.resume();
      var osc=audioCtx.createOscillator(),g=audioCtx.createGain();
      osc.type=type||"square";osc.frequency.value=freq;
      g.gain.setValueAtTime(gain||0.04,audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001,audioCtx.currentTime+(dur||0.12));
      osc.connect(g);g.connect(audioCtx.destination);
      osc.start();osc.stop(audioCtx.currentTime+(dur||0.12));
    }catch(e){/* sound is optional */}
  }
  function reducedMotion(){
    try{return window.matchMedia("(prefers-reduced-motion: reduce)").matches;}catch(e){return false;}
  }
  /* Position of an element in the root's local coordinate space.
     offsetLeft/Top chains are used instead of getBoundingClientRect so
     the portrait battle card (rotated 90deg) still maps correctly. */
  function localCenter(el,root){
    var x=0,y=0,node=el;
    while(node&&node!==root){x+=node.offsetLeft||0;y+=node.offsetTop||0;node=node.offsetParent;}
    return {x:x+(el.offsetWidth||0)/2,y:y+(el.offsetHeight||0)/2,w:el.offsetWidth||0,h:el.offsetHeight||0};
  }
  function heartsHtml(current,max){
    var cur=Math.max(0,Math.min(20,Math.floor(Number(current)||0)));
    var mx=Math.max(cur,Math.min(20,Math.floor(Number(max)||cur)));
    return '<span class="heart-full">♥</span>'.repeat(cur)+'<span class="heart-empty">♥</span>'.repeat(Math.max(0,mx-cur));
  }
  function wait(ms,state){
    return new Promise(function(resolve){
      if(state.skipped){resolve();return;}
      var timer=setTimeout(function(){state.timers.delete(timer);resolve();},ms);
      state.timers.add(timer);
      state.wakers.push(resolve);
    });
  }
  function skipAll(state){
    if(state.skipped)return;
    state.skipped=true;
    state.timers.forEach(function(t){clearTimeout(t);});
    state.timers.clear();
    var wakers=state.wakers.splice(0);
    wakers.forEach(function(w){w();});
  }
  function projectile(overlay,from,to,kind,state,arc){
    return new Promise(function(resolve){
      var el=document.createElement("div");
      el.className="zt-battle-projectile zt-proj-"+kind;
      var icon=ICON[kind]||{};
      if(icon.img){var img=document.createElement("img");img.src=icon.img;img.alt="";el.appendChild(img);}
      else el.textContent=icon.glyph||"✦";
      el.style.left=from.x+"px";el.style.top=from.y+"px";
      overlay.appendChild(el);
      var dx=to.x-from.x,dy=to.y-from.y;
      var dur=state.skipped?0:560;
      var frames=arc
        ?[{transform:"translate(-50%,-50%) rotate(0deg)"},
          {transform:"translate(calc(-50% + "+(dx/2)+"px),calc(-50% + "+(dy/2-Math.max(46,Math.abs(dx)*0.28))+"px)) rotate(200deg)",offset:0.55},
          {transform:"translate(calc(-50% + "+dx+"px),calc(-50% + "+dy+"px)) rotate(360deg)"}]
        :[{transform:"translate(-50%,-50%) rotate(0deg)"},
          {transform:"translate(calc(-50% + "+dx+"px),calc(-50% + "+dy+"px)) rotate("+(kind==="boomerang"?540:kind==="arrow"?(dx<0?180:0):120)+"deg)"}];
      var done=false;
      var finish=function(){if(done)return;done=true;el.remove();resolve();};
      if(dur&&el.animate){
        var anim=el.animate(frames,{duration:dur,easing:"cubic-bezier(.3,.6,.4,1)",fill:"forwards"});
        anim.onfinish=finish;
        var timer=setTimeout(finish,dur+120);state.timers.add(timer);
      }else finish();
      if(state.skipped)finish();
    });
  }
  function damageNumber(overlay,at,text,cls){
    var el=document.createElement("div");
    el.className="zt-battle-damage "+(cls||"");
    el.textContent=text;
    el.style.left=at.x+"px";el.style.top=(at.y-30)+"px";
    overlay.appendChild(el);
    setTimeout(function(){el.remove();},1150);
  }
  function impact(overlay,at,kind){
    var el=document.createElement("div");
    el.className="zt-battle-impact"+(kind==="bomb"?" is-bomb":kind==="magic"?" is-magic":"");
    el.textContent=kind==="bomb"?"💥":kind==="magic"?"✨":"💢";
    el.style.left=at.x+"px";el.style.top=at.y+"px";
    overlay.appendChild(el);
    setTimeout(function(){el.remove();},620);
  }
  function flash(el,cls){
    if(!el)return;
    el.classList.remove(cls);void el.offsetWidth;el.classList.add(cls);
    setTimeout(function(){el.classList.remove(cls);},720);
  }
  /* opts: {root, enemyEl, linkEl, heartsEl, items:[{type,count}], won,
     damage, heartsBefore, heartsAfter, maxHearts, enemyName} */
  function play(opts){
    opts=opts||{};
    var root=opts.root;
    if(!root||reducedMotion())return Promise.resolve(false);
    var enemyEl=opts.enemyEl||root.querySelector(".battle-enemy-img,#bossImage");
    var linkEl=opts.linkEl||root.querySelector(".battle-link-img");
    if(!enemyEl||!linkEl)return Promise.resolve(false);
    var items=Array.isArray(opts.items)?opts.items:[];
    var won=!!opts.won;
    var state={skipped:false,timers:new Set(),wakers:[]};
    root.classList.add("zt-battle-animating");
    root.dataset.battleAnimating="true";
    var overlay=document.createElement("div");
    overlay.className="zt-battle-overlay";
    overlay.setAttribute("aria-hidden","true");
    var enemyPos=localCenter(enemyEl,root),linkPos=localCenter(linkEl,root);
    if(!enemyPos.w)enemyPos={x:(root.clientWidth||600)*0.18,y:(root.clientHeight||400)*0.45,w:0,h:0};
    if(!linkPos.w)linkPos={x:(root.clientWidth||600)*0.82,y:(root.clientHeight||400)*0.45,w:0,h:0};
    var hud=document.createElement("div");
    hud.className="zt-battle-hud";
    hud.innerHTML='<div class="zt-battle-hud-side"><span class="zt-battle-hud-name"></span>'+
      '<span class="zt-battle-hpbar"><span class="zt-battle-hpfill"></span></span></div>'+
      '<div class="zt-battle-hud-vs">⚔</div>'+
      '<div class="zt-battle-hud-side is-link"><span class="zt-battle-hud-name">LINK</span>'+
      '<span class="zt-battle-hud-hearts"></span></div>'+
      '<div class="zt-battle-skip">Πάτα για παράλειψη ▸▸</div>';
    hud.querySelector(".zt-battle-hud-name").textContent=String(opts.enemyName||"ΕΧΘΡΟΣ").toUpperCase();
    var hpFill=hud.querySelector(".zt-battle-hpfill");
    var hudHearts=hud.querySelector(".zt-battle-hud-hearts");
    hudHearts.innerHTML=heartsHtml(opts.heartsBefore,opts.maxHearts);
    overlay.appendChild(hud);
    root.appendChild(overlay);
    overlay.addEventListener("pointerdown",function(event){
      event.preventDefault();event.stopPropagation();skipAll(state);
    },true);
    var enemyHp=100;
    function setEnemyHp(value){
      enemyHp=Math.max(0,Math.min(100,value));
      hpFill.style.width=enemyHp+"%";
      hpFill.classList.toggle("is-low",enemyHp<=30);
    }
    setEnemyHp(100);
    /* Visual damage budget: on a win the bar empties exactly at the end,
       on a loss it stops part-way before the enemy answers. */
    var strikes=[{type:"sword",count:1}];
    items.forEach(function(item){
      if(!item||!DAMAGE.hasOwnProperty(item.type))return;
      var count=Math.max(1,Math.min(3,Math.floor(Number(item.count)||1)));
      strikes.push({type:item.type,count:count});
    });
    var totalDamage=strikes.reduce(function(sum,s){return sum+DAMAGE[s.type]*s.count;},0)||1;
    var hpPerDamage=(won?100:62)/totalDamage;
    function cleanup(){
      overlay.remove();
      root.classList.remove("zt-battle-animating");
      delete root.dataset.battleAnimating;
      [enemyEl,linkEl].forEach(function(el){
        el.classList.remove("zt-battle-hit","zt-battle-lunge-left","zt-battle-lunge-right","zt-battle-fallen");
      });
    }
    var sequence=(async function(){
      await wait(240,state);
      for(var i=0;i<strikes.length;i++){
        var strike=strikes[i];
        for(var n=0;n<strike.count;n++){
          if(state.skipped)break;
          if(strike.type==="fairy"){
            blip(880,0.18,"sine",0.05);
            await projectile(overlay,linkPos,{x:linkPos.x,y:linkPos.y-34},"fairy",state,true);
            if(opts.fairyHeals===false){damageNumber(overlay,linkPos,"+5%","is-heal");}
            else{hudHearts.innerHTML=heartsHtml(opts.maxHearts,opts.maxHearts);damageNumber(overlay,linkPos,"+♥","is-heal");}
            await wait(300,state);
            continue;
          }
          flash(linkEl,"zt-battle-lunge-left");
          blip(strike.type==="sword"?520:strike.type==="bomb"?180:700,0.1,"square",0.035);
          var target={x:enemyPos.x+(n-(strike.count-1)/2)*16,y:enemyPos.y+(n%2?14:-10)};
          await projectile(overlay,linkPos,target,strike.type,state,strike.type==="bomb");
          if(strike.type==="boomerang"&&!state.skipped){
            await projectile(overlay,target,linkPos,"boomerang",state,true);
          }
          impact(overlay,target,strike.type);
          flash(enemyEl,"zt-battle-hit");
          blip(strike.type==="bomb"?90:240,strike.type==="bomb"?0.32:0.12,strike.type==="bomb"?"sawtooth":"square",0.05);
          setEnemyHp(enemyHp-DAMAGE[strike.type]*hpPerDamage);
          damageNumber(overlay,target,"-"+DAMAGE[strike.type],"");
          await wait(330,state);
        }
        if(state.skipped)break;
      }
      if(!state.skipped){
        if(won){
          setEnemyHp(0);
          flash(enemyEl,"zt-battle-fallen");
          damageNumber(overlay,enemyPos,"ΝΙΚΗ!","is-win");
          blip(660,0.16,"triangle",0.05);
          setTimeout(function(){blip(880,0.22,"triangle",0.05);},140);
          await wait(720,state);
        }else{
          /* The enemy answers: its attack visibly flies into Link. */
          flash(enemyEl,"zt-battle-lunge-right");
          blip(320,0.12,"sawtooth",0.04);
          var orb=document.createElement("div");
          orb.className="zt-battle-projectile zt-proj-enemy";
          orb.textContent="🔥";
          orb.style.left=enemyPos.x+"px";orb.style.top=enemyPos.y+"px";
          overlay.appendChild(orb);
          var dx=linkPos.x-enemyPos.x,dy=linkPos.y-enemyPos.y;
          await new Promise(function(resolve){
            var done=false,finish=function(){if(done)return;done=true;orb.remove();resolve();};
            if(orb.animate&&!state.skipped){
              var anim=orb.animate([
                {transform:"translate(-50%,-50%) scale(.7)"},
                {transform:"translate(calc(-50% + "+(dx/2)+"px),calc(-50% + "+(dy/2-40)+"px)) scale(1.25)",offset:0.55},
                {transform:"translate(calc(-50% + "+dx+"px),calc(-50% + "+dy+"px)) scale(1)"}
              ],{duration:580,easing:"cubic-bezier(.3,.6,.4,1)",fill:"forwards"});
              anim.onfinish=finish;
              var timer=setTimeout(finish,720);state.timers.add(timer);
            }else finish();
          });
          impact(overlay,linkPos,"magic");
          flash(linkEl,"zt-battle-hit");
          blip(140,0.28,"sawtooth",0.055);
          var lost=Math.max(0,Math.floor(Number(opts.heartsBefore)||0)-Math.floor(Number(opts.heartsAfter)||0));
          damageNumber(overlay,linkPos,lost>0?"-"+lost+" ♥":"ΗΤΤΑ","is-link-hit");
          hudHearts.innerHTML=heartsHtml(opts.heartsAfter,opts.maxHearts);
          if(opts.heartsEl)opts.heartsEl.innerHTML=heartsHtml(opts.heartsAfter,opts.maxHearts);
          await wait(760,state);
        }
      }
    })();
    return sequence.then(function(){cleanup();return true;},function(){cleanup();return false;});
  }
  window.ZeldaBattleAnimation={play:play,reducedMotion:reducedMotion};
})();
