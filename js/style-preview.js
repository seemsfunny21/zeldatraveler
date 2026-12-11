(function(){
  "use strict";
  const panel=document.getElementById("ztStyleLab");
  const preview=document.getElementById("ztStylePreview");
  const caption=document.getElementById("ztStylePreviewCaption");
  const content=document.getElementById("ztStylePreviewContent");
  const buttons=[...document.querySelectorAll("[data-style-preview]")];
  if(!panel||!preview||!caption||!content||!buttons.length)return;

  const samples={
    style01:{
      caption:"STYLE 01 · ΞΥΛΙΝΟ ΠΛΑΙΣΙΟ",
      html:'<div class="zt-preview-ribbon"><strong>ΕΞΤΡΑ ΒΗΜΑΤΑ ΗΜΕΡΑΣ</strong><span>1.000 / 2.000</span><div class="zt-preview-track"><i></i></div></div><div class="zt-preview-milestones"><div><b>500</b><strong>Μυστικό μονοπάτι</strong><small>Ξεκλειδωμένο</small></div><div><b>1.000</b><strong>Χωρητικότητα βομβών +5</strong><small>Σε αναμονή</small></div><div><b>1.500</b><strong>Χωρητικότητα βελών +5</strong><small>Κλειδωμένο</small></div><div><b>2.000</b><strong>Φυλαχτό ταξιδιώτη</strong><small>Κλειδωμένο</small></div></div>'
    },
    style02:{
      caption:"STYLE 02 · ΧΡΥΣΗ ΠΕΡΓΑΜΗΝΗ",
      html:'<article class="zt-preview-story-page style-02-card"><div class="zt-preview-story-kicker style-02-title">ΚΕΦΑΛΑΙΟ Ι · ΤΟ ΚΑΛΕΣΜΑ ΤΗΣ ZELDA</div><h4>Μια νύχτα στο Hyrule</h4><p>Η βροχή χτυπούσε απαλά τη στέγη, όταν ο Link άκουσε τη φωνή της Zelda να ζητά βοήθεια. Σηκώθηκε και ετοιμάστηκε να ακολουθήσει το κάλεσμά της.</p><div class="zt-preview-choice-list"><button type="button" class="style-02-choice">Ακολούθησε το μονοπάτι προς το κάστρο</button><button type="button" class="style-02-choice is-selected">Εξερεύνησε πρώτα τη γύρω περιοχή</button></div></article>'
    }
  };
  function showStyle(name){
    const sample=samples[name]||samples.style01;
    preview.classList.toggle("style01",name==="style01");
    preview.classList.toggle("style02",name==="style02");
    preview.classList.toggle("style-01",name==="style01");
    preview.classList.toggle("style-02",name==="style02");
    preview.dataset.previewStyle=name;
    caption.textContent=sample.caption;
    content.innerHTML=sample.html;
    buttons.forEach(button=>{
      const active=button.dataset.stylePreview===name;
      button.classList.toggle("is-active",active);
      button.setAttribute("aria-pressed",active?"true":"false");
    });
  }
  buttons.forEach(button=>button.addEventListener("click",()=>showStyle(button.dataset.stylePreview)));
  window.setZeldaStylePreviewAccess=function(allowed){
    panel.hidden=!Boolean(allowed);
    if(allowed)showStyle(preview.dataset.previewStyle||"style01");
  };
  window.setZeldaStylePreviewAccess(String(window.currentZeldaPlayerName||"").trim().toLowerCase()==="seemsfunny");
  showStyle("style01");
})();