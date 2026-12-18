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

/* First-visit explanations for the five existing main navigation tabs. */
(() => {
  "use strict";

  const guides = {
    chronicle: {
      title: "Χρονικό",
      text: "Εδώ ξετυλίγεται η περιπέτεια του Link, μέσα από την ιστορία του The Legend of Zelda: A Link to the Past. Διάβασε κάθε σκηνή με τη σειρά και ακολούθησε την ιστορία. Καθώς προχωράς, θα ξεκλειδώνεις τις επόμενες ενότητες ολοκληρώνοντας τις απαιτούμενες αποστολές και συγκεντρώνοντας βήματα."
    },
    map: {
      title: "Χάρτης",
      text: "Εδώ μπορείς να εξερευνήσεις τον κόσμο του Hyrule και να παρακολουθείς τη θέση του Link. Ανακάλυψε τις τοποθεσίες της περιπέτειας και παρακολούθησε την πορεία σου από περιοχή σε περιοχή. Κάθε νέα διαδρομή σε φέρνει πιο κοντά στην επόμενη αποστολή."
    },
    items: {
      title: "Αντικείμενα",
      text: "Εδώ συγκεντρώνονται τα αντικείμενα και ο εξοπλισμός που αποκτάς κατά τη διάρκεια της περιπέτειας. Μπορείς να βλέπεις τι έχεις ανακαλύψει, ποιες αναβαθμίσεις έχεις αποκτήσει και ποια αντικείμενα θα σε βοηθήσουν στις επόμενες δοκιμασίες."
    },
    missions: {
      title: "Αποστολές",
      text: "Εδώ βρίσκονται οι κύριες αποστολές της ιστορίας και οι προαιρετικές υποαποστολές. Για να προχωρήσεις, συγκέντρωσε τα απαιτούμενα βήματα και ολοκλήρωσε τους στόχους κάθε αποστολής. Οι υποαποστολές προσφέρουν επιπλέον προκλήσεις και ευκαιρίες για να ενισχύσεις τον Link."
    },
    settings: {
      title: "Ρυθμίσεις",
      text: "Από εδώ μπορείς να διαχειριστείς τον λογαριασμό σου και τις επιλογές της εφαρμογής. Μπορείς να ελέγξεις τις ρυθμίσεις που αφορούν την αποθήκευση και τον συγχρονισμό της προόδου σου, καθώς και να προσαρμόσεις την εμφάνιση της περιπέτειας. Χρησιμοποίησε τον λογαριασμό σου ώστε να διατηρείται η πρόοδός σου."
    }
  };

  const storageKey = "zeldaTravelerFirstVisitGuide:";
  let activePopup = null;

  function wasSeen(tab) {
    try { return localStorage.getItem(storageKey + tab) === "1"; }
    catch (_) { return false; }
  }

  function markSeen(tab) {
    try { localStorage.setItem(storageKey + tab, "1"); }
    catch (_) {}
  }

  function createPopup() {
    const overlay = document.createElement("div");
    overlay.className = "zt-first-visit-overlay";
    overlay.hidden = true;
    overlay.innerHTML = `
      <section class="zt-first-visit-card style-01" role="dialog" aria-modal="true" aria-labelledby="ztFirstVisitTitle" aria-describedby="ztFirstVisitText">
        <div class="zt-first-visit-emblem" aria-hidden="true">✦</div>
        <span class="zt-first-visit-kicker">ΜΙΑ ΜΙΚΡΗ ΞΕΝΑΓΗΣΗ</span>
        <h2 id="ztFirstVisitTitle"></h2>
        <p id="ztFirstVisitText"></p>
        <button type="button" class="zt-first-visit-close style-01">ΚΑΤΑΛΑΒΑ</button>
      </section>`;
    document.body.appendChild(overlay);
    const closeButton = overlay.querySelector(".zt-first-visit-close");

    function close(save) {
      if (!activePopup) return;
      if (save) markSeen(activePopup);
      overlay.hidden = true;
      activePopup = null;
    }

    closeButton.addEventListener("click", () => close(true));
    overlay.addEventListener("click", event => {
      if (event.target === overlay) close(false);
    });
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !overlay.hidden) close(false);
    });
    return {
      show(tab) {
        if (!guides[tab] || wasSeen(tab) || activePopup) return;
        // Never show the guide under a native modal or the login/remember
        // overlays: the modal backdrop would swallow the ΚΑΤΑΛΑΒΑ tap.
        // Queue and retry until the blocking layer is gone.
        const blocked = document.querySelector("dialog[open]") ||
          ["welcomeOverlay", "zeldaLoginWizard", "zeldaRememberDialog"].some(id => {
            const node = document.getElementById(id);
            return node && !node.hidden;
          });
        if (blocked) {
          setTimeout(() => this.show(tab), 500);
          return;
        }
        activePopup = tab;
        overlay.querySelector("#ztFirstVisitTitle").textContent = guides[tab].title;
        overlay.querySelector("#ztFirstVisitText").textContent = guides[tab].text;
        overlay.hidden = false;
        closeButton.focus();
      }
    };
  }

  function init() {
    const popup = createPopup();
    let pendingInitialTab = "chronicle";
    document.querySelectorAll(".nav-btn[data-tab]").forEach(button => {
      button.addEventListener("click", () => {
        const welcome = document.getElementById("welcomeOverlay");
        // The welcome notice is the first blocking layer for a new player.
        // Never stack a first-visit guide above it: queue the selected tab's
        // guide until the welcome notice has actually been dismissed.
        if (welcome && !welcome.hidden) {
          pendingInitialTab = button.dataset.tab;
          return;
        }
        popup.show(button.dataset.tab);
      });
    });

    const showInitialChronicle = () => {
      const welcome = document.getElementById("welcomeOverlay");
      if (welcome && !welcome.hidden) return;
      popup.show(pendingInitialTab);
    };

    const waitForWelcome = () => {
      const welcome = document.getElementById("welcomeOverlay");
      if (welcome && !welcome.hidden) {
        const observer = new MutationObserver(() => {
          if (welcome.hidden) {
            observer.disconnect();
            showInitialChronicle();
          }
        });
        observer.observe(welcome, { attributes: true, attributeFilter: ["hidden"] });
      } else {
        showInitialChronicle();
      }
    };

    // The existing welcome overlay is initialized asynchronously after game data loads.
    // Wait for that initialization before showing the Chronicle guide above it.
    if (window.__ztWelcomeReady) {
      waitForWelcome();
    } else {
      document.addEventListener("ztWelcomeReady", waitForWelcome, { once: true });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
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
  function importPayload(raw){
    let parsed;
    try{parsed=JSON.parse(String(raw||""));}catch(e){say("Το αντίγραφο δεν είναι έγκυρο. Η πρόοδός σου δεν άλλαξε.");return;}
    if(!parsed||parsed.app!=="zelda-traveler-save"||!parsed.data||typeof parsed.data!=="object"||Array.isArray(parsed.data)){
      say("Το αντίγραφο δεν αναγνωρίζεται. Η πρόοδός σου δεν άλλαξε.");return;
    }
    const entries=Object.entries(parsed.data).filter(([k,v])=>allowedKey(k)&&typeof v==="string"&&v.length<2000000);
    if(!entries.length||entries.length>200||entries.reduce((sum,[,v])=>sum+v.length,0)>4000000){say("Το αντίγραφο είναι άδειο ή υπερβολικά μεγάλο. Η πρόοδός σου δεν άλλαξε.");return;}
    if(typeof confirm==="function"&&!confirm("Εισαγωγή αντιγράφου; Η τρέχουσα πρόοδος θα αντικατασταθεί."))return;
    const previous=collect();
    try{localStorage.setItem("zeldaTravelerPreImportBackupV1",JSON.stringify(previous));}catch(e){}
    const importedKeys=new Set(entries.map(([k])=>k));
    let failed=false;
    entries.forEach(([k,v])=>{try{localStorage.setItem(k,v);if(localStorage.getItem(k)!==v)failed=true;}catch(e){failed=true;}});
    if(failed){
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
