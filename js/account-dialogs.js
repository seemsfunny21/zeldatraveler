(function(){
  const wizard=document.getElementById("zeldaRegisterWizard");
  if(!wizard)return;
  const nameInput=document.getElementById("zeldaWizardName");
  const typeInput=document.getElementById("zeldaWizardType");
  const credentialInput=document.getElementById("zeldaWizardCredential");
  const nameStep=document.getElementById("zeldaWizardStepName");
  const credentialStep=document.getElementById("zeldaWizardStepCredential");
  const progress=document.getElementById("zeldaWizardProgress");
  const nameError=document.getElementById("zeldaWizardNameError");
  const credentialError=document.getElementById("zeldaWizardCredentialError");
  const originalName=document.getElementById("zeldaPlayerName");
  const originalType=document.getElementById("zeldaCredentialType");
  const originalCredential=document.getElementById("zeldaPlayerPin");
  const accountStatus=document.getElementById("zeldaAccountStatus");
  function setWizardStep(step){
    const first=step===1;
    nameStep.hidden=!first;credentialStep.hidden=first;
    progress.style.width=first?"50%":"100%";
    if(first)nameInput.focus();else credentialInput.focus();
  }
  function updateWizardCredential(){
    const pin=typeInput.value==="pin";
    document.getElementById("zeldaWizardCredentialLabel").textContent=pin?"ΤΟ PIN ΣΟΥ":"Ο ΚΩΔΙΚΟΣ ΣΟΥ";
    document.getElementById("zeldaWizardCredentialHint").textContent=pin?"Χρησιμοποίησε 4 έως 8 αριθμούς.":"Χρησιμοποίησε 6 έως 20 γράμματα ή αριθμούς, χωρίς κενά.";
    credentialInput.inputMode=pin?"numeric":"text";
    credentialInput.maxLength=pin?8:20;
    credentialInput.minLength=pin?4:6;
    credentialInput.placeholder=pin?"Πληκτρολόγησε 4–8 ψηφία":"Πληκτρολόγησε 6–20 χαρακτήρες";
    credentialInput.value="";
    credentialError.textContent="";
  }
  window.openZeldaRegisterWizard=function(){
    nameInput.value=originalName.value||"";
    typeInput.value=originalType.value||"pin";
    nameError.textContent="";credentialError.textContent="";
    updateWizardCredential();setWizardStep(1);wizard.hidden=false;
  };
  function closeWizard(){wizard.hidden=true;}
  document.getElementById("zeldaWizardClose").addEventListener("click",closeWizard);
  document.getElementById("zeldaWizardNext").addEventListener("click",()=>{
    const name=nameInput.value.trim().normalize("NFC");
    if(!/^[\p{L}\p{N}_-]{1,24}$/u.test(name)){
      nameError.textContent="Γράψε ένα όνομα μίας λέξης, χωρίς κενά ή σύμβολα.";nameInput.focus();return;
    }
    nameInput.value=name;nameError.textContent="";setWizardStep(2);
  });
  document.getElementById("zeldaWizardBack").addEventListener("click",()=>setWizardStep(1));
  typeInput.addEventListener("change",updateWizardCredential);
  document.getElementById("zeldaWizardCreate").addEventListener("click",async()=>{
    const name=nameInput.value.trim().normalize("NFC");
    const credential=credentialInput.value;
    const pin=typeInput.value==="pin";
    if(pin?!/^\d{4,8}$/.test(credential):!/^[\p{L}\p{N}]{6,20}$/u.test(credential)){
      credentialError.textContent=pin?"Το PIN πρέπει να έχει 4 έως 8 ψηφία.":"Ο κωδικός πρέπει να έχει 6 έως 20 γράμματα ή αριθμούς.";credentialInput.focus();return;
    }
    originalName.value=name;originalType.value=typeInput.value;originalCredential.value=credential;
    document.getElementById("zeldaRegisterBtn").disabled=true;
    document.getElementById("zeldaWizardCreate").disabled=true;
    try{
      await zeldaAccountSubmit("registerZeldaPlayer");
      if(!document.getElementById("zeldaAccountActive").hidden){closeWizard();}
      else{credentialError.textContent=accountStatus.textContent||"Δεν ολοκληρώθηκε η εγγραφή.";}
    }catch(error){credentialError.textContent=error.message||"Δεν ολοκληρώθηκε η εγγραφή.";}
    finally{
      document.getElementById("zeldaRegisterBtn").disabled=false;
      document.getElementById("zeldaWizardCreate").disabled=false;
    }
  });
  wizard.addEventListener("click",event=>{if(event.target===wizard)closeWizard();});
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!wizard.hidden)closeWizard();});
})();


