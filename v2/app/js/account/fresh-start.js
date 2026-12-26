(function(){
  "use strict";
  // One-time Zelda-only clean slate following the account reset on 2026-12-14.
  // Game preferences and all Voltes data are deliberately preserved.
  var marker="zeldaTravelerFreshStartAppliedV1";
  var version="2026-12-14-account-system-v1";
  try{
    if(localStorage.getItem(marker)===version)return;
    [
      "zeldaTravelerPlayerTokenV1","zeldaTravelerSessionTokenV1",
      "zeldaTravelerActivePlayerId","zeldaTravelerActivePlayerName",
      "zeldaTravelerGuestProgressV1","zeldaTravelerGuestProgressV1CorruptBackupV1",
      "zeldaTravelerGuestName","zeldaTravelerSavedPlayersV1",
      "zeldaTravelerUnlockedItems","zeldaTravelerCompletedMissionSteps",
      "zeldaTravelerCompletedOptionalSteps","zeldaTravelerCompletedChapters",
      "zeldaTravelerCompletedStoryEvents","zeldaTravelerBonusEquipmentV1",
      "zeldaTravelerDailyAdventureV1","zeldaTravelerWorldTravelV1",
      "zeldaTravelerBattleState","zeldaTravelerCampaignStartDate",
      "zeldaTravelerCampaignCompletedV1","zeldaTravelerStorySceneIndex",
      "zeldaTravelerStorySceneSteps","zeldaTravelerStorySceneStepMultiplier",
      "zeldaTravelerCurrentLocation","zeldaTravelerStoryChoices",
      "zeldaTravelerSideQuestTravelProgress","zeldaTravelerSideQuestProgress",
      "zeldaTravelerActiveSideQuestId","zeldaTravelerActiveSideQuestType",
      "zeldaTravelerConflictBackupV1","zeldaTravelerCloudBeforeConflictRestoreV1"
    ].forEach(function(key){localStorage.removeItem(key);});
    for(var i=localStorage.length-1;i>=0;i--){
      var key=localStorage.key(i);
      if(key&&key.indexOf("zeldaTravelerActivityApplied:")===0)localStorage.removeItem(key);
    }
    sessionStorage.removeItem("zeldaTravelerPlayerTokenV1");
    sessionStorage.removeItem("zeldaTravelerSessionTokenV1");
    localStorage.setItem(marker,version);
  }catch(error){console.warn("Zelda fresh-start cleanup:",error);}
})();
