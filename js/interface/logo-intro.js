'use strict';
/* Λογότυπο-βίντεο εκκίνησης (~5s): παίζει όσο φορτώνουν τα δεδομένα.
   Το boot screen κλείνει όταν τελειώσει/παραλειφθεί το βίντεο ΚΑΙ είναι
   έτοιμα τα δεδομένα (quests-inventory περιμένει __ztLogoIntroDone).
   Το mp4 ταξιδεύει ως base64 κείμενο (assets/logo-intro-video.txt),
   όπως οι εικόνες σκηνών, και γίνεται Blob URL τοπικά. */
(function () {
  var screen = document.getElementById('ztBootScreen');
  var video = document.getElementById('ztBootVideo');
  var resolveDone;
  window.__ztLogoIntroDone = new Promise(function (resolve) { resolveDone = resolve; });
  var finished = false;
  function finish() {
    if (finished) return;
    finished = true;
    if (video) { try { video.pause(); } catch (e) {} }
    resolveDone();
  }
  if (!screen || !video) { finish(); return; }

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  if (reduced || saveData) {
    /* Χωρίς autoplay: μένει το poster/fallback και δεν καθυστερούμε. */
    screen.classList.add('zt-logo-fallback');
    finish();
    return;
  }

  /* Skip με πάτημα/πλήκτρο οποιαδήποτε στιγμή. */
  screen.addEventListener('pointerdown', finish);
  document.addEventListener('keydown', function (event) {
    if (document.body.classList.contains('zt-loading')) finish();
  });

  video.addEventListener('ended', finish);
  video.addEventListener('error', function () {
    screen.classList.add('zt-logo-fallback');
    finish();
  });
  /* Σκληρό όριο: ποτέ πάνω από ~6s αναμονή για το λογότυπο. */
  window.setTimeout(finish, 6500);

  fetch('./assets/logo-intro-video.txt?v=20261214-logo-intro')
    .then(function (res) { if (!res.ok) throw new Error('logo video ' + res.status); return res.text(); })
    .then(function (text) {
      var binary = atob(text.replace(/\s+/g, ''));
      var bytes = new Uint8Array(binary.length);
      for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      video.src = URL.createObjectURL(new Blob([bytes], { type: 'video/mp4' }));
      var played = video.play();
      if (played && played.catch) played.catch(function () {
        screen.classList.add('zt-logo-fallback');
        finish();
      });
      video.addEventListener('playing', function () {
        screen.classList.add('zt-logo-playing');
      }, { once: true });
    })
    .catch(function () {
      screen.classList.add('zt-logo-fallback');
      finish();
    });
})();
