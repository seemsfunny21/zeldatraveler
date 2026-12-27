const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');

test('Items show owned consumables first with quantities and help, rest below',()=>{
  const js=read('js/inventory/quests-inventory.js');
  const css=read('css/theme/style-01-system.css');
  const how=read('docs/HOW_TO.md');
  assert.match(js,/ΑΝΑΛΩΣΙΜΑ/);
  assert.match(js,/ΥΠΟΛΟΙΠΑ ΑΝΤΙΚΕΙΜΕΝΑ/);
  assert.ok(js.indexOf('ΑΝΑΛΩΣΙΜΑ')<js.indexOf('ΥΠΟΛΟΙΠΑ ΑΝΤΙΚΕΙΜΕΝΑ'));
  assert.match(js,/const consumables=allItems\.filter\(item=>isConsumable\(item\)&&inventoryItemUnlocked\(item\)\)/);
  assert.match(js,/const rest=allItems\.filter\(item=>!consumables\.includes\(item\)\)/);
  assert.match(js,/Βέλη ×/);
  assert.match(js,/Μαγεία /);
  assert.match(js,/label:"Βόμβες",quantity:"×"/);
  assert.match(js,/label:"Άδειο μπουκάλι",quantity:"×1 μπουκάλι",help:"Έτοιμο για φίλτρο ή νεράιδα"/);
  assert.match(js,/"red-potion":"Γεμίζει τις καρδιές"/);
  assert.match(js,/inventory-item-help/);
  assert.match(css,/\.inventory-section-title/);
  assert.match(css,/\.inventory-consumables-summary/);
  assert.match(how,/εμφανίζονται πρώτα τα \*\*ΑΝΑΛΩΣΙΜΑ\*\*/);
  assert.match(how,/σκούρο καφέ φόντο με χρυσό περίγραμμα style01/);
});

test('Items consumables and remaining sections use dark style01 backgrounds, never pale',()=>{
  const css=read('css/theme/style-01-system.css');
  const block=css.slice(css.indexOf('/* Items: consumables first'));
  assert.match(block,/#tab-items \.unlocked-strip\{[^}]*background:var\(--style-01-background-deep\)!important/);
  assert.match(block,/#tab-items \.inventory-consumables,\s*#tab-items \.inventory-rest\{[^}]*background:var\(--style-01-background\)!important/);
  assert.match(block,/#tab-items \.inventory-section-title\{[^}]*color:#f0d17b!important/);
  assert.match(block,/#tab-items \.inventory-consumables-summary span\{[^}]*background:rgba\(24,15,8,\.72\)!important/);
  assert.doesNotMatch(block,/background:rgba\(255,243,212/);
  assert.doesNotMatch(block,/color:#5d4215!important;font-size:var\(--zt-ui-title\)/);
});

test('items style01 background cache and health version',()=>{
  assert.match(read('sw.js'),/CACHE_VERSION = '20261227-items-style01-bg'/);
  assert.match(read('supabase/functions/zelda-account/index.ts'),/20261227-items-style01-bg/);
  assert.doesNotMatch(read('index.html'),/20261227-items-consumables-first/);
});
