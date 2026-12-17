const ACCOUNT_URL="https://zrbmsziipzabnniqcpav.supabase.co/functions/v1/zelda-account";
const PUBLISHABLE_KEY="sb_publishable_yh7HLMlh_EtnTOxLjqE8ZA_h7n6xSpQ";
const PLAYER_KEY="zeldaTravelerRewriteV2PlayerToken";
const SESSION_KEY="zeldaTravelerRewriteV2SessionToken";
const LOGOUT_KEY="zeldaTravelerRewriteV2LoggedOut";
const OWN_KEY="zeldaTravelerRewriteV2OwnSession";
const LEGACY_PLAYER_KEY="zeldaTravelerPlayerTokenV1";
const LEGACY_SESSION_KEY="zeldaTravelerSessionTokenV1";
let nativeDeviceToken="",nativePlayerToken="";
function validToken(value){return /^[0-9a-f]{64}$/.test(String(value||""));}
export async function bootstrapNativeSession(){
 const bridge=window.ZeldaNative;
 if(!bridge||typeof bridge.postMessage!=="function")return;
 await new Promise(resolve=>{
  let done=false;
  const finish=()=>{if(done)return;done=true;resolve();};
  bridge.onmessage=event=>{
   const raw=String(event?.data||"");
   if(raw==="playerTokenSaved"||raw==="playerTokenSaveFailed"||raw==="playerTokenCleared")return;
   try{const data=JSON.parse(raw);nativeDeviceToken=validToken(data.deviceToken)?data.deviceToken:"";nativePlayerToken=validToken(data.playerToken)?data.playerToken:"";}
   catch{nativeDeviceToken=validToken(raw)?raw:"";}
   finish();
  };
  bridge.postMessage("getSessionTokens");
  window.setTimeout(()=>{if(!done)bridge.postMessage("getDeviceToken");window.setTimeout(finish,1500);},1000);
 });
}
export function getPlayerToken(){
 const own=localStorage.getItem(PLAYER_KEY)||sessionStorage.getItem(SESSION_KEY)||"";
 if(own)return own;
 if(localStorage.getItem(LOGOUT_KEY)==="1")return "";
 return validToken(nativePlayerToken)?nativePlayerToken:(localStorage.getItem(LEGACY_PLAYER_KEY)||sessionStorage.getItem(LEGACY_SESSION_KEY)||"");
}
export async function setPlayerToken(token,remember=true,owned=true){
 if(!validToken(token))throw new Error("Μη έγκυρο κλειδί λογαριασμού.");
 localStorage.removeItem(LOGOUT_KEY);
 if(remember){localStorage.setItem(PLAYER_KEY,token);sessionStorage.removeItem(SESSION_KEY);}
 else{sessionStorage.setItem(SESSION_KEY,token);localStorage.removeItem(PLAYER_KEY);}
 localStorage.setItem(OWN_KEY,owned?"1":"0");
 return true;
}
export async function cacheCurrentPlayerToken(){
 const token=getPlayerToken();if(!token)return false;
 const already=localStorage.getItem(PLAYER_KEY)||sessionStorage.getItem(SESSION_KEY);
 if(already)return true;
 return setPlayerToken(token,true,false);
}
export function clearPlayerToken(){
 localStorage.removeItem(PLAYER_KEY);sessionStorage.removeItem(SESSION_KEY);
 localStorage.removeItem(OWN_KEY);localStorage.setItem(LOGOUT_KEY,"1");
}
export function getDeviceToken(){return nativeDeviceToken;}
export async function setPlayerToken(token,remember=true){
 if(!validToken(token))throw new Error("Μη έγκυρο κλειδί λογαριασμού.");
 nativePlayerToken=token;
 if(remember){localStorage.setItem(PLAYER_KEY,token);sessionStorage.removeItem(SESSION_KEY);}
 else{sessionStorage.setItem(SESSION_KEY,token);localStorage.removeItem(PLAYER_KEY);}
 const bridge=window.ZeldaNative;
 if(remember&&bridge?.postMessage){
  const saved=await new Promise(resolve=>{
   let done=false;const finish=value=>{if(done)return;done=true;resolve(value);};
   const previous=bridge.onmessage;
   bridge.onmessage=event=>{const raw=String(event?.data||"");if(raw==="playerTokenSaved"){finish(true);return;}if(raw==="playerTokenSaveFailed"){finish(false);return;}previous?.(event);};
   bridge.postMessage("savePlayerToken:"+token);
   window.setTimeout(()=>finish(false),1800);
  });
  return saved;
 }
 return true;
}
export function clearPlayerToken(){
 nativePlayerToken="";
 localStorage.removeItem(PLAYER_KEY);sessionStorage.removeItem(SESSION_KEY);
 try{window.ZeldaNative?.postMessage?.("clearPlayerToken");}catch{}
}
export async function requestAccount(action,payload={},token=getPlayerToken()){
 const headers={"Content-Type":"application/json","apikey":PUBLISHABLE_KEY};
 if(token)headers.Authorization="Bearer "+token;
 const controller=new AbortController(),timeout=window.setTimeout(()=>controller.abort(),15000);
 try{
  const response=await fetch(ACCOUNT_URL,{method:"POST",headers,cache:"no-store",signal:controller.signal,body:JSON.stringify({action,...payload})});
  let data={};try{data=await response.json();}catch{}
  if(!response.ok||data.error){const error=new Error(data.error||"Δεν ήταν δυνατή η επικοινωνία με τον λογαριασμό Zelda.");error.status=response.status;error.payload=data;throw error;}
  return data;
 }catch(error){if(error.name==="AbortError")throw new Error("Η επικοινωνία με τον λογαριασμό καθυστέρησε. Έλεγξε τη σύνδεσή σου.");throw error;}
 finally{window.clearTimeout(timeout);}
}
export async function authenticate(action,{name,credential,credentialType="pin"}){
 const normalized=String(name||"").trim().normalize("NFC");
 if(!/^[\p{L}\p{N}_-]{1,24}$/u.test(normalized))throw new Error("Το όνομα πρέπει να έχει 1–24 γράμματα, αριθμούς, _ ή -.");
 if(credentialType==="pin"?!/^\d{4,8}$/.test(credential):!/^[\p{L}\p{N}]{6,20}$/u.test(credential))throw new Error(credentialType==="pin"?"Το PIN πρέπει να έχει 4–8 ψηφία.":"Ο κωδικός πρέπει να έχει 6–20 γράμματα ή αριθμούς.");
 const data=await requestAccount(action,{name:normalized,credential,credentialType},"");
 if(!validToken(data.playerToken))throw new Error("Δεν επιστράφηκε έγκυρο κλειδί λογαριασμού.");
 await setPlayerToken(data.playerToken,true);
 return data.player;
}
export async function validatePlayer(){const token=getPlayerToken();if(!token)return null;const data=await requestAccount("zeldaPlayerMe",{},token);return data.player||null;}
export async function fetchPlayerSteps(){const token=getPlayerToken();if(!token)throw new Error("Συνδέσου πρώτα στον λογαριασμό Zelda.");return requestAccount("zeldaPlayerSteps",{},token);}
export async function createActivityPairCode(){
 const token=getPlayerToken();if(!token)throw new Error("Συνδέσου πρώτα στον λογαριασμό Zelda.");
 const data=await requestAccount("createZeldaDevicePairCode",{},token);
 if(!/^[0-9a-f]{64}$/.test(data.pairCode||""))throw new Error("Δεν δημιουργήθηκε έγκυρος κωδικός σύνδεσης.");
 return data.pairCode;
}
export async function logoutPlayer(){
 const token=localStorage.getItem(PLAYER_KEY)||sessionStorage.getItem(SESSION_KEY)||"";
 const owned=localStorage.getItem(OWN_KEY)==="1";
 try{if(token&&owned)await requestAccount("logoutZeldaPlayer",{},token);}finally{clearPlayerToken();}
}
export function openActivityPair(pairCode){
 const url="seemsfunnyactivity://zelda-connect?code="+encodeURIComponent(pairCode);
 window.location.href=url;
 window.setTimeout(()=>{if(!document.hidden)window.location.href="https://github.com/seemsfunny21/applications/releases/download/latest/activity.apk";},1800);
}

