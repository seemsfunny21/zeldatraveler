import assert from "node:assert/strict";
const url="https://zrbmsziipzabnniqcpav.supabase.co/functions/v1/zelda-game-v2";
const key="sb_publishable_yh7HLMlh_EtnTOxLjqE8ZA_h7n6xSpQ";
const options=await fetch(url,{method:"OPTIONS",headers:{apikey:key}});
assert.equal(options.status,204,"V2 cloud endpoint should answer CORS preflight");
for(const body of [{action:"getState"},{action:"saveState",expectedVersion:0,state:{schemaVersion:1}}]){
 const response=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json",apikey:key},body:JSON.stringify(body)});
 assert.equal(response.status,401,"V2 cloud endpoint must reject requests without a player session");
}
console.log("V2 cloud endpoint smoke passed: CORS is active and unauthenticated state access is rejected.");
