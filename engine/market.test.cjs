'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const M=require('../market-core.js');
const {filters,provider}=require('./listings.cjs');
const {economy,readJSON,quotes,seconds}=require('./economy.cjs');
const {valid}=require('./handler.cjs');
const {xml}=require('./market-native.test.cjs');
const now=Date.parse('2026-01-01T00:00:00Z');
const stamp=new Date(now).toISOString();
const league='Test League';
const fx={league,checkedAt:stamp,primary:'divine',rates:{divine:1,exalted:.01,chaos:.05}};
const testHost='https://example.invalid';
const env={EXILE_LISTINGS_GRANT:'example-only',EXILE_LISTINGS_ORIGIN:testHost};
const q={slot:'Ring 1',category:'accessory.ring',currency:'divine',maxLevel:80,cap:2,league,weights:[],treeVersion:'1_0'};
const item={name:'Dawn Band',baseType:'Gold Ring',rarity:'RARE',itemLevel:80,quality:0,requirements:{level:30},sockets:0,augments:[],
  corrupted:false,mirrored:false,complete:true,mods:[{kind:'implicit',lines:['10% increased Rarity of Items found']},
    {kind:'explicit',lines:['Adds 9 to 23 Lightning Damage to Attacks','+30 to maximum Mana']}]};
