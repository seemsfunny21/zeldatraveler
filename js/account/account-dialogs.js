/* Login and remember-device dialogs */
(function(){
 const login=document.getElementById("zeldaLoginWizard"),remember=document.getElementById("zeldaRememberDialog");if(!login||!remember)return;
 const $=id=>document.getElementById(id),close=()=>{login.hidden=true;};
 function updateCredential(){const input=$("zeldaLoginCredential");$("zeldaLoginCredentialLabel").textContent="ΚΩΔΙΚΟΣ ΠΡΟΣΒΑΣΗΣ";input.inputMode="text";input.removeAttribute("pattern");input.maxLength=20;input.minLength=6;input.placeholder="Πληκτρολόγησε τον κωδικό σου";input.value="";}
 window.openZeldaLoginDialog=function(){document.getElementById("ztSettingsAccountDialog")?.close();$("zeldaLoginName").value=$("zeldaPlayerName").value||"";$("zeldaCredentialType").value="password";$("zeldaLoginError").textContent="";updateCredential();login.hidden=false;$("zeldaLoginName").focus();};
 document.querySelectorAll("[data-account-close]").forEach(b=>b.addEventListener("click",close));login.addEventListener("click",e=>{if(e.target===login)close();});
 $("zeldaLoginSubmit").addEventListener("click",async()=>{const name=$("zeldaLoginName").value.trim().normalize("NFC"),credential=$("zeldaLoginCredential").value,type=/^\d{4,8}$/.test(credential)?"pin":"password";$("zeldaCredentialType").value=type;if(!/^[\p{L}\p{N}_-]{1,24}$/u.test(name)){$("zeldaLoginError").textContent="Γράψε το ψευδώνυμό σου, χωρίς κενά.";return;}if(type==="pin"?!/^\d{4,8}$/.test(credential):!/^[\p{L}\p{N}]{6,20}$/u.test(credential)){$("zeldaLoginError").textContent=type==="pin"?"Το PIN πρέπει να έχει 4–8 ψηφία.":"Ο κωδικός πρέπει να έχει 6–20 γράμματα ή αριθμούς.";return;}$("zeldaPlayerName").value=name;$("zeldaCredentialType").value=type;$("zeldaPlayerPin").value=credential;const button=$("zeldaLoginSubmit");button.disabled=true;button.textContent="ΣΥΝΔΕΣΗ...";try{await window.zeldaAccountSubmit("loginZeldaPlayer");if(!$("zeldaAccountActive").hidden)close();else $("zeldaLoginError").textContent=$("zeldaAccountStatus").textContent||"Δεν ολοκληρώθηκε η σύνδεση.";}catch(err){$("zeldaLoginError").textContent=err.message||"Δεν ολοκληρώθηκε η σύνδεση.";}finally{button.disabled=false;button.textContent="ΣΥΝΔΕΣΗ ΣΤΟΝ ΛΟΓΑΡΙΑΣΜΟ";}});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!login.hidden)close();});
 window.askZeldaRememberDevice=function(){return new Promise(resolve=>{
  const originalParent=remember.parentNode;
  const originalNext=remember.nextSibling;
  // Native dialogs render in the browser top layer. Move this prompt into
  // the open account dialog so it remains visible and tappable on mobile.
  const activeDialog=document.querySelector("dialog[open]");
  if(activeDialog&&remember.parentNode!==activeDialog)activeDialog.appendChild(remember);
  let settled=false;
  const yes=()=>finish(true),no=()=>finish(false);
  const finish=value=>{
   if(settled)return;
   settled=true;
   remember.hidden=true;
   $("zeldaRememberYes").removeEventListener("click",yes);
   $("zeldaRememberNo").removeEventListener("click",no);
   if(originalParent){
    if(originalNext&&originalNext.parentNode===originalParent)originalParent.insertBefore(remember,originalNext);
    else originalParent.appendChild(remember);
   }
   resolve(value);
  };
  $("zeldaRememberYes").addEventListener("click",yes);
  $("zeldaRememberNo").addEventListener("click",no);
  remember.hidden=false;
 });};
})();

