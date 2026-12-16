(function(){
  "use strict";
  const dialog=document.getElementById("ztSettingsTravelersDialog");
  const list=document.getElementById("travelersList");
  const summary=document.getElementById("travelersSummary");
  const overlay=document.getElementById("ztTravelerProfileOverlay");
  const profile=document.getElementById("travelerProfileContent");
  const title=document.getElementById("travelerProfileTitle");
  const close=document.getElementById("travelerProfileClose");
  if(!dialog||!list||!summary||!overlay||!profile||!close)return;
  const esc=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
  const asset=name=>"./images/items/"+String(name||"").toLowerCase().replace(/['’]/g,"").replace(/×/g,"x").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")+".svg";
  const weaponNames=["Golden Sword","Tempered Sword","Master Sword","Fighter's Sword","Silver Arrows","Bow","Magical Boomerang","Boomerang","Hookshot","Magic Hammer","Fire Rod","Ice Rod","Cane of Somaria","Cane of Byrna","Bombs","Shovel","Bug-Catching Net"];
  const armorNames=["Red Mail","Blue Mail","Green Tunic"];
  const shieldNames=["Mirror Shield","Red Shield","Fighter's Shield"];
  const gearOrder={weapon:["Golden Sword","Tempered Sword","Master Sword","Fighter's Sword"],armor:["Red Mail","Blue Mail","Green Tunic"],shield:["Mirror Shield","Red Shield","Fighter's Shield"]};
  const has=(items,name)=>items.some(item=>String(item).toLowerCase()===name.toLowerCase());
  const best=(items,kind)=>gearOrder[kind].find(name=>has(items,name))||"";
  function gearItem(name,equipped){return '<div class="traveler-gear-item '+(equipped?'is-equipped':'')+'"><img src="'+asset(name)+'" alt="" loading="lazy"><span>'+esc(name)+(equipped?' · ΕΜΦΑΝΙΣΗ':'')+'</span></div>';}
  function extraItem(name){return '<span class="traveler-extra-chip"><img src="'+asset(name)+'" alt="" loading="lazy">'+esc(name)+'</span>';}
  function renderProfile(player){
    const items=Array.isArray(player.unlockedItems)?player.unlockedItems:[];
    const weapon=best(items,"weapon"),armor=best(items,"armor")||"Green Tunic",shield=best(items,"shield");
    const weapons=weaponNames.filter(name=>has(items,name));
    const armors=armorNames.filter(name=>name==="Green Tunic"||has(items,name));
    const shields=shieldNames.filter(name=>has(items,name));
    const battle=player.battle||{},hearts=Math.max(0,Math.min(20,Number(battle.hearts)||0)),maxHearts=Math.max(3,Math.min(20,Number(battle.maxHearts)||3));
    const heartsText="♥".repeat(hearts)+"♡".repeat(Math.max(0,maxHearts-hearts));
    const bottles=Math.max(0,Math.min(4,Number(battle.bottles)||0)),fairies=Math.max(0,Number(battle.fairies)||0);
    const potionList=["red","green","blue"].filter(color=>Number(battle.potions?.[color])>0).map(color=>({red:"Red Potion",green:"Green Potion",blue:"Blue Potion"}[color]));
    const other=items.filter(name=>!weaponNames.includes(name)&&!armorNames.includes(name)&&!shieldNames.includes(name)&&!/^Bottle/.test(name)&&!["Fairy","Fairy Bottle"].includes(name));
    title.textContent=String(player.name||"ΤΑΞΙΔΙΩΤΗΣ").toLocaleUpperCase("el-GR");
    profile.innerHTML=
      '<p class="traveler-profile-meta">Κεφάλαιο '+esc(player.chapter||1)+(player.location?' · '+esc(player.location):'')+'</p>'+
      '<div class="traveler-showcase">'+
        '<div class="traveler-gear-column"><p class="traveler-gear-heading">ΟΠΛΑ</p>'+
          (weapons.length?weapons.map(name=>gearItem(name,name===weapon)).join(""):'<p class="traveler-profile-meta">Δεν έχει ξεκλειδώσει όπλα.</p>')+
        '</div>'+
        '<div><div class="traveler-avatar-stage"><img src="./images/link-battle.svg" alt="Link" loading="lazy"><div class="traveler-equipped-badges">'+
          (weapon?'<img src="'+asset(weapon)+'" alt="Όπλο: '+esc(weapon)+'" title="'+esc(weapon)+'">':'')+
          '<img src="'+asset(armor)+'" alt="Πανοπλία: '+esc(armor)+'" title="'+esc(armor)+'">'+
          (shield?'<img src="'+asset(shield)+'" alt="Ασπίδα: '+esc(shield)+'" title="'+esc(shield)+'">':'')+
          '</div></div><p class="traveler-avatar-caption">ΕΜΦΑΝΙΣΗ LINK · ΚΑΛΥΤΕΡΗ ΞΕΚΛΕΙΔΩΜΕΝΗ ΒΑΘΜΙΔΑ</p></div>'+
        '<div class="traveler-gear-column"><p class="traveler-gear-heading">ΠΑΝΟΠΛΙΑ & ΑΣΠΙΔΕΣ</p>'+
          armors.map(name=>gearItem(name,name===armor)).join("")+
          (shields.length?shields.map(name=>gearItem(name,name===shield)).join(""):'<p class="traveler-profile-meta">Δεν έχει ξεκλειδώσει ασπίδα.</p>')+
        '</div></div>'+
      '<div class="traveler-vitals"><span class="traveler-heart-row" aria-label="'+hearts+' από '+maxHearts+' καρδιές">'+heartsText+'</span><span>🧚 '+fairies+' νεράιδες</span><span>🧴 '+bottles+'/4 μπουκάλια</span></div>'+
      (potionList.length?'<div class="traveler-inventory-extra"><h4>ΦΙΛΤΡΑ</h4><div class="traveler-extra-grid">'+potionList.map(extraItem).join("")+'</div></div>':'')+
      (other.length?'<div class="traveler-inventory-extra"><h4>ΑΛΛΑ ΞΕΚΛΕΙΔΩΜΕΝΑ ΑΝΤΙΚΕΙΜΕΝΑ</h4><div class="traveler-extra-grid">'+other.map(extraItem).join("")+'</div></div>':'');
    overlay.hidden=false;
  }
  async function load(){
    list.innerHTML='<div class="traveler-empty">Φόρτωση ταξιδιωτών...</div>';
    summary.textContent="Αναζήτηση παικτών με αποθηκευμένη πρόοδο περιπέτειας.";
    try{
      const data=await window.zeldaListTravelers?.();
      if(!data||!Array.isArray(data.travelers))throw new Error("Δεν ήταν δυνατή η φόρτωση των ταξιδιωτών.");
      const travelers=data.travelers;
      summary.textContent=travelers.length?travelers.length+" ταξιδιώτες έχουν ξεκινήσει την περιπέτεια.":"Δεν υπάρχουν ακόμη ταξιδιώτες με πρόοδο περιπέτειας.";
      list.replaceChildren();
      if(!travelers.length){list.innerHTML='<div class="traveler-empty">Οι ταξιδιώτες θα εμφανιστούν εδώ μόλις ξεκινήσουν την περιπέτειά τους.</div>';return;}
      travelers.forEach(player=>{
        const button=document.createElement("button");
        button.type="button";button.className="zt-settings-tile traveler-list-row";
        const icon=document.createElement("img");icon.className="traveler-list-avatar";icon.src="./images/link-battle.svg";icon.alt="";
        const copy=document.createElement("span");copy.className="traveler-list-copy";
        const name=document.createElement("strong");name.textContent=player.name||"Ταξιδιώτης";
        const detail=document.createElement("small");detail.textContent="Κεφάλαιο "+(player.chapter||1)+" · Προβολή εξοπλισμού και αντικειμένων";
        copy.append(name,detail);button.append(icon,copy);
        button.addEventListener("click",()=>renderProfile(player));
        list.append(button);
      });
    }catch(error){
      list.innerHTML='<div class="traveler-empty">'+esc(error.message||"Παρουσιάστηκε σφάλμα.")+'</div>';
      summary.textContent="Δεν ήταν δυνατή η εμφάνιση της λίστας.";
    }
  }
  close.addEventListener("click",()=>{overlay.hidden=true;});
  overlay.addEventListener("click",event=>{if(event.target===overlay)overlay.hidden=true;});
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!overlay.hidden)overlay.hidden=true;});
  dialog.addEventListener("close",()=>{overlay.hidden=true;});
  dialog.addEventListener("click",event=>{
    if(event.target.closest('[data-settings-open="travelers"]'))return;
  });
  document.querySelector('[data-settings-open="travelers"]')?.addEventListener("click",()=>{overlay.hidden=true;load();});
})();