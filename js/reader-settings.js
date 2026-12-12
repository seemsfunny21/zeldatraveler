(function(){
  "use strict";

  const STORAGE_KEY = "zeldaTravelerReaderPreferencesV1";
  const DEFAULTS = {
    bold: false,
    italic: false,
    underline: false,
    size: "small",
    font: "sans",
    theme: "parchment",
    spacing: "normal"
  };
  const root = document.getElementById("tab-settings");
  if (!root) return;

  const controls = {
    bold: document.getElementById("readerBold"),
    italic: document.getElementById("readerItalic"),
    underline: document.getElementById("readerUnderline"),
    size: document.getElementById("readerTextSize"),
    font: document.getElementById("readerFont"),
    theme: document.getElementById("readerTheme"),
    spacing: document.getElementById("readerSpacing")
  };
  if (Object.values(controls).some(control => !control)) {
    console.error("Zelda reader settings: required controls are missing.");
    return;
  }

  function readPreferences() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!stored) return { ...DEFAULTS };
      const legacyDefault = stored.size === "normal" &&
        stored.font === "serif" &&
        stored.theme === "parchment" &&
        stored.spacing === "relaxed" &&
        stored.bold === true && !stored.italic && !stored.underline;
      const prefs = { ...DEFAULTS, ...(legacyDefault ? {} : stored) };
      if (!["small", "normal", "large", "xlarge"].includes(prefs.size)) prefs.size = DEFAULTS.size;
      if (!["sans", "serif"].includes(prefs.font)) prefs.font = DEFAULTS.font;
      if (!["parchment", "night"].includes(prefs.theme)) prefs.theme = DEFAULTS.theme;
      if (!["normal", "relaxed", "wide", "airy"].includes(prefs.spacing)) prefs.spacing = DEFAULTS.spacing;
      return prefs;
    } catch (_) {
      return { ...DEFAULTS };
    }
  }

  function applyPreferences(prefs) {
    const body = document.body;
    body.classList.toggle("reader-bold", !!prefs.bold);
    body.classList.toggle("reader-italic", !!prefs.italic);
    body.classList.toggle("reader-underline", !!prefs.underline);
    ["small", "normal", "large", "xlarge"].forEach(value =>
      body.classList.toggle("reader-size-" + value, prefs.size === value));
    body.classList.toggle("reader-font-sans", prefs.font === "sans");
    ["parchment", "night"].forEach(value =>
      body.classList.toggle("reader-theme-" + value, prefs.theme === value));
    ["normal", "relaxed", "wide", "airy"].forEach(value =>
      body.classList.toggle("reader-spacing-" + value, prefs.spacing === value));
  }

  function readControls() {
    return {
      bold: controls.bold.checked,
      italic: controls.italic.checked,
      underline: controls.underline.checked,
      size: controls.size.value,
      font: controls.font.value,
      theme: controls.theme.value,
      spacing: controls.spacing.value
    };
  }

  function syncButtons() {
    const groups = {
      readerTextSize: "size",
      readerFont: "font",
      readerTheme: "theme",
      readerSpacing: "spacing"
    };
    root.querySelectorAll("[data-reader-target]").forEach(button => {
      const active = controls[groups[button.dataset.readerTarget]]?.value === button.dataset.value;
      button.classList.toggle("selected", !!active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
    root.querySelectorAll("[data-reader-toggle]").forEach(button => {
      const active = !!controls[button.dataset.readerToggle]?.checked;
      button.classList.toggle("selected", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function save() {
    const prefs = readControls();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch (error) {
      console.error("Zelda reader settings could not be saved.", error);
    }
    applyPreferences(prefs);
    syncButtons();
  }

  function reset() {
    Object.keys(controls).forEach(key => {
      if (["bold", "italic", "underline"].includes(key)) {
        controls[key].checked = DEFAULTS[key];
      } else {
        controls[key].value = DEFAULTS[key];
      }
    });
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.error("Zelda reader settings could not be reset.", error);
    }
    applyPreferences(DEFAULTS);
    syncButtons();
  }

  root.addEventListener("click", event => {
    const target = event.target instanceof Element ? event.target : null;
    const button = target?.closest("button[data-reader-target], button[data-reader-toggle], #readerReset");
    if (!button || !root.contains(button)) return;

    if (button.id === "readerReset") {
      reset();
      return;
    }

    if (button.dataset.readerTarget) {
      const map = {
        readerTextSize: "size",
        readerFont: "font",
        readerTheme: "theme",
        readerSpacing: "spacing"
      };
      const control = controls[map[button.dataset.readerTarget]];
      if (!control) return;
      control.value = button.dataset.value;
    } else if (button.dataset.readerToggle) {
      const control = controls[button.dataset.readerToggle];
      if (!control) return;
      control.checked = !control.checked;
    }
    save();
  });

  Object.values(controls).forEach(control => {
    control.addEventListener("change", save);
  });

  const initial = readPreferences();
  Object.keys(controls).forEach(key => {
    if (["bold", "italic", "underline"].includes(key)) {
      controls[key].checked = !!initial[key];
    } else {
      controls[key].value = initial[key];
    }
  });
  applyPreferences(initial);
  syncButtons();
})();