/* Settings hub dialogs (kept external to satisfy the offline/CSP shell). */
(function () {
  "use strict";
  const ids = {
    account: "ztSettingsAccountDialog",
    difficulty: "ztSettingsDifficultyDialog",
    steps: "ztSettingsStepsDialog",
    save: "ztSettingsSaveDialog",
    reading: "ztSettingsReadingDialog",
    battles: "ztSettingsBattleHistoryDialog",
    travelers: "ztSettingsTravelersDialog",
    estimate: "ztSettingsStepFormulaDialog",
    guide: "ztSettingsGuideDialog",
  };
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const opener = target.closest("[data-settings-open]");
    if (opener) {
      const dialog = document.getElementById(ids[opener.dataset.settingsOpen]);
      // Native modal inside a hidden tab renders 0x0 while its ::backdrop
      // still blocks every tap. Body-level
      // dialogs stay visible and tappable on any tab.
      if (dialog && dialog.parentElement !== document.body) document.body.appendChild(dialog);
      if (dialog && !dialog.open && typeof dialog.showModal === "function") {
        dialog.showModal();
        dialog.scrollTop = 0;
        dialog.querySelector(".zt-guide-panel,.reader-settings-panel")?.scrollTo?.(0,0);
      }
      return;
    }
    const closer = target.closest("[data-settings-close]");
    if (closer) closer.closest("dialog")?.close();
  });
  Object.values(ids).forEach((id) => {
    const dialog = document.getElementById(id);
    dialog?.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.close();
    });
  });
})();

/* Steps settings: the permission tick survives reopen. It is shown only
   from real evidence: a native healthPermissionGranted answer (persisted),
   or steps that actually synced today. A native denial clears it. The web
   also asks the native bridge to re-check on open (checkHealthPermission);
   older native builds simply do not answer and the persisted/sync evidence
   is used instead of a fake tick. */
