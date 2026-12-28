// Wide screens open the interactive desktop shell; phones keep the game.
// The shell embeds this same game engine, so battles, Chronicle choices
// and side quests use one account, one cloud save and one reward path.
// Fixed Chronicle rows from the first paint: this existing early script
// (loaded right after <body>, before the shell) also applies the saved
// reading scale/font/spacing and fairy comfort mode, so later account or
// story scripts never resize already-visible rows. The settings code then
// applies exactly the same preferences.
(function () {
  var embeddedDesktop = window.self !== window.top || /[?&]desktop=1(?:&|$)/.test(window.location.search);
  if (embeddedDesktop) document.body.classList.add('zt-desktop-embedded');
  if (!embeddedDesktop && window.matchMedia && window.matchMedia('(min-width: 1100px)').matches) {
    window.location.replace('./desktop/');
    return;
  }
  try {
    var d = {bold:true, italic:false, underline:false, size:"xlarge", font:"sans", theme:"parchment", spacing:"normal"};
    var s = null;
    try { s = JSON.parse(localStorage.getItem("zeldaTravelerReaderPreferencesV1") || "null"); } catch (_) {}
    var legacy = s && s.size === "normal" && s.font === "serif" && s.theme === "parchment" &&
      s.spacing === "relaxed" && s.bold === true && !s.italic && !s.underline;
    var p = Object.assign({}, d, legacy ? {} : (s || {}));
    if (localStorage.getItem("zeldaTravelerReaderBoldDefaultV1") !== "1") p.bold = true;
    if (localStorage.getItem("zeldaTravelerReaderSizeXlargeDefaultV1") !== "1") p.size = "xlarge";
    if (["small","normal","large","xlarge"].indexOf(p.size) < 0) p.size = d.size;
    if (["sans","serif"].indexOf(p.font) < 0) p.font = d.font;
    if (["parchment","night"].indexOf(p.theme) < 0) p.theme = d.theme;
    if (["normal","relaxed","wide","airy"].indexOf(p.spacing) < 0) p.spacing = d.spacing;
    var b = document.body.classList;
    b.toggle("reader-bold", !!p.bold);
    b.toggle("reader-italic", !!p.italic);
    b.toggle("reader-underline", !!p.underline);
    b.add("reader-size-" + p.size);
    b.toggle("reader-font-sans", p.font === "sans");
    b.add("reader-theme-" + p.theme);
    b.add("reader-spacing-" + p.spacing);
    b.toggle("reader-comfort-mode", localStorage.getItem("zeldaTravelerComfortReadingModeV1") === "1");
  } catch (_) {}
})();
