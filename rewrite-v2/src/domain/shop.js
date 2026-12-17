function has(state,name){return (state.unlockedItems||[]).includes(name);}
export function canPurchase(state,ware){
 if(!ware)return {ok:false,reason:"Άγνωστο προϊόν."};
 if(state.rupees<Number(ware.price||0))return {ok:false,reason:"Δεν υπάρχουν αρκετές Rupees."};
 if((ware.requiresItems||[]).some(x=>!has(state,x)))return {ok:false,reason:"Λείπει απαιτούμενο αντικείμενο."};
 if(ware.requiresAnyItems?.length&&!ware.requiresAnyItems.some(x=>has(state,x)))return {ok:false,reason:"Λείπει ένα από τα απαιτούμενα αντικείμενα."};
 if(ware.bombs&&Number(state.bombCount||0)>=(state.maxBombs||30))return {ok:false,reason:"Η χωρητικότητα βομβών είναι πλήρης."};
 if(ware.arrows&&Number(state.arrowCount||0)>=(state.maxArrows||30))return {ok:false,reason:"Η χωρητικότητα βελών είναι πλήρης."};
 if(ware.bottle){const bottles=Math.max(Number(state.bottleCount)||0,(state.unlockedItems||[]).filter(x=>/^Bottle(?: [1-4](?:\/4)?)?$/.test(x)).length);const empty=bottles-(state.bottledGoods||[]).length;if(empty<=0)return {ok:false,reason:"Απαιτείται άδειο Bottle."};}
 if((ware.requiresNot||[]).some(x=>has(state,x)))return {ok:false,reason:"Έχεις ήδη αυτό το αντικείμενο ή ανώτερη βαθμίδα."};
 if(ware.unlock && has(state,ware.unlock))return {ok:false,reason:"Το αντικείμενο υπάρχει ήδη."};
 if(ware.heart && state.hearts>=state.maxHearts)return {ok:false,reason:"Οι καρδιές είναι ήδη πλήρεις."};
 return {ok:true,reason:""};
}
export function purchaseWare(state,ware){
 const check=canPurchase(state,ware);if(!check.ok)throw new Error(check.reason);
 let next={...state,rupees:state.rupees-Number(ware.price||0)};
 if(ware.unlock)next.unlockedItems=[...new Set([...next.unlockedItems,ware.unlock])];
 if(ware.bombs){next.bombCount=Math.min(next.maxBombs||30,(next.bombCount||0)+Number(ware.bombs));next.unlockedItems=[...new Set([...next.unlockedItems,"Bombs"])];}
 if(ware.arrows){next.arrowCount=Math.min(next.maxArrows||30,(next.arrowCount||0)+Number(ware.arrows));next.unlockedItems=[...new Set([...next.unlockedItems,"Arrows"])];}
 if(ware.heart)next.hearts=Math.min(next.maxHearts,next.hearts+1);
 if(ware.potion)next.bottledGoods=[...(next.bottledGoods||[]),{id:ware.id,potion:ware.potion,name:ware.name}];
 return next;
}

export function useBottledPotion(state,index=0) {
 const goods=[...(state.bottledGoods||[])];
 const potion=goods[index];
 if(!potion)throw new Error("Δεν υπάρχει φίλτρο σε αυτό το μπουκάλι.");
 goods.splice(index,1);
 let next={...state,bottledGoods:goods};
 if(potion.potion==="red"||potion.potion==="blue")next.hearts=next.maxHearts;
 if(potion.potion==="blue"||potion.potion==="green")next.magicPower=next.maxMagic;
 return next;
}