/* Login and remember-device dialogs */
(function(){
 const login=document.getElementById("zeldaLoginWizard"),remember=document.getElementById("zeldaRememberDialog");if(!login||!remember)return;
 const $=id=>document.getElementById(id),close=()=>{login.hidden=true;};
 function updateCredential(){const pin=$("zeldaLoginType").value==="pin",input=$("zeldaLoginCredential");$("zeldaLoginCredentialLabel").textContent=pin?"PIN (4–8 ψηφία)":"ΚΩΔΙΚΟΣ (6–20 ΧΑΡΑΚΤΗΡΕΣ)";input.inputMode=pin?"numeric":"text";input.maxLength=pin?8:20;input.minLength=pin?4:6;input.placeholder=pin?"Πληκτρολόγησε το PIN σου":"Πληκτρολόγησε τον κωδικό σου";input.value="";}
 window.openZeldaLoginDialog=function(){$("zeldaLoginName").value=$("zeldaPlayerName").value||"";$("zeldaLoginType").value=$("zeldaCredentialType").value||"pin";$("zeldaLoginError").textContent="";updateCredential();login.hidden=false;$("zeldaLoginName").focus();};
 $("zeldaLoginType").addEventListener("change",updateCredential);document.querySelectorAll("[data-account-close]").forEach(b=>b.addEventListener("click",close));login.addEventListener("click",e=>{if(e.target===login)close();});
 $("zeldaLoginSubmit").addEventListener("click",async()=>{const name=$("zeldaLoginName").value.trim().normalize("NFC"),type=$("zeldaLoginType").value,credential=$("zeldaLoginCredential").value;if(!/^[\p{L}\p{N}_-]{1,24}$/u.test(name)){$("zeldaLoginError").textContent="Γράψε το ψευδώνυμό σου, χωρίς κενά.";return;}if(type==="pin"?!/^\d{4,8}$/.test(credential):!/^[\p{L}\p{N}]{6,20}$/u.test(credential)){$("zeldaLoginError").textContent=type==="pin"?"Το PIN πρέπει να έχει 4–8 ψηφία.":"Ο κωδικός πρέπει να έχει 6–20 γράμματα ή αριθμούς.";return;}$("zeldaPlayerName").value=name;$("zeldaCredentialType").value=type;$("zeldaPlayerPin").value=credential;const button=$("zeldaLoginSubmit");button.disabled=true;button.textContent="ΣΥΝΔΕΣΗ...";try{await window.zeldaAccountSubmit("loginZeldaPlayer");if(!$("zeldaAccountActive").hidden)close();else $("zeldaLoginError").textContent=$("zeldaAccountStatus").textContent||"Δεν ολοκληρώθηκε η σύνδεση.";}catch(err){$("zeldaLoginError").textContent=err.message||"Δεν ολοκληρώθηκε η σύνδεση.";}finally{button.disabled=false;button.textContent="ΣΥΝΔΕΣΗ ΣΤΟΝ ΛΟΓΑΡΙΑΣΜΟ";}});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!login.hidden)close();});
 window.askZeldaRememberDevice=function(){return new Promise(resolve=>{remember.hidden=false;const finish=value=>{remember.hidden=true;$("zeldaRememberYes").removeEventListener("click",yes);$("zeldaRememberNo").removeEventListener("click",no);resolve(value);};const yes=()=>finish(true),no=()=>finish(false);$("zeldaRememberYes").addEventListener("click",yes,{once:true});$("zeldaRememberNo").addEventListener("click",no,{once:true});});};
})();