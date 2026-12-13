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
