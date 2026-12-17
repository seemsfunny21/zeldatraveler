export function grantStoryRewards(state,section) {
 let next={...state,unlockedItems:[...state.unlockedItems],completedStoryEvents:[...state.completedStoryEvents]};
 for(const reward of section.rewards||[]){
  const value=String(reward||"").trim();
  const money=value.match(/^Rupees\\s+(\\d+)$/i);
  if(money){next.rupees+=Number(money[1]);continue;}
  if(value==="Heart Container"){next.maxHearts+=1;next.hearts=Math.min(next.maxHearts,next.hearts+1);continue;}
  if(value==="Zelda rescued"){next.completedStoryEvents=[...new Set([...next.completedStoryEvents,"zelda_rescued","zelda_delivered_to_sanctuary"])];continue;}
  if(value==="Seventh Maiden rescued"){next.completedStoryEvents=[...new Set([...next.completedStoryEvents,"seventh_maiden_rescued"])];continue;}
  if(value==="Dark World unlocked"){next.world="dark";next.completedStoryEvents=[...new Set([...next.completedStoryEvents,"dark_world_unlocked"])];continue;}
  if(value==="The End"){next.completedStoryEvents=[...new Set([...next.completedStoryEvents,"triforce_reached"])];continue;}
  next.unlockedItems=[...new Set([...next.unlockedItems,value])];
 }
 next.completedStoryEvents=[...new Set([...next.completedStoryEvents,"section_"+section.id.replace(".","_")+"_completed"])];
 return next;
}
export function completeStoryChapter(state,chapterQuest) {
 const events=Array.isArray(chapterQuest?.completion_events)?chapterQuest.completion_events:[];
 return {...state,completedChapters:[...new Set([...state.completedChapters,Number(chapterQuest.chapter)])],completedStoryEvents:[...new Set([...state.completedStoryEvents,...events])]};
}
