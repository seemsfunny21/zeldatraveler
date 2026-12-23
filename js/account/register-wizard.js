(function(){
  const wizard=document.getElementById("zeldaRegisterWizard");
  if(!wizard)return;
  const nameInput=document.getElementById("zeldaWizardName");
  const credentialInput=document.getElementById("zeldaWizardCredential");
  const nameStep=document.getElementById("zeldaWizardStepName");
  const credentialStep=document.getElementById("zeldaWizardStepCredential");
  const progress=document.getElementById("zeldaWizardProgress");
  const nameError=document.getElementById("zeldaWizardNameError");
  const credentialError=document.getElementById("zeldaWizardCredentialError");
  const credentialLabel=document.getElementById("zeldaWizardCredentialLabel");
  const credentialHint=document.getElementById("zeldaWizardCredentialHint");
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
  function resetCredentialField(){
    credentialLabel.textContent="PIN Ή ΚΩΔΙΚΟΣ";
    credentialHint.textContent="4–8 ψηφία για PIN ή 6–20 γράμματα/αριθμοί για κωδικό.";
    credentialInput.inputMode="text";
    credentialInput.maxLength=20;
    credentialInput.minLength=4;
    credentialInput.placeholder="Πληκτρολόγησε PIN ή κωδικό";
    credentialInput.value="";
    credentialError.textContent="";
  }
  window.openZeldaRegisterWizard=function(){
    nameInput.value=originalName.value||"";
    nameError.textContent="";credentialError.textContent="";
    resetCredentialField();setWizardStep(1);if(!wizard.open)wizard.showModal();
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
  document.getElementById("zeldaWizardCreate").addEventListener("click",async()=>{
    const name=nameInput.value.trim().normalize("NFC");
    const credential=credentialInput.value;
    const pin=/^\d{4,8}$/.test(credential);
    const valid=pin||/^[\p{L}\p{N}]{6,20}$/u.test(credential);
    if(!valid){
      credentialError.textContent="Βάλε PIN 4–8 ψηφίων ή κωδικό 6–20 γραμμάτων/αριθμών.";credentialInput.focus();return;
    }
    originalName.value=name;originalType.value=pin?"pin":"password";originalCredential.value=credential;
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
