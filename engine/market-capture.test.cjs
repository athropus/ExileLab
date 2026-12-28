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

const [sinister,aegis,striking]=require('./market-staves.cjs');
test('three PT-BR mobile Trade variants: quality by DPS, no duplicated lightning',()=>{
  for(const [text,base,roll] of [[sinister,'Sinister','2 to 74'],[aegis,'Aegis','1 to 268'],[striking,'Striking','10 to 280']]){
    const result=parse(text);
    assert.equal(result.price,'1 divino');
    assert.equal(result.estimatedQuality,20);
    assert.ok(result.raw.includes(base+' Quarterstaff'));
    assert.equal(result.raw.match(/Lightning Damage/gi).length,1);
    assert.ok(result.raw.includes('Adds '+roll+' Lightning Damage'));
  }
  assert.match(parse(sinister).raw,/\+16% to Critical Damage Bonus/);
  assert.match(parse(aegis).raw,/Implicits: 1\n\{implicit\}\+13% to Block chance/);
  assert.match(parse(aegis).raw,/\+161 to Accuracy Rating/);
  const {raw}=parse(striking);
  assert.match(raw,/Sockets: S S\nRune: Saqawal's Rune of the Sky\nRune: Farrul's Rune of the Hunt/);
  assert.match(raw,/Implicits: 5/);
  assert.equal(raw.match(/Bonded:/g).length,2);
  assert.match(raw,/\{implicit\}17% increased Melee Strike Range/);
  assert.match(raw,/\+4 to Level of all Melee Skills/);
  assert.match(raw,/Sanctified$/);
});
test('recognise OCR formatting, wrapped affixes and exact quality',()=>{
  assert.equal(parse(aegis.toUpperCase().replace('BASTÃO AEGIS','BASTAOAEGIS').replace('CLASSIFICAÇÃO','CLASSIFICAGAO')
    .replace('NÍVEL DO ITEM :','NIVELDOITEM').replace('DE COMBATE CORPO','DE COMBATE\nCORPO')).raw.toLowerCase(),parse(aegis).raw.toLowerCase());
  assert.equal(parse(sinister.replace('P5 Aumento','Ps Aumento').replace('ataques.','ataques. |')
    .replace('Bastão Sinistro','Bastão Sinistro\nPBBD — S—— OO')).raw,parse(sinister).raw);
  assert.match(parse(sinister.replace('Danos físicos','Qualidade: +0%\nDanos físicos')).raw,/Quality: 0/);
  assert.equal(parse(sinister.replace('~b/o 1 Divino','Preço de venda:\n1 × Orbe Divino')).price,'1 divino');
});
test('inconsistent totals, missing bonded line, guessed seventh mod or two cards need review',()=>{
  for(const text of [sinister.replace('2-74','2-79'),sinister.replace('1,55','1,85'),
    sinister.replace('136-227','236-227'),sinister.replace('13,00','1,00'),
    striking.replace(/Vinculado: \+1.*\n/,''),aegis.replace('Bastão Aegis','Bastão desconhecido'),
    aegis.replace('+161 para a classificação de precisão','+25 para Força'),aegis+'\n'+sinister])
    assert.throws(()=>parse(text));
});
test('three independent drafts, limited batch and native audit metadata',()=>{
  const split=vm.runInNewContext(fs.readFileSync('market-capture.js','utf8')+'\nmarketCaptureBatch');
  const batch=[sinister,aegis,striking].join('\n=== EXILELAB ===\n');
  const cards=split(batch);
  assert.equal(cards.length,3);
  assert.throws(()=>split(batch+'\n=== EXILELAB ===\n'+aegis));
  assert.throws(()=>split('x'.repeat(6001)));
  const expected=parse(cards[2]).expected;
  assert.equal(expected.sanctified,true);
  assert.equal(expected.counts.rune,4);assert.equal(expected.counts.explicit,7);
  assert.equal(expected.requirements.Dex,127);assert.equal(expected.requirements.Int,50);
  assert.equal(parse(cards[0]).expected.requirements.Dex,104);
});
