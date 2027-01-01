(function(){
  "use strict";
  const panel=document.getElementById("ztStyleLab");
  const preview=document.getElementById("ztStylePreview");
  const caption=document.getElementById("ztStylePreviewCaption");
  const content=document.getElementById("ztStylePreviewContent");
  const buttons=[...document.querySelectorAll("[data-style-preview]")];
  if(!panel||!preview||!caption||!content||!buttons.length)return;

  const samples={
    style01:{
      caption:"STYLE 01 · ΞΥΛΙΝΟ ΠΛΑΙΣΙΟ",
      html:'<div class="zt-preview-ribbon"><strong>ΕΞΤΡΑ ΒΗΜΑΤΑ ΗΜΕΡΑΣ</strong><span>1.000 / 2.000</span><div class="zt-preview-track"><i></i></div></div><div class="zt-preview-milestones"><div><b>500</b><strong>Μυστικό μονοπάτι</strong><small>Ξεκλειδωμένο</small></div><div><b>1.000</b><strong>Χωρητικότητα βομβών +5</strong><small>Σε αναμονή</small></div><div><b>1.500</b><strong>Χωρητικότητα βελών +5</strong><small>Κλειδωμένο</small></div><div><b>2.000</b><strong>Φυλαχτό ταξιδιώτη</strong><small>Κλειδωμένο</small></div></div>'
    },
    style02:{
      caption:"STYLE 02 · ΧΡΥΣΗ ΠΕΡΓΑΜΗΝΗ",
      html:'<article class="zt-preview-story-page style-02-card"><div class="zt-preview-story-kicker style-02-title">ΚΕΦΑΛΑΙΟ Ι · ΤΟ ΚΑΛΕΣΜΑ ΤΗΣ ZELDA</div><h4>Μια νύχτα στο Hyrule</h4><p>Η βροχή χτυπούσε απαλά τη στέγη, όταν ο Link άκουσε τη φωνή της Zelda να ζητά βοήθεια. Σηκώθηκε και ετοιμάστηκε να ακολουθήσει το κάλεσμά της.</p><div class="zt-preview-choice-list"><button type="button" class="style-02-choice">Ακολούθησε το μονοπάτι προς το κάστρο</button><button type="button" class="style-02-choice is-selected">Εξερεύνησε πρώτα τη γύρω περιοχή</button></div></article>'
    }
  };
  function showStyle(name){
    const sample=samples[name]||samples.style01;
    preview.classList.toggle("style01",name==="style01");
    preview.classList.toggle("style02",name==="style02");
    preview.classList.toggle("style-01",name==="style01");
    preview.classList.toggle("style-02",name==="style02");
    preview.dataset.previewStyle=name;
    caption.textContent=sample.caption;
    content.innerHTML=sample.html;
    buttons.forEach(button=>{
      const active=button.dataset.stylePreview===name;
      button.classList.toggle("is-active",active);
      button.setAttribute("aria-pressed",active?"true":"false");
    });
  }
  buttons.forEach(button=>button.addEventListener("click",()=>showStyle(button.dataset.stylePreview)));
  window.setZeldaStylePreviewAccess=function(allowed){
    panel.hidden=!Boolean(allowed);
    if(allowed)showStyle(preview.dataset.previewStyle||"style01");
  };
  window.setZeldaStylePreviewAccess(String(window.currentZeldaPlayerName||"").trim().toLowerCase()==="seemsfunny");
  showStyle("style01");
})();

/* ΟΔΗΓΟΣ ΠΑΙΧΝΙΔΙΟΥ: categories are rendered from docs/HOW_TO.md, the
   single source of truth. This replaces the removed first-visit tour and
   explanatory reminder pop-ups; the guide opens only when the player taps
   the last Settings button. */
