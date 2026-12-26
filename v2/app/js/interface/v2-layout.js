'use strict';
/* v2 layout adapter: rearranges existing live game panels without replacing game logic. */
(function(){
  function init(){
    if(document.documentElement.dataset.ztV2Ready==='1')return;
    const shell=document.querySelector('.app-shell');
    const main=shell?.querySelector('main.parchment-panel');
    const navWrap=document.querySelector('.bottom-nav-wrap');
    if(!shell||!main||!navWrap)return;
    document.documentElement.dataset.ztV2Ready='1';

    /* The existing app ships map first. V2 presents the Chronicle first, then the map. */
    const chronicle=document.getElementById('tab-chronicle');
    const map=document.getElementById('tab-map');
    const missions=document.getElementById('tab-missions');
    const settings=document.getElementById('tab-settings');
    const items=document.getElementById('tab-items');
    if(chronicle&&map)main.insertBefore(chronicle,map);
    if(items)items.hidden=true;

    /* Place the original navigation beside the existing live panels. */
    const workspace=document.createElement('div');
    workspace.className='v2-workspace';
    const rail=document.createElement('aside');
    rail.className='v2-nav-rail';
    rail.setAttribute('aria-label','Κύρια πλοήγηση');
    navWrap.classList.add('v2-nav-rail-wrap');
    const nav=navWrap.querySelector('.bottom-nav');
    if(nav){
      nav.querySelector('[data-tab="items"]')?.remove();
      const mapButton=nav.querySelector('[data-tab="map"]');
      const mapLabel=mapButton?.querySelector('span');
      if(mapLabel)mapLabel.textContent='ΧΑΡΤΗΣ';
      rail.appendChild(navWrap);
    }
    shell.insertBefore(workspace,main);
    workspace.appendChild(rail);
    workspace.appendChild(main);

    /* All daily-use areas live on one continuous vertical page. */
    [chronicle,map,missions,settings].filter(Boolean).forEach((view)=>{
      view.classList.add('v2-page-section');
      view.classList.toggle('active',view===chronicle);
      view.style.removeProperty('display');
      view.removeAttribute('aria-hidden');
      view.hidden=false;
    });
    if(map){
      map.style.removeProperty('display');
      map.style.display='flex';
      map.setAttribute('aria-hidden','false');
    }
    if(items){items.hidden=true;items.style.display='none';items.setAttribute('aria-hidden','true');}
    nav?.querySelectorAll('.nav-btn').forEach(btn=>{
      btn.classList.toggle('active',btn.dataset.tab==='chronicle');
      btn.setAttribute('aria-current',btn.dataset.tab==='chronicle'?'location':'false');
    });

    /* Capture before the legacy tab switcher: v2 navigation scrolls, never hides the other sections. */
    nav?.addEventListener('click',event=>{
      const btn=event.target.closest('.nav-btn');
      if(!btn)return;
      const target=btn.dataset.tab;
      if(target==='items')return;
      const section=document.getElementById('tab-'+target);
      if(!section)return;
      event.preventDefault();
      event.stopPropagation();
      event.stopImmediatePropagation();
      nav.querySelectorAll('.nav-btn').forEach(item=>{
        const active=item===btn;
        item.classList.toggle('active',active);
        item.setAttribute('aria-current',active?'location':'false');
      });
      section.scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'start'});
    },true);

    if('IntersectionObserver' in window){
      const visible=new Map();
      const observer=new IntersectionObserver(entries=>{
        entries.forEach(entry=>visible.set(entry.target,entry.isIntersecting?entry.intersectionRatio:0));
        let best=null,ratio=0;
        visible.forEach((value,node)=>{if(value>ratio){ratio=value;best=node;}});
        if(best){
          nav?.querySelectorAll('.nav-btn').forEach(btn=>{
            const active=btn.dataset.tab===best.id.replace('tab-','');
            btn.classList.toggle('active',active);
            btn.setAttribute('aria-current',active?'location':'false');
          });
        }
      },{root:null,rootMargin:'-18% 0px -58% 0px',threshold:[0,.12,.25,.5,.75]});
      [chronicle,map,missions,settings].filter(Boolean).forEach(section=>observer.observe(section));
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});
  else init();
})();