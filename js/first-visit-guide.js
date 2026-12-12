(() => {
  "use strict";

  const guides = {
    chronicle: {
      title: "Χρονικό",
      text: "Εδώ διαβάζεις την περιπέτεια του Link, σκηνή προς σκηνή. Χρησιμοποίησε τα κουμπιά «Προηγούμενη» και «Επόμενη» για να περιηγηθείς στις ενότητες που έχεις ξεκλειδώσει. Η συνέχεια αποκαλύπτεται καθώς προχωράς στην αποστολή."
    },
    map: {
      title: "Χάρτης",
      text: "Εδώ βλέπεις τον κόσμο της Hyrule και τη θέση του Link. Επίλεξε μια διαθέσιμη τοποθεσία για να ανακαλύψεις τι υπάρχει εκεί και ποιες διαδρομές ή υποαποστολές μπορείς να εξερευνήσεις. Νέες περιοχές ανοίγουν καθώς προχωρά η περιπέτειά σου."
    },
    items: {
      title: "Αντικείμενα",
      text: "Εδώ συγκεντρώνονται τα αντικείμενα και ο εξοπλισμός που βρίσκει ο Link. Μπορείς να ελέγχεις τι έχεις ήδη αποκτήσει και ποιες αναβαθμίσεις απομένουν. Κάθε χρήσιμο εύρημα μπορεί να σε βοηθήσει στις επόμενες δοκιμασίες."
    },
    missions: {
      title: "Αποστολές",
      text: "Εδώ παρακολουθείς την πρόοδο της κύριας ιστορίας και τις απαιτήσεις κάθε αποστολής. Τα βήματά σου βοηθούν τον Link να προχωρήσει, ενώ οι υποαποστολές προσφέρουν επιπλέον προκλήσεις και αντικείμενα. Ξεκίνα από τον στόχο που εμφανίζεται στην κορυφή."
    },
    settings: {
      title: "Ρυθμίσεις",
      text: "Εδώ διαχειρίζεσαι τον λογαριασμό σου, την αποθήκευση και τον συγχρονισμό της προόδου και των βημάτων σου. Θα βρεις επίσης τις διαθέσιμες επιλογές προσαρμογής της εφαρμογής. Αν θέλεις να συνεχίσεις την περιπέτεια από άλλη συσκευή, έλεγξε πρώτα τον λογαριασμό σου."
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
      <section class="zt-first-visit-card" role="dialog" aria-modal="true" aria-labelledby="ztFirstVisitTitle" aria-describedby="ztFirstVisitText">
        <div class="zt-first-visit-emblem" aria-hidden="true">✦</div>
        <span class="zt-first-visit-kicker">ΜΙΑ ΜΙΚΡΗ ΞΕΝΑΓΗΣΗ</span>
        <h2 id="ztFirstVisitTitle"></h2>
        <p id="ztFirstVisitText"></p>
        <button type="button" class="zt-first-visit-close">ΚΑΤΑΛΑΒΑ</button>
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
