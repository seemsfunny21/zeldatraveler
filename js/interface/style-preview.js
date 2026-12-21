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
    loading = fetch("./docs/HOW_TO.md?v=20261221-battle-quantity-controls", { cache: "force-cache" })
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

/* ΑΔΜΙΝ demo assets: dynamic load keeps the 15-script CI contract. */
(function () {
  // Dynamic UI assets must use the exact shell version of this script.
  // Otherwise the Service Worker can serve a new shell with stale CSS/JS.
  var shellScript = document.querySelector('script[src*="style-preview.js"]');
  var versionMatch = shellScript && shellScript.src.match(/[?&]v=([^&]+)/);
  var versionSuffix = versionMatch ? '?v=' + versionMatch[1] : '';
  var link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = './css/components/admin-demo.css' + versionSuffix;
  document.head.appendChild(link);
  var script = document.createElement('script');
  script.src = './js/interface/admin-demo.js' + versionSuffix;
  document.body.appendChild(script);
  var nlLink = document.createElement('link');
  nlLink.rel = 'stylesheet';
  nlLink.href = './css/components/new-look.css' + versionSuffix;
  document.head.appendChild(nlLink);
  var nlScript = document.createElement('script');
  nlScript.src = './js/interface/new-look.js' + versionSuffix;
  document.body.appendChild(nlScript);
})();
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
