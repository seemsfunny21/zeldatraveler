const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const root=path.join(__dirname,'..');const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const book=read('story/a_link_to_the_past.txt');
function section(id){const parts=book.split(/^Ενότητα (\d+\.\d+):.*$/m);for(let i=1;i<parts.length;i+=2){if(parts[i]===id)return parts[i+1];}return '';}
test('story batch2: one consistent name glossary across all 71 sections',()=>{
  for(const minority of ['Ζέλντα','Άγκαχνιμ','ΑΓΚΑΧΝΙΜ','Χαϊρούλ','ΧΑΪΡΟΥΛ','Γκάνον','ΓΚΑΝΟΝ','Σαχασράλα','Χάιρουλ','Χέλμασαουρ','Άργκους','Μόθουλα']){
    assert.ok(!book.includes(minority),'minority spelling remains: '+minority);
  }
  assert.equal((book.match(/^Ενότητα \d+\.\d+:/gm)||[]).length,71);
});
test('story batch2: 5.3 is a novel scene, tablets as promise not walkthrough',()=>{
  const s=section('5.3').split('ΕΠΙΛΟΓΕΣ')[0];
  assert.match(s,/Μενταγιόν Bombos/);assert.match(s,/Ether/);
  assert.match(s,/γεφύρι δυτικά του Πύργου της Χέρας/);
  assert.doesNotMatch(s,/προαιρετικ|θα έπρεπε να χρησιμοποιήσει|αναζήτησή τους παρέμενε/);
  assert.ok(s.split(/\s+/).filter(Boolean).length>=300,'5.3 fully developed scene');
});
test('story batch2: old man mirror and flute boy continuity scenes',()=>{
  assert.match(section('4.1'),/Μαγικό Κάτοπτρο\. Δείχνει τον δρόμο πίσω/);
  assert.match(section('7.1'),/το αγόρι που έπαιζε κάποτε τη φλογέρα είχε μεταμορφωθεί σε ένα από τα παράξενα δέντρα/);
  assert.doesNotMatch(section('7.1').split('ΕΠΙΛΟΓΕΣ')[0],/εκκρεμότητες|προαιρετική αναζήτηση/);
});
test('story dedupe: no repeated narrative sentence or paragraph across 71 sections',()=>{
  const narrative=book.split('ΕΠΙΛΟΓΕΣ ΓΙΑ ΤΟΝ ΛΙΝΚ:').map((part,i)=>i===0?part:part.replace(/^[\s\S]*?-{10,}/,'')).join('\n');
  const normalize=s=>s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
  const sentences=new Map();
  for(const sentence of narrative.split(/(?<=[.!?…])\s+/)){
    const key=normalize(sentence);
    if(key.split(' ').length<7)continue;
    assert.ok(!sentences.has(key),'repeated narrative sentence: '+sentence.slice(0,120));
    sentences.set(key,true);
  }
});
