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
    document.querySelectorAll(".nav-btn[data-tab]").forEach(button => {
      button.addEventListener("click", () => popup.show(button.dataset.tab));
    });

    const showInitialChronicle = () => {
      const welcome = document.getElementById("welcomeOverlay");
      if (welcome && !welcome.hidden) return;
      popup.show("chronicle");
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

/* Three appearances switcher (classic/green/parchment) — folded into this
   module to keep the 15-script load order the CI workflow enforces. */
'use strict';
/* Three appearances (user decision 2026-12-13): classic (default, style01
   dark+gold, unchanged), green (new style.jpg), parchment (theme3 reference).
   Switching only toggles a root class + persists the choice; it never touches
   saves, progress or game mechanics. */
(function () {
  var STORAGE_KEY = 'zeldaTravelerThemeV1';
  var THEMES = ['classic', 'green', 'parchment'];
  var META_COLORS = { classic: '#092017', green: '#0b3d2e', parchment: '#3a2410' };

  function storedTheme() {
    try {
      var value = localStorage.getItem(STORAGE_KEY);
      return THEMES.indexOf(value) >= 0 ? value : 'classic';
    } catch (error) {
      return 'classic';
    }
  }

  function applyTheme(theme, persist) {
    var chosen = THEMES.indexOf(theme) >= 0 ? theme : 'classic';
    THEMES.forEach(function (name) {
      document.documentElement.classList.toggle('theme-' + name, name === chosen);
      if (document.body) document.body.classList.toggle('theme-' + name, name === chosen);
    });
    document.documentElement.setAttribute('data-zt-theme', chosen);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', META_COLORS[chosen]);
    document.querySelectorAll('[data-theme-choice]').forEach(function (button) {
      var active = button.getAttribute('data-theme-choice') === chosen;
      button.setAttribute('aria-pressed', active ? 'true' : 'false');
      button.classList.toggle('is-active', active);
    });
    if (persist) {
      try { localStorage.setItem(STORAGE_KEY, chosen); } catch (error) { /* private mode: theme still applies for the session */ }
    }
    return chosen;
  }

  function init() {
    applyTheme(storedTheme(), false);
    document.querySelectorAll('[data-theme-choice]').forEach(function (button) {
      button.addEventListener('click', function () {
        applyTheme(button.getAttribute('data-theme-choice'), true);
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.ZeldaThemes = { apply: applyTheme, current: storedTheme, themes: THEMES.slice(), storageKey: STORAGE_KEY };
})();
