const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const root=__dirname+"/..";
const read=path=>fs.readFileSync(root+"/"+path,"utf8");
test("Travelers directory uses one outer frame and a single top-right close control",()=>{
 const html=read("index.html"),css=read("css/theme/style-01-system.css");
 const block=html.slice(html.indexOf('id="ztSettingsTravelersDialog"'),html.indexOf('id="ztSettingsBattleHistoryDialog"'));
 assert.ok(block.includes('class="zt-settings-dialog-close" data-settings-close'));
 assert.ok(block.includes('id="travelersList"'));
 assert.ok(!block.includes("reader-settings-panel"));
 assert.ok(!block.includes("zt-settings-accordion"));
 assert.ok(!block.includes("ztTravelerProfileOverlay"));
 assert.match(css,/#ztSettingsTravelersDialog/);
 assert.match(css,/#ztSettingsTravelersDialog \.traveler-directory-heading h3\{text-align:center\}/);
 assert.ok(!block.includes("Παίκτες που έχουν ήδη ξεκινήσει την περιπέτειά τους στη Hyrule."));
});
test("traveler profile is a separate one-frame modal with horizontal battle-style columns",()=>{
 const html=read("index.html"),css=read("css/theme/style-01-system.css"),js=read("js/account/travelers.js");
 assert.ok(html.includes('id="ztTravelerProfileDialog"'));
 assert.ok(html.includes('id="travelerProfileClose"'));
 assert.ok(js.includes("profileDialog.showModal()"));
 assert.ok(js.includes("profileDialog.close()"));
 assert.match(css,/\.traveler-showcase\{display:grid;grid-template-columns:minmax\(0,\.82fr\) minmax\(0,1\.12fr\) minmax\(0,\.96fr\)/);
 assert.match(css,/\.traveler-profile-dialog\{width:min\(98vw,960px\)/);
 assert.doesNotMatch(js,/ztTravelerProfileOverlay/);
});
