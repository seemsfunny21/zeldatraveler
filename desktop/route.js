// Wide screens open the read-only desktop view; phones keep the game.
(function () {
  if (window.matchMedia && window.matchMedia('(min-width: 1100px)').matches) {
    window.location.replace('./desktop/');
  }
})();
