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
    updateWizardCredential();setWizardStep(1);if(!wizard.open)wizard.showModal();
  };
  function closeWizard(){if(wizard.open)wizard.close();}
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
  document.addEventListener("keydown",event=>{if(event.key==="Escape"&&wizard.open){event.preventDefault();closeWizard();}});
})();
