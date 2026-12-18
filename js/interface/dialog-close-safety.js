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
    sideQuestReminderOverlay: function () { return clickById("sideQuestReminderClose"); },
    itemDetailOverlay: function () { return clickById("itemDetailClose"); },
    zeldaLoginWizard: function () {
      var btn = document.querySelector("#zeldaLoginWizard [data-account-close]");
      if (btn) { btn.click(); return true; }
      return false;
    },
    welcomeOverlay: function () { return clickById("welcomeContinueBtn"); }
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
    var ids = Object.keys(overlayClosers).concat(["ztFirstVisitOverlay"]);
    for (var i = 0; i < ids.length; i++) {
      var node = document.getElementById(ids[i]) ||
        document.querySelector(".zt-first-visit-overlay");
      if (node && !node.hidden) return { kind: "overlay", node: node };
    }
    var guide = document.querySelector(".zt-first-visit-overlay");
    if (guide && !guide.hidden) return { kind: "overlay", node: guide };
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
