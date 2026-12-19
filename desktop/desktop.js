/* Desktop navigation keeps Map and Items visible beside the left-hand tab. */
(function () {
  "use strict";
  if (!document.body.classList.contains("zt-desktop")) return;
  const leftTabs = new Set(["chronicle", "missions", "settings"]);
  let currentLeft = "chronicle";

  function setView(id, visible) {
    const view = document.getElementById("tab-" + id);
    if (!view) return;
    view.classList.toggle("active", visible);
    view.style.setProperty("display", visible ? "flex" : "none", "important");
    view.setAttribute("aria-hidden", visible ? "false" : "true");
  }

  function applyLayout(nextLeft) {
    if (leftTabs.has(nextLeft)) currentLeft = nextLeft;
    leftTabs.forEach(id => setView(id, id === currentLeft));
    setView("map", true);
    setView("items", true);
    document.querySelectorAll(".bottom-nav .nav-btn").forEach(button => {
      const selected = button.dataset.tab === currentLeft;
      button.classList.toggle("active", selected);
      if (button.dataset.tab === "map" || button.dataset.tab === "items") {
        button.setAttribute("aria-hidden", "true");
        button.tabIndex = -1;
      }
    });
  }

  document.querySelectorAll(".bottom-nav .nav-btn").forEach(button => {
    button.addEventListener("click", () => applyLayout(button.dataset.tab), false);
  });
  document.addEventListener("DOMContentLoaded", () => applyLayout("chronicle"), { once: true });
  applyLayout("chronicle");
  window.ZeldaDesktopLayout = Object.freeze({ refresh: applyLayout });
})();
