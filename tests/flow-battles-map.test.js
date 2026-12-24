const test=require("node:test");const assert=require("node:assert");const fs=require("node:fs");
const read=p=>fs.readFileSync(p,"utf8");
test("flow queue death map clean marker",()=>{
 const modes=read("js/features/game-modes.js"),travel=read("js/world/world-travel.js"),map=read("js/world/world-map-nodes.js"),users=read("js/account/travelers.js"),css=read("css/components/interactive-day.css"),how=read("docs/HOW_TO.md");
 assert.match(modes,/battleSteps:250/);assert.match(modes,/DAILY_COUNTED_CAP/);assert.doesNotMatch(modes,/ΡΟΗ ΗΜΕΡΑΣ/);
 assert.match(travel,/Έχασες/);assert.match(travel,/returnCost/);assert.match(travel,/processEncounterQueue/);
 assert.match(map,/ΧΡΗΣΤΕΣ ΣΤΗΝ ΠΕΡΙΟΧΗ/);assert.ok(map.indexOf("ΜΑΓΑΖΙΑ")<map.indexOf("ΧΡΗΣΤΕΣ ΣΤΗΝ ΠΕΡΙΟΧΗ"));
 assert.match(users,/getTravelersAt/);assert.match(css,/pointer-events:none!important/);assert.match(css,/border:0!important/);
 assert.match(how,/Χθεσινές μάχες/);assert.match(how,/ξεκινούν αυτόματα μόλις τα συγχρονισμένα βήματα εξερεύνησης/);assert.doesNotMatch(how,/23:30/);assert.match(read("sw.js"),/20261224-map-sidequest-toggle-best-reward/);
});
