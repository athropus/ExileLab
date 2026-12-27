const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const page=fs.readFileSync('index.html','utf8');
const parse=vm.runInNewContext(page.slice(page.indexOf('function shopNormalize('),page.indexOf('function shopOfferFromText('))+
  fs.readFileSync('market-capture.js','utf8')+'\nreadMarketCapture');
const fixture=require('./market-print.cjs');
test('Portuguese staff, rune pair, OCR errors and price',()=>{
  const {raw,price}=parse(fixture);
  assert.match(raw,/Quality: 20/);assert.equal(price,'3 divino');
  assert.equal(raw.match(/Greater Desert Rune/g).length,2);
  assert.match(raw,/Leeches 7.77%/);assert.match(raw,/\+4 to Level of all Melee Skills/);
  assert.match(parse(fixture.split('DPS:')[0]).raw,/Quality: 0/);
});
test('reject incomplete, ambiguous or unknown item',()=>{
  for(const s of [fixture+fixture,fixture.replace('21%','?'),fixture.replace('26 a','25 a'),fixture.replace('P2','incerto')])
    assert.throws(()=>parse(s));
});
test('hybrid affix, corruption, perfect iron runes and conditional ice',()=>{
 const s=require('./market-ice.cjs');
 for(const text of [s,s.replace('+ P8','P3 + P8').replace('SA','S4')]){
   const {raw,ice,price}=parse(text);
   assert.equal(ice,18);assert.equal(price,'200 divino');
   assert.equal(raw.match(/Perfect Iron Rune/g).length,3);
   for(const x of ['166% increased Physical Damage','+17 to Accuracy Rating','17% increased Attack Speed','Leeches 7.78% of Physical Damage as Mana','Corrupted'])assert.ok(raw.includes(x),x);
 }
 assert.throws(()=>parse(s.replace(/S1 Acione.*/,'') ));
});
