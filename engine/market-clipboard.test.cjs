'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {ring,staff,gameStaff}=require('./market-copy.cjs'),examples=require('./market-staves.cjs');
const page=fs.readFileSync('index.html','utf8');
const clipboard=vm.runInNewContext(page.slice(page.indexOf('function shopNormalize('),page.indexOf('function shopOfferFromText('))+
  fs.readFileSync('market-capture.js','utf8')+fs.readFileSync('market-clipboard.js','utf8')+'\nExileClipboard');
const catalog={bases:{'Gold Ring':'Ring','Sapphire Ring':'Ring',...Object.fromEntries(
  ['Striking','Sinister','Aegis','Dreaming','Long'].map(s=>[s+' Quarterstaff','Warstaff']))}};
const add=(list,txt)=>clipboard.add(list,txt,catalog);
test('clipboard: native game format, Windows line breaks and optional commerce note',()=>{
  const list=[];
  assert.equal(add(list,'\ufeff'+ring.replaceAll('\n','\r\n')).notes.length,0);
  assert.equal(list[0].base,'Gold Ring');
  assert.equal(list[0].labelPrice,'1,5 divine');
  assert.match(list[0].raw,/10% increased Rarity of Items found \(implicit\)/);
  assert.doesNotMatch(list[0].raw,/~b\/o|divine/);
  assert.match(add(list,ring).notes[0],/já está/);
  assert.match(add(list,ring.replace('1.5','2')).notes[0],/Preço atualizado/);
  assert.equal(list.length,1);assert.equal(list[0].labelPrice,'2 divine');
});
test('clipboard: one bad item cannot cancel other complete native candidates',()=>{
  const list=[];
  const more=ring.replace('Dawn Band','Dawn Loop').replace('Gold Ring','Sapphire Ring');
  const {notes}=add(list,[ring,'Rarity: Rare\nUnfinished',more].join('\n'));
  assert.equal(notes.length,1);
  assert.deepEqual(list.map(x=>x.name),['Dawn Band','Dawn Loop']);
  assert.equal(add(list,ring.replace('+30 to maximum Mana','+32 to maximum Mana')).added.length,1);
  assert.match(add(list,'https://www.pathofexile.com/trade2/search/poe2/Test/123').notes[0],/Copiar item/);
  assert.equal(list.length,3);
});
test('clipboard: PoB text stays in native form, including conditional and rune flags',()=>{
  const list=[],raw=require('./market-native.test.cjs').staff;
  assert.equal(add(list,raw).notes.length,0);
  assert.equal(list[0].raw,raw);
  const magic='Rarity: Magic\nSparkling Gold Ring of the Fox\nQuality: 0\nImplicits: 0\n+12 to Dexterity';
  assert.equal(add(list,magic).added[0].base,'Gold Ring');
  const unique='Rarity: Unique\nDream Fragments\nSapphire Ring\nImplicits: 0\nCannot be Frozen';
  assert.equal(add(list,unique).added[0].name,'Dream Fragments');
});
test('clipboard: reject partial names, incomplete or oversized candidates, do not drop unknown modifiers',()=>{
  const list=[];
  for(const s of [' ', 'X'.repeat(16001),'Rarity: Rare\nGold Ring','<script>1</script>',
    ring.split('10%')[0],ring+'\nUnidentified',ring.replace('Gold Ring','Missing Base'),ring+'\u0007']){
    try{add(list,s)}catch(e){assert.equal(s,' ')}
    assert.equal(list.length,0);
  }
  assert.match(add(list,ring.replace('+30 to maximum Mana','Unknown modifier to audit')).added[0].raw,/Unknown modifier/);
  for(let i=0;i<7;i++)add(list,ring.replace('Dawn','Dawn '+i));
  assert.match(add(list,ring).notes[0],/Lista cheia/);
  assert.equal(list.length,8);
  assert.throws(()=>add([],Array(9).fill(ring).join('\n')));
});
test('clipboard: three PT-BR listings plus mixed English idol and rune',()=>{
  const list=[];
  for(const text of [...examples,staff])assert.equal(add(list,text.replace('todos os','to dos os').replace('classificação','classi ficação')).notes.length,0);
  assert.deepEqual(list.map(x=>x.base),['Sinister','Aegis','Striking','Dreaming'].map(s=>s+' Quarterstaff'));
  const x=list.at(-1);
  assert.match(x.raw,/Rune: Perfect Storm Rune/);
  assert.match(x.raw,/Rune: Idol of the Sycophant/);
  assert.match(x.raw,/-20% to all Elemental Resistances/);
  assert.equal(x.raw.match(/\{rune\}/g).length,6);
  assert.equal(x.labelPrice,'350 divine');
  assert.equal(add([],staff.replace('Bonded: -20% to Chaos Resistance','')).added.length,0);
});

test('clipboard: native English quarterstaff keeps the implicit and sockets, ignores standalone Trade note',()=>{
  const list=[];
  assert.equal(add(list,gameStaff).notes.length,0);
  const item=list[0];
  assert.equal(item.base,'Dreaming Quarterstaff');
  assert.equal(item.raw.match(/\(rune\)/g).length,6);
  assert.doesNotMatch(item.raw,/^Quarterstaff$/m);
  const affix=add([],gameStaff.replace('+29 to Dexterity','Quarterstaff')).added[0];
  assert.match(affix.raw,/^Quarterstaff$/m);
  assert.match(item.raw,/50% increased Broken Stance Magnitude \(implicit\)/);
  assert.match(item.raw,/\+5 to Level of all Melee Skills/);
  assert.equal(item.labelPrice,'350 divine');
  assert.doesNotMatch(item.raw,/Note|divine/);
  assert.match(add(list,gameStaff.split('Note:')[0]).notes[0],/já está/);
  assert.equal(list.length,1);
});

test('clipboard: eight-item limit, safe rejection and price update when full',()=>{
  const list=[];
  const batch=Array.from({length:8},(_,i)=>ring.replace('Dawn Band','Ring '+i));
  assert.equal(add(list,batch.join('\n')).added.length,8);
  assert.match(add(list,ring).notes[0],/Lista cheia/);
  assert.equal(add(list,batch[0].replace('1.5 divine','4 divine')).priceUpdated,true);
  assert.equal(list[0].labelPrice,'4 divine');
  assert.equal(list.length,8);
  assert.throws(()=>add(list,batch.concat(ring).join('\n')),/oito/);
  assert.equal(list.length,8);
  assert.match(add([],ring+'\nhttps://example.com').notes[0],/endereços externos/);
});
