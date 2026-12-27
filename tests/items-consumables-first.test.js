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
});

test('consumables-first cache and health version',()=>{
  assert.match(read('sw.js'),/CACHE_VERSION = '20261227-items-consumables-first'/);
  assert.match(read('supabase/functions/zelda-account/index.ts'),/20261227-items-consumables-first/);
  assert.doesNotMatch(read('index.html'),/20261227-remove-reading-large-default/);
});