(() => {
  "use strict";
  const dialog = document.getElementById("ztSettingsGuideDialog");
  const list = document.getElementById("ztGuideCategories");
  const status = document.getElementById("ztGuideStatus");
  const search = document.getElementById("ztGuideSearch");
  if (!dialog || !list || !status || !search) return;
  let loaded = false;
  let loading = null;

  const escapeHtml = value => String(value ?? "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  const inline = value => escapeHtml(value)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");

  function renderMarkdown(markdown) {
    const lines = String(markdown || "").split(/\r?\n/);
    const categories = [];
    let current = null;
    for (const line of lines) {
      const h2 = line.match(/^##\s+(.+)$/);
      if (h2) {
        current = { title: h2[1].trim(), lines: [] };
        categories.push(current);
      } else if (current) {
        current.lines.push(line);
      }
    }
    if (!categories.length) throw new Error("empty guide");
    list.innerHTML = categories.map((category, index) => {
      const body = [];
      let inList = false;
      const closeList = () => { if (inList) { body.push("</ul>"); inList = false; } };
      for (const raw of category.lines) {
        const line = raw.trim();
        if (!line || line === "---") { closeList(); continue; }
        const h3 = line.match(/^###\s+(.+)$/);
        if (h3) { closeList(); body.push(`<h4>${inline(h3[1])}</h4>`); continue; }
        if (/^\|/.test(line)) {
          closeList();
          if (/^\|[\s:|-]+\|$/.test(line)) continue;
          const cells = line.split("|").map(cell => cell.trim()).filter(Boolean);
          body.push(`<p class="zt-guide-table-row">${cells.map(inline).join(" · ")}</p>`);
          continue;
        }
        const item = line.match(/^(?:[-*]|\d+\.)\s+(.+)$/);
        if (item) {
          if (!inList) { body.push("<ul>"); inList = true; }
          body.push(`<li>${inline(item[1])}</li>`);
          continue;
        }
        closeList();
        body.push(`<p>${inline(line.replace(/^>\s?/, ""))}</p>`);
      }
      closeList();
      const plain = `${category.title} ${category.lines.join(" ")}`.toLocaleLowerCase("el-GR");
      return `<details class="zt-guide-category" data-guide-search="${escapeHtml(plain)}"${index === 0 ? " open" : ""}><summary>${escapeHtml(category.title)}</summary><div class="zt-guide-body">${body.join("")}</div></details>`;
    }).join("");
    status.textContent = `${categories.length} κατηγορίες · πάτα κατηγορία για άνοιγμα`;
    loaded = true;
  }

  async function loadGuide() {
    if (loaded) return;
    if (loading) return loading;
    status.textContent = "Φόρτωση οδηγού…";
    loading = fetch("./docs/HOW_TO.md?v=20270101-no-blank-map-labels", { cache: "force-cache" })
      .then(response => {
        if (!response.ok) throw new Error("guide fetch failed");
        return response.text();
      })
      .then(renderMarkdown)
      .catch(() => {
        status.textContent = "Ο οδηγός δεν φορτώθηκε. Έλεγξε σύνδεση και ξαναπάτα ΟΔΗΓΟΣ ΠΑΙΧΝΙΔΙΟΥ.";
      })
      .finally(() => { loading = null; });
    return loading;
  }

  document.addEventListener("click", event => {
    if (event.target.closest('[data-settings-open="guide"]')) loadGuide();
  });
  search.addEventListener("input", () => {
    const query = search.value.trim().toLocaleLowerCase("el-GR");
    let visible = 0;
    list.querySelectorAll(".zt-guide-category").forEach(category => {
      const match = !query || category.dataset.guideSearch.includes(query);
      category.hidden = !match;
      if (match) {
        visible += 1;
        if (query) category.open = true;
      }
    });
    status.textContent = query
      ? (visible ? `${visible} κατηγορίες ταιριάζουν με «${search.value.trim()}»` : "Δεν βρέθηκε κατηγορία. Δοκίμασε άλλη λέξη.")
      : `${list.querySelectorAll(".zt-guide-category").length} κατηγορίες · πάτα κατηγορία για άνοιγμα`;
  });
  window.ZeldaHowToGuide = { load: loadGuide, renderMarkdown };
})();

/* Save export/import: player progress only, never credentials/tokens.
   Import validates shape, keeps a pre-import backup, then reloads. */
(() => {
  "use strict";
  const exportBtn=document.getElementById("zeldaExportSaveBtn");
  const importBtn=document.getElementById("zeldaImportSaveBtn");
  const fileInput=document.getElementById("zeldaImportSaveFile");
  const text=document.getElementById("zeldaSaveTransferText");
  const status=document.getElementById("zeldaSaveTransferStatus");
  if(!exportBtn||!importBtn||!text)return;
  const FORBIDDEN=/token|credential|password|pin|PreImportBackup|ActivePlayer|SavedPlayers|CloudPlayer/i;
  const allowedKey=key=>typeof key==="string"&&key.startsWith("zeldaTraveler")&&!FORBIDDEN.test(key);
  function collect(){
    const data={};
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(allowedKey(key))data[key]=localStorage.getItem(key);
    }
    return {app:"zelda-traveler-save",version:1,exportedAt:new Date().toISOString(),data};
  }
  function say(msg){if(status)status.textContent=msg;}
  exportBtn.addEventListener("click",()=>{
    const payload=JSON.stringify(collect());
    text.value=payload;
    try{
      const blob=new Blob([payload],{type:"application/json"});
      const a=document.createElement("a");
      a.href=URL.createObjectURL(blob);
      a.download="zelda-traveler-save.json";
      a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),4000);
    }catch(e){/* WebView may block downloads; textarea copy still works. */}
    say("Η πρόοδος εξήχθη. Κράτα το αρχείο ή αντίγραψε το κείμενο σε ασφαλές μέρος.");
  });
  async function importPayload(raw){
    let parsed;
    try{parsed=JSON.parse(String(raw||""));}catch(e){say("Το αντίγραφο δεν είναι έγκυρο. Η πρόοδός σου δεν άλλαξε.");return;}
    if(!parsed||parsed.app!=="zelda-traveler-save"||!parsed.data||typeof parsed.data!=="object"||Array.isArray(parsed.data)){
      say("Το αντίγραφο δεν αναγνωρίζεται. Η πρόοδός σου δεν άλλαξε.");return;
    }
    const entries=Object.entries(parsed.data).filter(([k,v])=>allowedKey(k)&&typeof v==="string"&&v.length<2000000);
    if(!entries.length||entries.length>200||entries.reduce((sum,[,v])=>sum+v.length,0)>4000000){say("Το αντίγραφο είναι άδειο ή υπερβολικά μεγάλο. Η πρόοδός σου δεν άλλαξε.");return;}
    if(localStorage.getItem("zeldaTravelerActivePlayerId")){say("Αποσυνδέσου πρώτα: όσο είσαι συνδεδεμένος, η πρόοδος cloud θα αντικαθιστούσε την εισαγωγή.");return;}
    if(typeof window.askZeldaConfirm==="function"&&!(await window.askZeldaConfirm("Εισαγωγή αντιγράφου; Η τρέχουσα πρόοδος θα αντικατασταθεί.")))return;
    const previous=collect();
    try{localStorage.setItem("zeldaTravelerPreImportBackupV1",JSON.stringify(previous));}catch(e){}
    if(localStorage.getItem("zeldaTravelerPreImportBackupV1")!==JSON.stringify(previous)){say("Δεν δημιουργήθηκε ασφαλές αντίγραφο πριν την εισαγωγή. Η πρόοδός σου δεν άλλαξε.");return;}
    const importedKeys=new Set(entries.map(([k])=>k));
    let failed=false;
    entries.forEach(([k,v])=>{try{localStorage.setItem(k,v);if(localStorage.getItem(k)!==v)failed=true;}catch(e){failed=true;}});
    if(failed){
      entries.forEach(([k])=>{if(!(k in previous.data)){try{localStorage.removeItem(k);}catch(e){}}});
      Object.entries(previous.data).forEach(([k,v])=>{try{localStorage.setItem(k,v);}catch(e){}});
      say("Η εισαγωγή απέτυχε (χώρος αποθήκευσης). Η πρόοδός σου αποκαταστάθηκε.");return;
    }
    for(let i=localStorage.length-1;i>=0;i--){const key=localStorage.key(i);if(allowedKey(key)&&!importedKeys.has(key))localStorage.removeItem(key);}
    say("Η πρόοδος εισήχθη. Το παιχνίδι φορτώνει ξανά…");
    setTimeout(()=>location.reload(),600);
  }
  importBtn.addEventListener("click",()=>{
    if(text.value.trim()){importPayload(text.value);return;}
    if(fileInput)fileInput.click();
  });
  if(fileInput)fileInput.addEventListener("change",()=>{
    const file=fileInput.files&&fileInput.files[0];
    if(!file)return;
    file.text().then(importPayload).catch(()=>say("Δεν διαβάστηκε το αρχείο. Η πρόοδός σου δεν άλλαξε."));
  });
  window.ZeldaSaveTransfer={collect,importPayload,allowedKey};
})();

