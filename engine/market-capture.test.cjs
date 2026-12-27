const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const page=fs.readFileSync('index.html','utf8');
const parse=vm.runInNewContext(page.slice(page.indexOf('function shopNormalize('),page.indexOf('function shopOfferFromText('))+
  fs.readFileSync('market-capture.js','utf8')+'\nreadMarketCapture');
const fixture=`Teste Solar
Cajado dos Sonhos
Bastão
Danos físicos: 97-131
Dano Elemental: . 3-90
Chance de acerto crítico: 0,00%
Ataques por segundo: 1,69
Nível do item: 80
Requisitos: Nível 78, 127 de Destreza, 50 de Inteligência
Adiciona de 26 a 32 de dano de fogo.
Ligado: aumento de 60% na magnitude da ignigao
Aumento de 50% na magnitude da postura quebrada
P2 Adiciona de 96 a 156 de dano de fogo.
P3 Aumento de 97% no dano elemental com ataques.
PS Adiciona de 3 a 90 de dano elétrico.
$3 Aumento de 21% na velocidade de ataque
$2 +4 para o nível de todas as habilidades de combate corpo a corpo
$3 Sanguessugas representam 7,77% do dano físico em vida.
~b/o 3 Divino
DPS: 571.22`;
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
