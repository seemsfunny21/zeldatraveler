/* Global font-size preference for the whole Zelda Traveler interface. */
(function () {
  "use strict";

  const STORAGE_KEY = "zt-font-size";
  const SCALE_BY_SIZE = {
    small: 0.9,
    normal: 1,
    large: 1.1,
    xlarge: 1.2
  };
  const select = document.getElementById("readerTextSize");
  const buttons = Array.from(document.querySelectorAll(
    '[data-reader-target="readerTextSize"][data-value]'
  ));

  function applySize(value) {
    const size = Object.prototype.hasOwnProperty.call(SCALE_BY_SIZE, value)
      ? value
      : "normal";
    document.documentElement.style.setProperty("--zt-font-scale", String(SCALE_BY_SIZE[size]));
    document.documentElement.dataset.fontSize = size;

    if (select) select.value = size;
    buttons.forEach((button) => {
      const active = button.dataset.value === size;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });

    try {
      localStorage.setItem(STORAGE_KEY, size);
    } catch (_) {
      /* The setting still works for the current page if storage is unavailable. */
    }
  }

  let saved = "normal";
  try {
    saved = localStorage.getItem(STORAGE_KEY) || "normal";
  } catch (_) {
    /* Use the default size when storage is unavailable. */
  }

  buttons.forEach((button) => {
    button.addEventListener("click", () => applySize(button.dataset.value));
  });
  if (select) {
    select.addEventListener("change", () => applySize(select.value));
  }

  applySize(saved);

  // The account settings reset restores every reader preference. Keep the
  // global button/body scale in sync with that reset as well.
  const resetButton = document.getElementById("readerReset");
  if (resetButton) {
    resetButton.addEventListener("click", () => applySize("normal"));
  }
})();
