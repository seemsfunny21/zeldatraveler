// Early screen router shared by the root entry only. desktop.html never loads this file.
(function () {
  if (window.matchMedia && window.matchMedia("(min-width: 1100px)").matches) {
    window.location.replace("./desktop.html");
  }
})();
