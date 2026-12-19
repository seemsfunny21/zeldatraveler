/* Login and remember-device dialogs */
(function(){
 const login=document.getElementById("zeldaLoginWizard"),remember=document.getElementById("zeldaRememberDialog");if(!login||!remember)return;
 const $=id=>document.getElementById(id),close=()=>{login.hidden=true;};
 function updateCredential(){const pin=$("zeldaLoginType").value==="pin",input=$("zeldaLoginCredential");$("zeldaLoginCredentialLabel").textContent=pin?"PIN (4–8 ψηφία)":"ΚΩΔΙΚΟΣ (6–20 ΧΑΡΑΚΤΗΡΕΣ)";input.inputMode=pin?"numeric":"text";input.maxLength=pin?8:20;input.minLength=pin?4:6;input.placeholder=pin?"Πληκτρολόγησε το PIN σου":"Πληκτρολόγησε τον κωδικό σου";input.value="";}
 window.openZeldaLoginDialog=function(){document.getElementById("ztSettingsAccountDialog")?.close();$("zeldaLoginName").value=$("zeldaPlayerName").value||"";$("zeldaLoginType").value=$("zeldaCredentialType").value||"pin";$("zeldaLoginError").textContent="";updateCredential();login.hidden=false;$("zeldaLoginName").focus();};
 $("zeldaLoginType").addEventListener("change",updateCredential);document.querySelectorAll("[data-account-close]").forEach(b=>b.addEventListener("click",close));login.addEventListener("click",e=>{if(e.target===login)close();});
 $("zeldaLoginSubmit").addEventListener("click",async()=>{const name=$("zeldaLoginName").value.trim().normalize("NFC"),type=$("zeldaLoginType").value,credential=$("zeldaLoginCredential").value;if(!/^[\p{L}\p{N}_-]{1,24}$/u.test(name)){$("zeldaLoginError").textContent="Γράψε το ψευδώνυμό σου, χωρίς κενά.";return;}if(type==="pin"?!/^\d{4,8}$/.test(credential):!/^[\p{L}\p{N}]{6,20}$/u.test(credential)){$("zeldaLoginError").textContent=type==="pin"?"Το PIN πρέπει να έχει 4–8 ψηφία.":"Ο κωδικός πρέπει να έχει 6–20 γράμματα ή αριθμούς.";return;}$("zeldaPlayerName").value=name;$("zeldaCredentialType").value=type;$("zeldaPlayerPin").value=credential;const button=$("zeldaLoginSubmit");button.disabled=true;button.textContent="ΣΥΝΔΕΣΗ...";try{await window.zeldaAccountSubmit("loginZeldaPlayer");if(!$("zeldaAccountActive").hidden)close();else $("zeldaLoginError").textContent=$("zeldaAccountStatus").textContent||"Δεν ολοκληρώθηκε η σύνδεση.";}catch(err){$("zeldaLoginError").textContent=err.message||"Δεν ολοκληρώθηκε η σύνδεση.";}finally{button.disabled=false;button.textContent="ΣΥΝΔΕΣΗ ΣΤΟΝ ΛΟΓΑΡΙΑΣΜΟ";}});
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
    save: "ztSettingsSaveDialog",
    reading: "ztSettingsReadingDialog",
    battles: "ztSettingsBattleHistoryDialog",
    travelers: "ztSettingsTravelersDialog",
    estimate: "ztSettingsStepFormulaDialog",
  };
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const opener = target.closest("[data-settings-open]");
    if (opener) {
      const dialog = document.getElementById(ids[opener.dataset.settingsOpen]);
      // Native modal inside a hidden tab renders 0x0 while its ::backdrop
      // still blocks every tap (e.g. guide ΚΑΤΑΛΑΒΑ after login). Body-level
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