const offer={id:'test-only',observedAt:stamp,slot:q.slot,category:q.category,available:true,item,price:{amount:'1,25',currency:'divine'},url:testHost+'/offers/sample'};
const feed={schema:'exilelab/listings/1',realm:'poe2',league,treeVersion:'1_0',listings:[offer]};
const json=(value,headers={})=>new Response(JSON.stringify(value),{headers:{'content-type':'application/json',...headers}});
const run=rows=>M.normalizeFeed({...feed,listings:rows},q,fx,testHost,now);
test('preços com vírgula e ponto, sem milhares ou valores inválidos',()=>{
  for(const x of ['1.25','1,25',1.25])assert.equal(M.amount(x),1.25);
  for(const x of ['1.234,56','0','',-2,'1e9','Infinity',null,NaN,{},[1]])assert.throws(()=>M.amount(x));
});
test('câmbio exige moeda, liga e horário e preserva moeda idêntica',()=>{
  const p={amount:200,currency:'exalted'};
  assert.equal(M.converted(p,'divine',fx,league,now),2);
  assert.equal(M.converted(p,'chaos',fx,league,now),40);
  assert.equal(M.converted(p,'exalted',null,league,now),200);
  assert.throws(()=>M.converted(p,'divine',fx,'Outra',now));
  assert.throws(()=>M.converted(p,'divine',fx,league,now+3600001));
  assert.throws(()=>M.converted(p,'divine',{...fx,rates:{}},league,now));
});
test('registros incompletos não provocam consultas de câmbio',()=>{
  assert.equal(M.needsRates({...feed,listings:[null,offer,{}]},'divine'),false);
  assert.equal(M.needsRates({...feed,listings:[null,offer,{}]},'chaos'),true);
  assert.equal(M.needsRates({...feed,listings:Array(41).fill(offer)},'chaos'),false);
});
test('arquivos grandes ficam limitados à build, sem leitura integral',async()=>{
  const input=JSON.stringify({schema:'exilelab/0.1',state:{actual:{source:'PoB2',notes:'} " \\\\ {',originalXML:xml}}});
  const file={size:150000000,slice:(a,b)=>{assert.equal(b,4000000);return new Blob([input.slice(0,-2)])}};
  assert.deepEqual(await M.readBuildFile(file),{input:xml,xmlOnly:true});
  await assert.rejects(M.readBuildFile({...file,slice:()=>new Blob([input.slice(0,100)])}));
  assert.equal((await M.readBuildFile(new Blob([input]))).xmlOnly,false);
});
test('grupo básico cede à sugestão, sem fixar nome, posição ou arma',()=>{
  const group=(name,extra={})=>({attributes:extra,gems:[{nameSpec:name,gemId:name,level:'12',quality:'20'}]});
  const catalog={gems:{A:{tags:'attack'},B:{tags:'attack strike melee lightning'},C:{tags:'spell'},D:{tags:'attack strike'}}};
  const b={character:{mainSocketGroup:1},skills:[group('A',{source:'Default Attack'}),group('C'),group('D',{enabled:'false'}),group('B'),group('E',{set1:'false'})]};
  assert.equal(M.profile(b,catalog).pick.id,4);
  b.character.mainSocketGroup='2';assert.equal(M.profile(b,catalog).pick.name,'C');
  b.skills[1].gems[0].enabled='false';assert.equal(M.profile(b,catalog).pick.name,'B');
  assert.equal(M.profile(b,catalog).live.length,2);
});
test('filtros por mecânica não aplicam ataque local a uma magia pura',()=>{
  assert.deepEqual(M.hints({tags:['spell']},[{id:'1',weight:1,value:1,label:'Attack Speed'}],{},'damage'),[]);
});
test('afixos híbridos conservam duas linhas e o implícito separado',()=>{
  const e=M.encodeItem(item);
  assert.deepEqual(e.expected.counts,{implicit:1,explicit:2,rune:0,enchant:0});
  assert.match(e.raw,/Implicits: 1\n\{implicit\}10%/);
  assert.equal(e.raw,require('./market-native.test.cjs').ring);
});
test('núcleo, efeito vinculado, corrupção e qualidade preservados sem inferência',()=>{
  const e=M.encodeItem({...item,quality:20,sockets:2,corrupted:true,augments:['Soul Core of Citaqualotl'],
    mods:[...item.mods,{kind:'rune',lines:['40% increased Elemental Damage with Attacks','Bonded: 30% increased Magnitude of Shock you inflict']}]});
  assert.match(e.raw,/Sockets: S S\nRune: Soul Core/);
  assert.match(e.raw,/Implicits: 3/);assert.match(e.raw,/Corrupted$/);
  assert.equal(e.expected.counts.rune,2);
  assert.throws(()=>M.encodeItem({...item,mods:[{kind:'explicit',lines:['Bonded: test']}]}));
  assert.throws(()=>M.encodeItem({...item,complete:false}));
  assert.throws(()=>M.encodeItem({...item,mods:[{kind:'explicit',lines:['Quality: 90']}]}));
});
test('permite bases novas e recusa propriedades inconsistentes',()=>{
  assert.match(M.encodeItem({...item,baseType:'Future Ring'}).raw,/Future Ring/);
  for(const patch of [{quality:null},{sockets:-1},{name:'one\ntwo'},{rarity:'UNKNOWN'},{itemLevel:0},{augments:['unknown']}])assert.throws(()=>M.encodeItem({...item,...patch}));
});
test('link compatível distingue anúncio, pesquisa e destino estranho',()=>{
  const root='https://www.pathofexile.com/trade2/search/poe2/Test%20League/hash';
  assert.match(M.offerLink(root,league).linkLabel,/pesquisa/);
  assert.match(M.offerLink(offer.url,league,testHost).linkLabel,/oferta/);
  for(const bad of ['javascript:alert(1)',root+'?key=a',root.replace('www.','evil.'),root.replace('Test','HC'),offer.url])assert.throws(()=>M.offerLink(bad,league));
});
test('erros parciais, duplicata, preço acima do teto, idade do anúncio e nível',()=>{
  const rows=[offer,offer,{...offer,id:'over',price:{amount:201,currency:'exalted'}},{...offer,id:'old',observedAt:'2020-01-01T00:00:00Z'},
    {...offer,id:'foreign',slot:'Helmet'},{...offer,id:'lvl',item:{...item,requirements:{level:81}}},{...offer,id:'ok',price:{amount:200,currency:'exalted'}}];
  const r=run(rows);assert.equal(r.accepted.length,2);assert.equal(r.accepted[1].cost,2);assert.equal(r.rejected.length,5);
});
test('exige horário com fuso e descarta dados alheios ao contrato',()=>{
  const batch=run([{...offer,observedAt:'2026-01-01'}, {...offer,price:{...offer.price,account:'private'},
    item:{...item,requirements:{level:30,token:'private'}}}]);
  assert.equal(batch.rejected.length,1);assert.equal(batch.accepted.length,1);
  assert.ok(!JSON.stringify(batch).includes('private'));
});
test('recusa versão, liga, jogo e lote inválidos',()=>{
  for(const p of [{treeVersion:'0_5'},{league:'HC'},{realm:'poe1'},{listings:Array(41).fill(offer)}])
    assert.throws(()=>M.normalizeFeed({...feed,...p},q,fx,testHost,now));
});
test('separa DPS e preço e exclui perdas de requisitos antes de ordenar',()=>{
  const base={CombinedDPS:100,EnergyShield:3000,ManaUnreserved:100,SpiritUnreserved:5};
  const row=(cost,dps,patch={},extra={})=>({market:{baseline:base,level:80},item:{cost},c:{output:{...base,CombinedDPS:dps,...patch},...extra}});
  const rows=[row(2,130),row(.5,120),row(.1,999,{}, {issues:['Gema inativa']}),row(1,400,{SpiritUnreserved:-1}),row(.1,500,{ManaCost:101}),row(1,600,{}, {unsupported:['mod']})];
  assert.equal(M.rank(rows,'damage')[0].item.cost,2);
  assert.equal(M.rank(rows,'value')[0].item.cost,.5);
  assert.equal(M.rank(rows,'value').filter(r=>r.impact===null).length,4);
  assert.equal(M.score(base,{...base,WeaponDPS:100000,TotalDPS:100000},'damage'),0);
});
test('impede recomendação quando a importação do PoB muda a contagem dos afixos',()=>{
  const e=M.encodeItem(item),o={CombinedDPS:123};
  const c={baseName:e.base,output:o,...e.expected,lines:{...e.expected.counts,explicit:1}};
  assert.equal(M.inspect(e,c,{baseline:o,level:80}).length,1);
  c.lines.explicit=2;assert.deepEqual(M.inspect(e,c,{baseline:o,level:80}),[]);
});
test('não encaminha XML, chaves, cookies ou URL ao provedor',async()=>{
  let calls=0;
  const adapter=provider(env,async(url,init)=>{
    calls++;assert.equal(url,testHost+'/v1/listings/search');assert.equal(init.redirect,'error');
    assert.ok(!init.body.includes('private'));assert.ok(!init.headers.cookie);
    return json(feed);
  },()=>now);
  const body={...q,xml:'private',url:'private',session:'private'};
  const [a,b]=await Promise.all([adapter.request(body),adapter.request(body)]);
  assert.equal(calls,1);assert.deepEqual(a,b);assert.equal(a.accepted.length,1);
  await assert.rejects(adapter.request(q),e=>e.status===429);
  assert.throws(()=>filters({...q,weights:[{id:'anything',weight:1}]}));
});
test('recurso inativo por padrão e sem intermediário para o site de trade',async()=>{
  for(const e of [{},{EXILE_LISTINGS_ORIGIN:testHost},{...env,EXILE_LISTINGS_ORIGIN:'https://www.pathofexile.com'}]){
    const p=provider(e,()=>assert.fail());assert.equal(p.active,false);await assert.rejects(p.request(q),x=>x.status===503);
  }
});
test('preços usam rotas econômicas fixas, ETag e coalescência por liga',async()=>{
  let calls=0,t=now;
  const quote=economy(async(url,init)=>{
    calls++;assert.ok(url.startsWith('https://poe.ninja/poe2/api/economy/'));
    if(init.headers['if-none-match']==='v1')return new Response(null,{status:304});
    return json(url.endsWith('/leagues')?[{id:league}]:url.includes('exchange')?
      {core:{primary:'divine'},lines:[{id:'exalted',primaryValue:.01}]}:
      {lines:[{name:'Sample',baseType:'Gold Ring',listingCount:4,primaryValue:1,account:'private'}]},
      {etag:'v1','cache-control':'max-age=300'});
  },()=>t);
  const query=()=>quote(league,'UniqueAccessories');
  const [a,b]=await Promise.all([query(),query()]);
  assert.deepEqual(a,b);assert.equal(calls,3);assert.equal(a.rates.exalted,.01);assert.ok(!JSON.stringify(a).includes('private'));
  t+=299000;await query();assert.equal(calls,3);t+=2000;await query();assert.equal(calls,6);
  await assert.rejects(quote('Unknown','UniqueWeapons'));await assert.rejects(quote(league,'character'));assert.equal(calls,6);
});
test('respeita 429 e Retry-After sem tentar de novo',async()=>{
  let calls=0;
  const e=economy(async()=>{calls++;return new Response('',{status:429,headers:{'Retry-After':'31'}})},()=>now);
  await assert.rejects(e(),x=>x.retry===31);await assert.rejects(e(),x=>x.status===429);
  assert.equal(calls,1);assert.equal(seconds(new Date(now+21000).toUTCString(),now),21);
});
test('trata HTML, JSON corrompido, resposta grande e ausência de moeda',async()=>{
  await assert.rejects(readJSON(new Response('<html>')));
  await assert.rejects(readJSON(json({x:'size'}),3));
  await assert.rejects(readJSON(new Response('{',{headers:{'content-type':'application/json'}})));
  assert.throws(()=>quotes({lines:[]}));
});
test('o motor recusa lotes misturados, payload inválido e variantes sem identificação',()=>{
  const m={slot:q.slot,audit:true,models:[{name:'Andvarius',baseType:'Gold Ring'}]};
  const sim=market=>valid({xml,group:1,detail:'compact',market});
  assert.equal(sim(m).market.models.length,1);
  for(const p of [{models:[{}]},{models:[...Array(9).fill(m.models[0])]},{items:['Rarity: RARE']},{audit:false},{slot:'any'}])assert.throws(()=>sim({...m,...p}));
});

test('DPS projetado mantém o déficit de nível separado dos atributos virtuais',()=>{
  for(const [missing,level,expect] of [[{level:1},80,'falta 1 nível'],[{level:2,Str:20},81,'+20 de Força'],[{level:0,Dex:5,Int:17},79,'+17 de Inteligência']]){
    const r=M.projection({projection:{missing,level,output:{CombinedDPS:12345}}},{baseline:{CombinedDPS:10000}});
    assert.ok(r.gaps.includes(expect));assert.match(r.dps,/23,45%/);
  }
  assert.equal(M.projection({},{}),null);
  assert.equal(M.projection({projection:{missing:{Dex:10}}},{baseline:{CombinedDPS:100}}).dps,'');
});
