(function (root) {
  "use strict";

  const DAY_MS = 24 * 60 * 60 * 1000;
  const REMINDER_INTERVAL_MS = 3 * DAY_MS;
  const MIN_PENDING_QUESTS = 2;
  const EMPTY_STATE = () => ({
    version: 1,
    lastShownAt: null,
    dismissedAt: null,
    nextEligibleAt: null,
    lastViewedAt: null,
    lastSignature: ""
  });

  function normalizeState(value) {
    const source = value && typeof value === "object" && !Array.isArray(value) ? value : {};
    const validDate = input => Number.isFinite(Date.parse(input)) ? new Date(input).toISOString() : null;
    return {
      version: 1,
      lastShownAt: validDate(source.lastShownAt),
      dismissedAt: validDate(source.dismissedAt),
      nextEligibleAt: validDate(source.nextEligibleAt),
      lastViewedAt: validDate(source.lastViewedAt),
      lastSignature: typeof source.lastSignature === "string" ? source.lastSignature.slice(0, 2000) : ""
    };
  }

  function evaluate(context, state, now = Date.now()) {
    const current = normalizeState(state);
    if (!context || context.ready !== true || context.storyReady !== true || context.activeSideQuest) {
      return { shouldShow: false, pendingCount: 0, items: [], reason: "context-not-ready" };
    }
    const items = (Array.isArray(context.pending) ? context.pending : [])
      .filter(item => item && item.id && Array.isArray(item.rewards) && item.rewards.length)
      .slice(0, 20);
    if (items.length < MIN_PENDING_QUESTS) {
      return { shouldShow: false, pendingCount: items.length, items, reason: "not-enough-pending-quests" };
    }
    const nextEligible = current.nextEligibleAt ? Date.parse(current.nextEligibleAt) : 0;
    if (nextEligible > now) {
      return { shouldShow: false, pendingCount: items.length, items, reason: "cooldown" };
    }
    return { shouldShow: true, pendingCount: items.length, items: items.slice(0, 3), reason: "useful-side-quests-pending" };
  }

  function createController(win) {
    let state = EMPTY_STATE();
    let opened = false;

    function save() {
      if (!win) return;
      win.dispatchEvent(new win.Event("zelda:reminder-state-changed"));
    }
    function getState() {
      return { ...state };
    }
    function setState(value) {
      state = normalizeState(value);
    }
    function reset() {
      state = EMPTY_STATE();
      save();
    }
    function close() {
      const overlay = win.document.getElementById("sideQuestReminderOverlay");
      if (overlay) overlay.hidden = true;
      opened = false;
    }
    function snooze(kind) {
      const now = new Date();
      state = {
        ...state,
        dismissedAt: now.toISOString(),
        nextEligibleAt: new Date(now.getTime() + REMINDER_INTERVAL_MS).toISOString(),
        ...(kind === "viewed" ? { lastViewedAt: now.toISOString() } : {})
      };
      save();
      close();
    }
    function show(result) {
      const overlay = win.document.getElementById("sideQuestReminderOverlay");
      const list = win.document.getElementById("sideQuestReminderList");
      const text = win.document.getElementById("sideQuestReminderText");
      if (!overlay || opened) return;
      const blockers = ["welcomeOverlay", "itemDetailOverlay", "storyChoiceConfirmOverlay", "zeldaActionConfirmOverlay", "zeldaLoginWizard", "zeldaRememberDialog"];
      if (win.document.querySelector(".zt-first-visit-overlay:not([hidden])")) return;
      if (win.document.querySelector("dialog[open]")) return;
      if (blockers.some(id => {
        const node = win.document.getElementById(id);
        return node && (node.open===true || !node.hidden && node.tagName!=="DIALOG");
      })) return;
      const titles = result.items.map(item => item.title);
      list.replaceChildren(...titles.map(title => {
        const li = win.document.createElement("li");
        li.textContent = title;
        return li;
      }));
      text.textContent = "Έχεις αφήσει " + result.pendingCount + " διαθέσιμες παράπλευρες αποστολές. Μπορούν να σου προσφέρουν χρήσιμα αντικείμενα και αναβαθμίσεις που θα βοηθήσουν τον Link στις επόμενες μάχες.";
      const now = new Date();
      state = {
        ...state,
        lastShownAt: now.toISOString(),
        nextEligibleAt: new Date(now.getTime() + REMINDER_INTERVAL_MS).toISOString(),
        lastSignature: result.items.map(item => item.id).sort().join("|")
      };
      opened = true;
      overlay.hidden = false;
      save();
      const later = win.document.getElementById("sideQuestReminderLater");
      if (later) later.focus();
    }
    function refresh() {
      if (!win || !win.document) return false;
      const bridge = win.ZeldaTraveler && win.ZeldaTraveler.getSideQuestReminderContext;
      if (typeof bridge !== "function") return false;
      const result = evaluate(bridge(), state);
      if (result.shouldShow) show(result);
      return result.shouldShow;
    }
    function init() {
      const doc = win.document;
      const overlay = doc.getElementById("sideQuestReminderOverlay");
      if (!overlay || overlay.dataset.bound === "1") return;
      overlay.dataset.bound = "1";
      doc.getElementById("sideQuestReminderLater")?.addEventListener("click", () => snooze("later"));
      doc.getElementById("sideQuestReminderClose")?.addEventListener("click", () => snooze("later"));
      doc.getElementById("sideQuestReminderView")?.addEventListener("click", () => {
        snooze("viewed");
        doc.querySelector('.nav-btn[data-tab="missions"]')?.click();
      });
      overlay.addEventListener("click", event => {
        if (event.target === overlay) snooze("later");
      });
      doc.addEventListener("keydown", event => {
        if (event.key === "Escape" && !overlay.hidden) snooze("later");
      });
      win.addEventListener("zelda:sidequest-context-updated", refresh);
      // The quest index and saved player state load asynchronously; refresh once both
      // have had a chance to initialize, without delaying the first story screen.
      refresh();
      [250, 900, 1800].forEach(delay => win.setTimeout(refresh, delay));
    }

    return { getState, setState, reset, refresh, evaluate, init };
  }

  const api = { evaluate, normalizeState, REMINDER_INTERVAL_MS, MIN_PENDING_QUESTS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root && root.document) {
    const controller = createController(root);
    root.ZeldaSideQuestReminders = controller;
    if (root.document.readyState === "loading") root.document.addEventListener("DOMContentLoaded", controller.init, { once: true });
    else controller.init();
  }
})(typeof window !== "undefined" ? window : null);
