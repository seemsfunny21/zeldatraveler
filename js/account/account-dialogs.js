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
    admin: "ztSettingsAdminDialog",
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
      if (dialog && !dialog.open && typeof dialog.showModal === "function") dialog.showModal();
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

/* Steps settings: status mirrors the map sync label; native app opens
   Health Connect permission flow through the ZeldaNative bridge. */
(function () {
  "use strict";
  function refresh() {
    const status = document.getElementById("ztStepsStatus");
    const today = document.getElementById("ztStepsToday");
    const sync = document.getElementById("activitySyncStatus")?.textContent || "";
    const steps = document.getElementById("stepsDisplay")?.textContent || "—";
    if (status) status.textContent = "Κατάσταση συγχρονισμού: " + (sync || "—");
    if (today) today.textContent = "Βήματα σήμερα: " + steps + " / 12.000";
  }
  document.addEventListener("click", (event) => {
    if (event.target.closest?.('[data-settings-open="steps"]')) refresh();
    if (event.target.id === "ztStepsOpenHealthBtn") {
      const note = document.getElementById("ztStepsNote");
      if (window.ZeldaNative?.postMessage) {
        window.ZeldaNative.postMessage("openHealthConnectSettings");
        if (note) note.textContent = "Άνοιγμα ρυθμίσεων Health Connect…";
      } else if (note) {
        note.textContent = "Άνοιξε την εφαρμογή Ζelda στο κινητό για να δώσεις πρόσβαση στο Health Connect.";
      }
    }
  });
})();
