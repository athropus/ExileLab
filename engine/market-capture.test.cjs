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
