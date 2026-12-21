(function(){
  "use strict";
  const STORAGE_KEY="zeldaTravelerBonusEquipmentV1";
  const WEAR_START_DAYS=3;
  const EQUIPMENT_WEAR_ENABLED=false;
  const panel=document.getElementById("bonusEquipmentPanel");
  const validDate=value=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value||""));if(!m)return false;const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[3];};
  const ordinal=value=>{if(!validDate(value))return 0;const [y,m,d]=String(value).split("-").map(Number);return Math.floor(Date.UTC(y,m-1,d)/86400000);};
  const today=()=>typeof zeldaLocalDate==="function"?zeldaLocalDate():new Date().toISOString().slice(0,10);
  function persist(){localStorage.setItem(STORAGE_KEY,JSON.stringify(bonusEquipmentState));if(typeof queueGameStateSave==="function")queueGameStateSave();renderBonusEquipmentPanel();}
  function cleanId(id){return String(id||"").trim().toLowerCase().replace(/[^a-z0-9_-]/g,"_").slice(0,64);}
  function registerUpgrade(id,options={}){
    const key=cleanId(id);if(!key)return false;
    const rate=Number(options.wearPercentPerInactiveDay);
    bonusEquipmentState[key]={
      name:String(options.name||key).slice(0,80),
      tier:Math.max(1,Math.floor(Number(options.tier)||1)),
      durability:Math.max(0,Math.min(100,Number(options.durability??100))),
      wearPercentPerInactiveDay:Number.isFinite(rate)&&rate>0?rate:null,
      lastGoalDate:validDate(options.lastGoalDate)?String(options.lastGoalDate):today(),
      lastProcessedDate:validDate(options.lastProcessedDate)?String(options.lastProcessedDate):today()
    };
    persist();return true;
  }
  function recordDailyStatus(date,goalMet){
    if(!validDate(date)||(!goalMet&&String(date)>=today())||!bonusEquipmentState||typeof bonusEquipmentState!=="object")return;
    const day=String(date);let changed=false;
    for(const item of Object.values(bonusEquipmentState)){
      if(!item||!Number.isFinite(Number(item.durability)))continue;
      if(goalMet){if(item.lastGoalDate!==day||item.lastProcessedDate!==day){item.lastGoalDate=day;item.lastProcessedDate=day;changed=true;}continue;}
      if(!validDate(item.lastGoalDate)){item.lastGoalDate=day;item.lastProcessedDate=day;changed=true;continue;}
      if(item.lastProcessedDate===day)continue;
      const previousOrdinal=validDate(item.lastProcessedDate)?ordinal(item.lastProcessedDate):ordinal(item.lastGoalDate);
      const currentOrdinal=ordinal(day);
      const inactiveDays=currentOrdinal-ordinal(item.lastGoalDate);
      const unprocessedDays=Math.max(0,currentOrdinal-Math.max(previousOrdinal,ordinal(item.lastGoalDate)+WEAR_START_DAYS));
      item.lastProcessedDate=day;changed=true;
      const rate=Number(item.wearPercentPerInactiveDay);
      // Exact wear stays disabled until the per-upgrade rate has been play-tested.
      if(!EQUIPMENT_WEAR_ENABLED||inactiveDays<=WEAR_START_DAYS||!Number.isFinite(rate)||rate<=0||!unprocessedDays)continue;
      item.durability=Math.max(0,Number(item.durability)-rate*unprocessedDays);
      if(item.durability===0){item.tier=Math.max(0,Math.floor(Number(item.tier)||0)-1);if(item.tier>0)item.durability=100;}
    }
    if(changed)persist();
  }
  function restoreLowestDurability(){
    const candidates=Object.entries(bonusEquipmentState||{}).filter(([,item])=>item&&Number(item.tier)>0&&Number(item.durability)<=90);
    if(!candidates.length)return false;
    candidates.sort((a,b)=>Number(a[1].durability)-Number(b[1].durability));
    candidates[0][1].durability=100;persist();return candidates[0][0];
  }
  function renderBonusEquipmentPanel(){
    if(!panel)return;
    const entries=Object.entries(bonusEquipmentState||{}).filter(([,item])=>item&&Number(item.tier)>0);
    if(!entries.length){panel.hidden=true;panel.innerHTML="";return;}
    panel.hidden=false;
    panel.innerHTML='<h3 class="equipment-panel-title">ΑΝΑΒΑΘΜΙΣΕΙΣ ΕΞΟΠΛΙΣΜΟΥ</h3>'+entries.map(([id,item])=>{
      const durability=Math.max(0,Math.min(100,Number(item.durability)||0));
      const rate=Number(item.wearPercentPerInactiveDay);
      const wearReady=EQUIPMENT_WEAR_ENABLED&&Number.isFinite(rate)&&rate>0;
      return '<div class="equipment-durability-card"><div class="equipment-durability-heading"><strong>'+escapeHtml(String(item.name||id))+'</strong><span>Βαθμίδα '+Math.floor(Number(item.tier)||1)+'</span></div><div class="equipment-durability-track"><span style="width:'+durability+'%"></span></div><div class="equipment-durability-footer"><span>Αντοχή '+Math.round(durability)+'%</span><span>'+(wearReady?'Φθορά μετά από 3 ανενεργές ημέρες':'Φθορά ανενεργή μέχρι δοκιμές')+'</span></div></div>';
    }).join("");
  }
  window.ZeldaEquipment={registerUpgrade,recordDailyStatus,restoreLowestDurability,getState:()=>JSON.parse(JSON.stringify(bonusEquipmentState||{}))};
  window.renderBonusEquipmentPanel=renderBonusEquipmentPanel;
  renderBonusEquipmentPanel();
})();