const GAME_V2_URL="https://zrbmsziipzabnniqcpav.supabase.co/functions/v1/zelda-game-v2";
async function requestGameV2(action,payload={},token=getPlayerToken()){
 if(!token)throw new Error("Συνδέσου πρώτα στον λογαριασμό Zelda.");
 const controller=new AbortController(),timeout=window.setTimeout(()=>controller.abort(),15000);
 try{
  const response=await fetch(GAME_V2_URL,{method:"POST",headers:{"Content-Type":"application/json","apikey":PUBLISHABLE_KEY,Authorization:"Bearer "+token},cache:"no-store",signal:controller.signal,body:JSON.stringify({action,...payload})});
  let data={};try{data=await response.json();}catch{}
  if(!response.ok||data.error){const error=new Error(data.error||"Αποτυχία αποθήκευσης V2.");error.status=response.status;error.payload=data;throw error;}
  return data;
 }catch(error){if(error.name==="AbortError")throw new Error("Η αποθήκευση V2 καθυστέρησε. Έλεγξε τη σύνδεσή σου.");throw error;}
 finally{window.clearTimeout(timeout);}
}
export async function getV2GameState(){return requestGameV2("getState");}
export async function saveV2GameState(state,expectedVersion){return requestGameV2("saveState",{state,expectedVersion});}