/* ΑΔΜΙΝ/new-look toggles are not in the live shell; do not download their
   sample CSS/JS on every startup. Files remain in the repo for review. */
// Safety escape hatch: every window closes three ways — its X/close button,
// a tap outside its frame, or a tap on the Zelda logo (top left). Closing
// never decides anything critical: confirmations cancel, a pending battle
// stays pending and can be reopened from the pill that appears.
(function () {
  "use strict";

  var reopenPill = null;

  function ensurePill() {
    if (reopenPill) return reopenPill;
    reopenPill = document.createElement("button");
    reopenPill.type = "button";
    reopenPill.id = "ztBattleReopenPill";
    reopenPill.className = "style-01";
    reopenPill.textContent = "⚔ Μάχη — πάτα για άνοιγμα";
    reopenPill.hidden = true;
    reopenPill.style.cssText =
      "position:fixed;left:50%;transform:translateX(-50%);bottom:96px;z-index:9999;" +
      "min-height:48px;padding:10px 18px;border-radius:999px;cursor:pointer;" +
      "background:linear-gradient(180deg,#4a2f16,#2c1a0b);color:#f3dfae;" +
      "border:2px solid #c9973f;font:700 15px Georgia,serif;" +
      "box-shadow:0 6px 18px rgba(0,0,0,.55)";
    reopenPill.addEventListener("click", function () {
      var card = document.getElementById("travelEncounterCard");
      reopenPill.hidden = true;
      if (card && !card.open) {
        card.hidden = false;
        try { card.showModal(); } catch (e) { card.setAttribute("open", ""); }
      }
    });
    document.body.appendChild(reopenPill);
    return reopenPill;
  }

  function clickById(id) {
    var node = document.getElementById(id);
    if (node) { node.click(); return true; }
    return false;
  }

  // Close one native <dialog> the safe way for its kind.
  function safeCloseDialog(dialog) {
    if (!dialog || !dialog.open) return false;
    switch (dialog.id) {
      case "zeldaActionConfirmOverlay":
        // Critical confirmation (e.g. progress reset): outside/logo = cancel.
        return clickById("zeldaActionConfirmCancel");
      case "travelEncounterCard": {
        // Pending battle: close the card only. No attack/retreat is decided,
        // progress is untouched, and the pill reopens the same battle.
        var resolved = dialog.dataset && dialog.dataset.resolved === "true";
        dialog.close();
        if (!resolved) ensurePill().hidden = false;
        return true;
      }
      case "bossEncounterPopup":
        // Same as its X: back to preparation, battle stays available.
        if (!clickById("bossPopupCloseBtn")) dialog.close();
        return true;
      case "dailyRewardDialog":
        if (!clickById("dailyRewardCloseBtn")) dialog.close();
        return true;
      default:
        dialog.close();
        return true;
    }
  }

  var overlayClosers = {
    storyChoiceConfirmOverlay: function () { return clickById("storyChoiceConfirmCancel"); },
    zeldaRememberDialog: function () { return clickById("zeldaRememberNo"); },
    itemDetailOverlay: function () { return clickById("itemDetailClose"); },
    zeldaLoginWizard: function () {
      var btn = document.querySelector("#zeldaLoginWizard [data-account-close]");
      if (btn) { btn.click(); return true; }
      return false;
    },
  };

  function safeCloseOverlay(overlay) {
    if (!overlay || overlay.hidden) return false;
    var closer = overlayClosers[overlay.id];
    if (closer && closer()) return true;
    overlay.hidden = true;
    return true;
  }

  function topmostOpen() {
    var dialogs = Array.prototype.filter.call(
      document.querySelectorAll("dialog[open]"),
      function (d) { return d.open; }
    );
    if (dialogs.length) return { kind: "dialog", node: dialogs[dialogs.length - 1] };
    var ids = Object.keys(overlayClosers);
    for (var i = 0; i < ids.length; i++) {
      var node = document.getElementById(ids[i]);
      if (node && !node.hidden) return { kind: "overlay", node: node };
    }
    return null;
  }

  function closeTopmost() {
    var top = topmostOpen();
    if (!top) return false;
    return top.kind === "dialog" ? safeCloseDialog(top.node) : safeCloseOverlay(top.node);
  }

  // 1) Tap outside a native dialog frame (its backdrop). This also covers a
  //    tap on the logo area while a modal is open: the backdrop receives it.
  document.addEventListener("click", function (event) {
    // A tap on the logo area closes the topmost window even when a modal
    // backdrop (or a rotated battle card) covers the logo itself.
    var plaque = document.querySelector(".emblem-plaque");
    if (plaque && topmostOpen()) {
      var lr = plaque.getBoundingClientRect();
      if (event.clientX >= lr.left && event.clientX <= lr.right &&
          event.clientY >= lr.top && event.clientY <= lr.bottom) {
        event.preventDefault();
        event.stopPropagation();
        closeTopmost();
        return;
      }
    }
    var dialog = event.target;
    if (dialog instanceof HTMLDialogElement && dialog.open) {
      var rect = dialog.getBoundingClientRect();
      var inside = event.clientX >= rect.left && event.clientX <= rect.right &&
        event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (!inside) safeCloseDialog(dialog);
      return;
    }
    // 2) Tap outside a div overlay card (target is the overlay itself).
    if (event.target && event.target.id && overlayClosers[event.target.id]) {
      safeCloseOverlay(event.target);
    }
  }, true);

  // 3) Tap on the Zelda logo (top left) closes whatever window is open.
  var logo = document.querySelector(".emblem-plaque");
  if (logo) {
    logo.style.cursor = "pointer";
    logo.setAttribute("role", "button");
    logo.setAttribute("aria-label", "Zelda Traveler — πάτα για κλείσιμο ανοιχτού παραθύρου");
    logo.addEventListener("click", function () { closeTopmost(); });
  }

  window.ZeldaDialogCloseSafety = {
    safeCloseDialog: safeCloseDialog,
    safeCloseOverlay: safeCloseOverlay,
    closeTopmost: closeTopmost
  };
})();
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
    var nextClass=weatherClass();
    if(fx.className!==nextClass)fx.className=nextClass;
    /* Compass sun/moon (2026-12-30): same Athens day-part as the map
       night veil — moon 21:00-06:00, sun otherwise. */
    var compass=document.getElementById("mapCompass");
    if(compass){
      var hour=athensHour();
      var daypart=hour>=21||hour<6?"moon":"sun";
      if(compass.dataset.daypart!==daypart)compass.dataset.daypart=daypart;
    }
    return fx;
  }

  function retrigger(el,cls){
    if(!el||reduced)return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  /* Chronicle magic words (2026-12-27): the whole text appears from top
     to bottom on every phone height. One paragraph at a time,
     from the first to the last in order until the end; inside each paragraph the words appear in random order, three words
     at a time at a faster steady rate, never cut off early and never
     sped up/slowed down to fit a fixed duration.
     Agreed order: settings letter size first, then fixed rows are
     calculated, then words appear, with no change afterwards. Reading
     scale/font are applied before the
     first paint, the exact original fonts (display=swap, preloaded and
     service-worker cached) settle while the narrative is still hidden,
     the wrapped rows are measured stable across frames and locked, and
     only then do words appear in random order — the original font, size
     and row height never change mid-reveal.
     Tap on the text skips. Reduced motion: text appears immediately once
     the correct state is ready. Choices stay available. The reveal starts
     once per opening/section: with verified cached progress it starts
     immediately while account/cloud checks run hidden in the background,
     and a
     same-section sync re-render carries the already-revealed progress over
     instead of restarting. The whole Chronicle starts as neutral parchment
     (zt-chronicle-boot-pending) in the HTML, so static chapter 1 defaults
     or a stale local section can never leak before the authoritative
     account state renders the correct banner/image/title/counter/choices. */
  var magicSignature="",magicTimer=null,magicSpans=[],magicBusy=false,magicPendingFallback=null,magicSignedOut=!!window.__ztAccountBootSignedOut;
  var magicSectionKey="",magicOrderIndexes=[],magicRevealedIndexes={};
  var magicLayoutToken=0,magicLockedStyle=null;
  function magicHoldBoot(){
    var tab=document.getElementById("tab-chronicle");
    if(!tab)return;
    /* Idempotent: the tab class observer calls magicReveal, so writing the
       same class/aria values again would loop forever. */
    if(!tab.classList.contains("zt-chronicle-boot-pending"))tab.classList.add("zt-chronicle-boot-pending");
    if(tab.getAttribute("aria-busy")!=="true")tab.setAttribute("aria-busy","true");
  }
  function magicReleaseFairy(){
    var tab=document.getElementById("tab-chronicle");
    if(tab&&tab.classList.contains("zt-fairy-pending"))tab.classList.remove("zt-fairy-pending");
  }
  function magicReleaseBoot(){
    var tab=document.getElementById("tab-chronicle");
    if(!tab)return;
    if(tab.classList.contains("zt-chronicle-boot-pending"))tab.classList.remove("zt-chronicle-boot-pending");
    if(tab.getAttribute("aria-busy")!=="false")tab.setAttribute("aria-busy","false");
  }
  function magicSectionIdentity(){
    /* Section identity, not only a text signature: a small narrative
       change in the same section (boss victory text, cloud wording)
       must never reset the one reveal to zero. */
    function text(id){var n=document.getElementById(id);return n?(n.textContent||"").trim():"";}
    return [text("storySceneTitle"),text("storySceneSectionLabel"),text("storySceneSectionCount")].join("|");
  }
  function magicTextSignature(el){
    var text=(el.textContent||"").trim();
    if(text.length<40)return "";
    if(/Φόρτωση της ενότητας|Δεν ήταν δυνατή/.test(text))return "";
    return text.slice(0,120)+"|"+text.length;
  }
  function magicCloudReady(){
    var state=window.ZeldaAccountSyncState;
    return !state||typeof state.isCloudStateReady!=="function"||state.isCloudStateReady();
  }
  function magicCachedReady(){
    var state=window.ZeldaAccountSyncState;
    return !!(state&&typeof state.hasVerifiedCachedState==="function"&&state.hasVerifiedCachedState());
  }
  function magicSetCachedPending(on){
    var tab=document.getElementById("tab-chronicle");
    if(!tab)return;
    /* Cached Chronicle is readable and its magic runs at once, but choices
       and boss actions stay locked until cloud confirms the state, so no
       progress action can be taken on a stale snapshot. */
    /* Guarded writes: the tab class observer calls magicReveal, so an
       unguarded add/remove would loop forever. */
    if(on&&!magicCloudReady()){if(!tab.classList.contains("zt-chronicle-cached-pending"))tab.classList.add("zt-chronicle-cached-pending");}
    else if(tab.classList.contains("zt-chronicle-cached-pending"))tab.classList.remove("zt-chronicle-cached-pending");
  }
  function magicArmPendingFallback(el){
    if(magicPendingFallback)return;
    /* While an account/cloud state is still pending, keep the neutral
       parchment instead of revealing a wrong temporary section. A truly
       signed-out visitor is released by zelda:account-boot-signed-out;
       a cloud failure with a remembered account stays covered behind the
       account dialog rather than flashing stale progress. */
    magicPendingFallback=setTimeout(function(){
      magicPendingFallback=null;
      if(magicBusy)return;
      if(magicCloudReady()||magicSignedOut){magicReveal(el);return;}
      magicArmPendingFallback(el);
    },8000);
  }
  function magicUnlockRows(el){
    if(!el||!magicLockedStyle)return;
    magicLockedStyle.forEach(function(item){
      if(item.value)el.style.setProperty(item.name,item.value,item.priority);
      else el.style.removeProperty(item.name);
    });
    magicLockedStyle=null;
    el.classList.remove("zt-magic-locked");
  }
  function magicFinish(el,preserveProgress){
    magicLayoutToken++; /* cancel any fixed-row preparation still waiting */
    if(magicTimer){clearInterval(magicTimer);magicTimer=null;}
    magicSpans.forEach(function(span){
      span.classList.add("zt-magic-on");
      span.classList.remove("zt-magic-glow");
      /* A sync re-render preserves progress: detached spans being marked
         on here must not count as revealed in the fresh text. Only a
         real finish (last word or tap skip) reveals everything. */
      if(!preserveProgress)magicRevealedIndexes[span.getAttribute("data-zt-word-index")]=true;
    });
    magicSpans=[];
    if(el){
      el.classList.remove("zt-magic-running");
      el.classList.remove("zt-magic-pending");
      /* Keep the locked final typography after the last word: unlocking
         here changed the letter size/rows at the end. The lock is lifted
         only before a fresh reveal or a reader-settings change, never
         as a visible end-of-magic step. */
      magicReleaseBoot();
    }
    magicBusy=false;
  }
  function magicRowSignature(el,spans){
    var rect=el.getBoundingClientRect(),style=window.getComputedStyle(el);
    var rows=spans.map(function(span){
      var r=span.getBoundingClientRect();
      return Math.round(r.left-rect.left)+":"+Math.round(r.top-rect.top)+":"+Math.round(r.width)+":"+Math.round(r.height);
    }).join(",");
    return [Math.round(rect.width),Math.round(rect.height),style.fontFamily,style.fontSize,
      style.fontWeight,style.lineHeight,style.letterSpacing,rows].join("|");
  }
  function magicLockRows(el){
    var style=window.getComputedStyle(el);
    /* Typography only: locking width/min-height made the box jump when
       it was released. Natural width stays, so rows are the same at the
       start, in the middle and at the end. */
    var props=[["font-family",style.fontFamily],["font-size",style.fontSize],
      ["font-weight",style.fontWeight],["font-style",style.fontStyle],
      ["line-height",style.lineHeight],["letter-spacing",style.letterSpacing],
      ["word-spacing",style.wordSpacing]];
    magicLockedStyle=props.map(function(pair){
      return {name:pair[0],value:el.style.getPropertyValue(pair[0]),
        priority:el.style.getPropertyPriority(pair[0])};
    });
    props.forEach(function(pair){el.style.setProperty(pair[0],pair[1],"important");});
    el.classList.add("zt-magic-locked");
    void el.offsetHeight; /* rows are calculated and locked before reveal */
  }
  function magicEnsureFinalTypography(){
    /* The locked size must be the final size. If the early route script
       could not apply the saved reading preferences (for example storage
       unavailable in a native WebView), the narrative would measure at
       the small base size, lock small, and only enlarge when the lock
       lifted at the end. Re-apply exactly the same preferences/defaults
       the settings code applies, before any row is measured. */
    try{
      var d={bold:true,italic:false,underline:false,size:"xlarge",font:"sans",theme:"parchment",spacing:"normal"};
      var s=null;
      try{var rawPrefs=localStorage.getItem("zeldaTravelerReaderPreferencesV1");s=rawPrefs?JSON.parse(rawPrefs):null;}catch(_){s=null;}
      var legacy=s&&s.size==="normal"&&s.font==="serif"&&s.theme==="parchment"&&
        s.spacing==="relaxed"&&s.bold===true&&!s.italic&&!s.underline;
      var p=Object.assign({},d,legacy?{}:(s||{}));
      try{
        if(localStorage.getItem("zeldaTravelerReaderBoldDefaultV1")!=="1")p.bold=true;
        if(localStorage.getItem("zeldaTravelerReaderSizeXlargeDefaultV1")!=="1")p.size="xlarge";
      }catch(_){p.bold=true;p.size="xlarge";}
      if(["small","normal","large","xlarge"].indexOf(p.size)<0)p.size=d.size;
      if(["sans","serif"].indexOf(p.font)<0)p.font=d.font;
      if(["parchment","night"].indexOf(p.theme)<0)p.theme=d.theme;
      if(["normal","relaxed","wide","airy"].indexOf(p.spacing)<0)p.spacing=d.spacing;
      var b=document.body.classList;
      b.toggle("reader-bold",!!p.bold);
      b.toggle("reader-italic",!!p.italic);
      b.toggle("reader-underline",!!p.underline);
      ["small","normal","large","xlarge"].forEach(function(v){b.toggle("reader-size-"+v,p.size===v);});
      b.toggle("reader-font-sans",p.font==="sans");
      ["parchment","night"].forEach(function(v){b.toggle("reader-theme-"+v,p.theme===v);});
      ["normal","relaxed","wide","airy"].forEach(function(v){b.toggle("reader-spacing-"+v,p.spacing===v);});
      try{b.toggle("reader-comfort-mode",localStorage.getItem("zeldaTravelerComfortReadingModeV1")==="1");}catch(_){}
    }catch(_){}
  }
  function magicPrepareFixedRows(el,spans,token,done){
    magicEnsureFinalTypography();
    /* Calculate fixed rows first, then reveal words. Wait for the exact
       original fonts while the narrative is hidden (preloaded and
       service-worker cached, so normally instant; display=swap, never
       optional, so a slow first load can never leave a fallback font for
       the whole page), then require the exact row geometry to be
       identical across two frames before locking it. The generous cap
       only guards a truly failed font network; cached openings do not
       wait at all. */
    var fontWait=Promise.resolve();
    try{
      if(document.fonts&&document.fonts.load){
        var computed=window.getComputedStyle(el);
        var exactFont=computed.fontStyle+" "+computed.fontWeight+" "+
          computed.fontSize+" "+computed.fontFamily;
        fontWait=Promise.all([
          document.fonts.load(exactFont,"ΑαAa").catch(function(){return [];}),
          document.fonts.load('700 22px "EB Garamond"',"Αα").catch(function(){return [];}),
          document.fonts.load('800 22px "Cinzel"',"Aa").catch(function(){return [];}),
          document.fonts.load('700 22px "Noto Serif"',"Αα").catch(function(){return [];})
        ]).catch(function(){return [];});
      }
    }catch(_){}
    var timeout=new Promise(function(resolve){setTimeout(resolve,1500);});
    Promise.race([fontWait,timeout]).then(function(){
      var previous="",stableFrames=0,attempts=0;
      function scheduleFrame(){
        var fired=false;
        function run(){if(fired)return;fired=true;frame();}
        requestAnimationFrame(run);
        setTimeout(run,80); /* headless/WebView rAF throttling never stalls reveal */
      }
      function frame(){
        if(token!==magicLayoutToken)return;
        if(!el.querySelector(".zt-magic-word"))return; /* sync re-render owns it now */
        var current=magicRowSignature(el,spans);
        stableFrames=current===previous?stableFrames+1:0;
        previous=current;attempts++;
        if(stableFrames>=1||attempts>=8){
          magicLockRows(el);
          done();
          return;
        }
        scheduleFrame();
      }
      scheduleFrame();
    });
  }
  function magicWrapWords(el){
    var walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,{
      acceptNode:function(node){
        if(!node.nodeValue)return NodeFilter.FILTER_REJECT;
        var parent=node.parentElement;
        if(parent&&parent.closest&&parent.closest("button,.story-boss-action-wrap,.zt-magic-word"))
          return NodeFilter.FILTER_REJECT;
        /* Keep blank-line separators too: they mark paragraph boundaries
           even when emphasis spans split the surrounding prose. */
        if(!/\S/.test(node.nodeValue)&&!/\n[ \t]*\n/.test(node.nodeValue))
          return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes=[];
    while(walker.nextNode())nodes.push(walker.currentNode);
    var spans=[],paragraph=0,paragraphHasWords=false;
    nodes.forEach(function(node){
      var parts=node.nodeValue.split(/(\s+)/);
      var frag=document.createDocumentFragment();
      parts.forEach(function(part){
        if(!part)return;
        if(/^\s+$/.test(part)){
          if(paragraphHasWords&&/\n[ \t]*\n/.test(part)){
            paragraph++;
            paragraphHasWords=false;
          }
          frag.appendChild(document.createTextNode(part));
          return;
        }
        var span=document.createElement("span");
        span.className="zt-magic-word";
        span.setAttribute("data-zt-word-index",String(spans.length));
        span.setAttribute("data-zt-paragraph",String(paragraph));
        span.textContent=part;
        frag.appendChild(span);
        spans.push(span);
        paragraphHasWords=true;
      });
      node.parentNode.replaceChild(frag,node);
    });
    return spans;
  }
  function magicReveal(el,resumeState){
    if(magicBusy)return;
    if(!magicCloudReady()&&!magicSignedOut&&!magicCachedReady()){magicHoldBoot();magicArmPendingFallback(el);return;} /* no verified cache: gold sparkles on parchment, retry on cloud-ready */
    var sceneTitle=document.getElementById("storySceneTitle");
    if(!sceneTitle||!(sceneTitle.textContent||"").trim()){magicHoldBoot();magicArmPendingFallback(el);return;} /* static defaults: story data not rendered yet */
    if(reduced||magicSignedOut){magicReleaseBoot();magicReleaseFairy();magicSetCachedPending(false);el.classList.remove("zt-magic-pending");return;}
    var signature=magicTextSignature(el);
    if(!signature){magicReleaseBoot();magicReleaseFairy();el.classList.remove("zt-magic-pending");return;}
    var tab=document.getElementById("tab-chronicle");
    if(tab&&!tab.classList.contains("active"))return; /* retry when shown, still covered */
    var sectionKey=magicSectionIdentity();
    if(signature===magicSignature&&sectionKey===magicSectionKey){magicReleaseBoot();magicReleaseFairy();el.classList.remove("zt-magic-pending");return;}
    var resume=(resumeState&&resumeState.sectionKey===sectionKey)?resumeState:
      (sectionKey===magicSectionKey&&magicOrderIndexes.length?
        {sectionKey:sectionKey,order:magicOrderIndexes.slice(),
         revealed:Object.assign({},magicRevealedIndexes)}:null);
    if(!resume){magicOrderIndexes=[];magicRevealedIndexes={};}
    magicSignature=signature;
    magicSectionKey=sectionKey;
    magicUnlockRows(el); /* lift a previous section's kept lock before measuring */
    var resuming=!!(resume&&Object.keys(resume.revealed||{}).length);
    /* Same-section sync resume: words already shown must never vanish.
       Only a fresh reveal hides the narrative until fixed rows lock. */
    if(resuming)el.classList.remove("zt-magic-pending");
    else el.classList.add("zt-magic-pending"); /* hidden until fixed rows are locked */
    var spans=magicWrapWords(el);
    if(!spans.length){magicReleaseBoot();el.classList.remove("zt-magic-pending");return;}
    /* Whole text, top to bottom, on every phone height: one paragraph
       at a time, from the first to the last in order until the end.
       Random order inside each paragraph, like scattered magic; a later
       paragraph never starts before the previous one has completed. */
    function magicShuffle(list){
      for(var i=list.length-1;i>0;i--){
        var j=Math.floor(Math.random()*(i+1));
        var tmp=list[i];list[i]=list[j];list[j]=tmp;
      }
      return list;
    }
    var magicWords=[];
    var lastParagraph=spans.reduce(function(max,span){
      return Math.max(max,Number(span.getAttribute("data-zt-paragraph"))||0);
    },0);
    for(var paragraph=0;paragraph<=lastParagraph;paragraph++){
      (function(p){
        magicWords=magicWords.concat(magicShuffle(spans.filter(function(span){
          return Number(span.getAttribute("data-zt-paragraph"))===p;
        })));
      })(paragraph);
    }
    if(!magicWords.length){magicReleaseBoot();el.classList.remove("zt-magic-pending");return;}
    if(resume&&Array.isArray(resume.order)&&resume.order.length){
      /* Exact words, exact order: reuse the previous reveal order by
         stable word index and append only genuinely new words in stage
         order. Reshuffling here made shown words vanish and different
         words appear, which looked like a restart from the beginning. */
      var byIndex={};
      spans.forEach(function(span){byIndex[span.getAttribute("data-zt-word-index")]=span;});
      var reused=[],used={};
      resume.order.forEach(function(wordIndex){
        if(byIndex[wordIndex]&&!used[wordIndex]){used[wordIndex]=true;reused.push(byIndex[wordIndex]);}
      });
      magicWords=reused.concat(magicWords.filter(function(span){
        return !used[span.getAttribute("data-zt-word-index")];
      }));
    }
    magicOrderIndexes=magicWords.map(function(span){
      return span.getAttribute("data-zt-word-index");
    });
    magicRevealedIndexes=resume?Object.assign({},resume.revealed||{}):{};
    magicSpans=magicWords;
    magicBusy=true;
    el.classList.add("zt-magic-running");
    /* A same-section sync re-render resumes with exactly the words
       already revealed; it never sends the player back to zero. */
    var index=0;
    magicWords.forEach(function(span){
      if(magicRevealedIndexes[span.getAttribute("data-zt-word-index")])
        span.classList.add("zt-magic-on","zt-magic-resumed"); /* already shown: no fade-out/fade-in */
    });
    while(index<magicWords.length&&
      magicRevealedIndexes[magicWords[index].getAttribute("data-zt-word-index")])index++;
    /* Fixed rows first, words second: the narrative stays hidden while
       fonts/reading scale settle and row geometry is measured stable and
       locked. Only then may the correct Chronicle become visible — no
       wrong temporary section, no full-text flash, no row resize. */
    var token=++magicLayoutToken;
    /* Correct banner/image/title/choices may show at once; only the
       narrative stays hidden until its fixed rows are locked. */
    magicReleaseBoot();
    magicSetCachedPending(true);
    function startMagicTimer(){
      if(token!==magicLayoutToken||!magicBusy)return;
      el.classList.remove("zt-magic-pending");
      /* Fairy last: words are now appearing, only then she fades in. */
      magicReleaseFairy();
      if(index>=magicWords.length){magicFinish(el);return;}
      /* Three words at a time, faster than the previous reveal
         (3 words per 39ms, x3 speed, so about 100 words finish in roughly 1.3 seconds);
         duration grows with the whole-text word count instead of being
         capped, paragraph stage by paragraph stage to the end. */
      var perTick=3,tickMs=39;
      magicTimer=setInterval(function(){
        for(var k=0;k<perTick&&index<magicWords.length;k++,index++){
          (function(span){
            magicRevealedIndexes[span.getAttribute("data-zt-word-index")]=true;
            span.classList.add("zt-magic-on","zt-magic-glow");
            setTimeout(function(){span.classList.remove("zt-magic-glow");},450);
          })(magicWords[index]);
        }
        if(index>=magicWords.length)magicFinish(el);
      },tickMs);
    }
    if(resuming){
      /* Settings size and rows were already settled before the sync
         re-render: relock the same final typography synchronously and
         continue at once, with no hidden preparation gap. */
      magicEnsureFinalTypography();
      magicLockRows(el);
      startMagicTimer();
    }else{
      magicPrepareFixedRows(el,magicWords,token,startMagicTimer);
    }
  }
  function watchChronicle(){
    var title=document.getElementById("storySceneTitle");
    if(title&&window.MutationObserver){
      new MutationObserver(function(){retrigger(title,"zt-anim-in");})
        .observe(title,{childList:true,characterData:true,subtree:true});
    }
    var choices=document.getElementById("storyChoicesPanel");
    if(choices&&window.MutationObserver){
      new MutationObserver(function(){retrigger(choices,"zt-anim-in");})
        .observe(choices,{childList:true});
    }
    var el=document.getElementById("storyLine1");
    if(!el)return;
    window.addEventListener("resize",function(){
      /* Native WebView can resize while opening. Never finish the magic
         for a viewport change: if rows were already locked, recalculate
         and relock them at the new width while the random three-at-a-time
         reveal continues. During fixed-row preparation the geometry check
         already waits for the new rows to become stable. */
      if(!magicBusy||!magicLockedStyle)return;
      magicUnlockRows(el);
      var relock=function(){
        if(magicBusy&&!magicLockedStyle&&el.querySelector(".zt-magic-word")){
          magicEnsureFinalTypography();
          magicLockRows(el);
        }
      };
      if(window.requestAnimationFrame)requestAnimationFrame(relock);
      setTimeout(relock,80);
    });
    el.addEventListener("click",function(event){
      if(magicBusy&&!(event.target&&event.target.closest&&event.target.closest("button")))
        magicFinish(el);
    });
    if(window.MutationObserver){
      new MutationObserver(function(){
        /* A late account/story sync re-render can replace the wrapped
           words while the reveal is running. Carry the revealed count
           onto the fresh same-section text and continue from there —
           never restart the magic from zero on opening. A genuinely
           different section gets its own single reveal. */
        if(magicBusy&&!el.querySelector(".zt-magic-word")){
          var freshSignature=magicTextSignature(el);
          if(!freshSignature)return; /* loading placeholder: keep progress */
          var revealedIndexes={};
          magicSpans.forEach(function(span){
            if(span.classList.contains("zt-magic-on"))
              revealedIndexes[span.getAttribute("data-zt-word-index")]=true;
          });
          var sameSection=magicSectionIdentity()===magicSectionKey||freshSignature===magicSignature;
          var resumeState={sectionKey:magicSectionKey,order:magicOrderIndexes.slice(),
            revealed:revealedIndexes};
          /* Never hide the narrative here: that was the sudden erase.
             The fresh same-section words resume visibly from progress,
             exactly the same words in exactly the same order. */
          magicFinish(el,true);
          magicSignature="";
          magicReveal(el,sameSection?resumeState:null);
          return;
        }
        if(!magicBusy)magicReveal(el);
      }).observe(el,{childList:true,characterData:true,subtree:true});
      window.addEventListener("zelda:cloud-state-ready",function(){magicSignedOut=false;magicSetCachedPending(false);magicReveal(el);});
      window.addEventListener("zelda:account-boot-pending",function(){
        magicSignedOut=false;
        /* Verified cached Chronicle stays visible with its magic running;
           cloud validation continues hidden behind it. Only an unverified
           boot is covered. */
        if(magicCachedReady()){magicSetCachedPending(true);magicReveal(el);return;}
        if(magicBusy)return; /* never hide words already appearing */
        magicHoldBoot();el.classList.add("zt-magic-pending");
      });
      window.addEventListener("zelda:account-boot-signed-out",function(){
        magicSignedOut=true;magicSetCachedPending(false);magicReleaseBoot();magicReleaseFairy();el.classList.remove("zt-magic-pending");
      });
      var tab=document.getElementById("tab-chronicle");
      if(tab)new MutationObserver(function(){magicReveal(el);})
        .observe(tab,{attributes:true,attributeFilter:["class"]});
      /* A deliberate reader-settings change lifts the kept final-size
         lock; the magic itself never unlocks as an end step. */
      if(document.body)new MutationObserver(function(){
        if(!magicBusy)magicUnlockRows(el);
      }).observe(document.body,{attributes:true,attributeFilter:["class"]});
    }
    magicReveal(el);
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