(function () {
  "use strict";
  const KEY = "zeldaTravelerHealthPermissionV1";
  const stored = () => { try { return localStorage.getItem(KEY) || ""; } catch (_) { return ""; } };
  const store = value => { try { if (value) localStorage.setItem(KEY, value); else localStorage.removeItem(KEY); } catch (_) {} };
  function syncedStepsToday() {
    const text = document.getElementById("stepsDisplay")?.textContent || "";
    const value = Number(text.replace(/[^\d]/g, ""));
    const sync = document.getElementById("activitySyncStatus")?.textContent || "";
    return Number.isFinite(value) && value > 0 && /συγχρονισμένα/.test(sync);
  }
  function permissionGranted() {
    return stored() === "granted" || syncedStepsToday();
  }
  function refresh() {
    const status = document.getElementById("ztStepsStatus");
    const today = document.getElementById("ztStepsToday");
    const note = document.getElementById("ztStepsNote");
    const button = document.getElementById("ztStepsOpenHealthBtn");
    const sync = document.getElementById("activitySyncStatus")?.textContent || "";
    const steps = document.getElementById("stepsDisplay")?.textContent || "—";
    if (status) status.textContent = "Κατάσταση συγχρονισμού: " + (sync || "—");
    if (today) today.textContent = "Βήματα σήμερα: " + steps + " / 12.000";
    const granted = permissionGranted();
    if (button) {
      button.textContent = granted ? "✓ Άδεια βημάτων δόθηκε" : "Ζήτα άδεια βημάτων";
      button.dataset.permissionGranted = granted ? "true" : "false";
      button.setAttribute("aria-pressed", granted ? "true" : "false");
    }
    if (note && granted && !note.dataset.busy) {
      note.textContent = "✓ Η άδεια βημάτων είναι ενεργή. Ο συγχρονισμός δουλεύει.";
    }
    return granted;
  }
  function askNativeToRecheck() {
    const bridge = window.ZeldaNative;
    if (!bridge?.postMessage) return;
    if (!bridge.__ztHealthRecheckWrapped) {
      bridge.__ztHealthRecheckWrapped = true;
      const previousOnMessage = bridge.onmessage;
      bridge.onmessage = (messageEvent) => {
        const data = String(messageEvent?.data || "");
        if (data === "healthPermissionGranted") { store("granted"); refresh(); return; }
        if (data === "healthPermissionDenied") { store(""); refresh(); return; }
        previousOnMessage?.(messageEvent);
      };
    }
    try { bridge.postMessage("checkHealthPermission"); } catch (_) {}
  }
  document.addEventListener("click", (event) => {
    if (event.target.closest?.('[data-settings-open="steps"]')) { refresh(); askNativeToRecheck(); }
    if (event.target.id === "ztStepsOpenHealthBtn") {
      const note = document.getElementById("ztStepsNote");
      const button = event.target;
      if (permissionGranted()) {
        refresh();
        const grantedBridge = window.ZeldaNative;
        if (grantedBridge?.postMessage) {
          try { grantedBridge.postMessage("openHealthConnectSettings"); } catch (_) {}
          if (note) note.textContent = "Άνοιξε οι ρυθμίσεις Health Connect. Η άδεια βημάτων είναι ενεργή.";
        }
        return;
      }
      button.disabled = true;
      if (note) { note.dataset.busy = "1"; note.textContent = "Ζητείται άδεια ανάγνωσης βημάτων από το Health Connect…"; }
      let answered = false;
      const finish = (message) => {
        if (answered) return;
        answered = true;
        button.disabled = false;
        if (note) { delete note.dataset.busy; note.textContent = message; }
        refresh();
      };
      const bridge = window.ZeldaNative;
      if (bridge?.postMessage) {
        const previousOnMessage = bridge.onmessage;
        bridge.onmessage = (messageEvent) => {
          const data = String(messageEvent?.data || "");
          if (data === "healthPermissionGranted") {
            bridge.onmessage = previousOnMessage;
            store("granted");
            finish("✓ Η άδεια βημάτων δόθηκε. Ο συγχρονισμός ξεκινά.");
            return;
          }
          if (data === "healthPermissionDenied") {
            bridge.onmessage = previousOnMessage;
            store("");
            finish("Δεν δόθηκε άδεια βημάτων. Πάτα ξανά το κουμπί για να την επιτρέψεις.");
            return;
          }
          if (data === "healthSettingsOpened") {
            bridge.onmessage = previousOnMessage;
            finish("Άνοιξε η εφαρμογή για την άδεια βημάτων. Επίτρεψε την ανάγνωση βημάτων και τον παρασκηνιακό συγχρονισμό.");
            return;
          }
          previousOnMessage?.(messageEvent);
        };
        bridge.postMessage("openHealthConnectSettings");
        window.setTimeout(() => {
          if (answered) return;
          bridge.onmessage = previousOnMessage;
          finish("Άνοιγμα εφαρμογής Ζelda για άδεια βημάτων… Αν δεν ανοίξει, κατέβασε το zelda.apk από τον Λογαριασμό.");
          window.location.href = "seemsfunnyactivity://steps?module=zelda";
        }, 900);
      } else if (/Android/i.test(navigator.userAgent || "")) {
        finish("Άνοιγμα εφαρμογής Ζelda για άδεια βημάτων… Αν δεν ανοίξει, κατέβασε το zelda.apk από τον Λογαριασμό.");
        window.location.href = "seemsfunnyactivity://steps?module=zelda";
      } else {
        finish("Η άδεια βημάτων δίνεται μέσα στην εφαρμογή Ζelda στο κινητό. Κατέβασε το zelda.apk από τον Λογαριασμό.");
      }
    }
  });
  window.refreshZeldaStepsPermission = refresh;
  refresh();
})();
