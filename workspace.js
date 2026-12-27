/* ExileLab workspace v0.9. All imported character data stays in the browser.
 * The map is generated from the pinned PoB2 engine, not a reconstruction. */
(() => {
 'use strict';
 const COMMON=[41372,6715,116,29408], ROUTES={endgame:[64643,27176,62436,3215,59538,47976,14446,61403,17602,59799,30634,27686,56349],mana:[...COMMON,31888],shield:[...COMMON,3215]};
 const CI=[59538,47976,14446,61403,56349];
 const FALLBACK={41372:'Energy Shield / Mana Regeneration',6715:'Energy Shield / Mana Regeneration',116:'Insightfulness',29408:'Mana Cost Efficiency',31888:'Mana Cost Efficiency',3215:'Melding'};
 const color={allocated:'#C7A45C',route:'#8BB8D2',future:'#B5A4DF',normal:'#74777b',edge:'#303238'};
 let routeChoice='endgame', treePromise, treeData, graphInstance, dockDraft={slot:'Body Armour',url:'',text:'',price:'',currency:'divine',group:''},dockState=null,dockResult=null,dockError='',dockBusy=false;
 const plan=()=>ROUTES[routeChoice];
 const selectedBuild=()=>state[selected]||null;
 const planCompatible=b=>b?.character?.className==='Monk'&&b?.passives?.attributes?.treeVersion==='1_0';
 const idsOf=b=>new Set((b?.passives?.nodes||[]).map(Number));
 const num=v=>typeof v==='number'&&Number.isFinite(v);
 const fmtDelta=v=>num(v)?(v>0?'+':'')+fmt(v):'—';
 const currentStat=(b,k)=>fmt(stat(b,k));
 const getNode=id=>treeData?.byId.get(id);
 function nodeName(id){return getNode(id)?.name||FALLBACK[id]||'#'+id}
 function getTree(){
  if(!treePromise)treePromise=fetch('/tree-data.json',{cache:'force-cache'}).then(r=>{if(!r.ok)throw Error('Catálogo indisponível');return r.json()}).then(d=>{
   if(d.commit!==CALC_COMMIT||d.version!=='1_0'||!Array.isArray(d.nodes)||d.nodes.length<1000)throw Error('Catálogo incompatível com o motor PoB2.');
   d.byId=new Map(d.nodes.map(n=>[n.id,n]));
   for(const id of [...ROUTES.endgame,...ROUTES.mana,...ROUTES.shield,...CI])if(!d.byId.has(id))throw Error('Rota ausente no catálogo.');
   return treeData=d;
  }).catch(e=>{treePromise=null;throw e});
  return treePromise;
 }
 // Verify connectivity to the actual imported allocation. Do not assume a
 // recommendation is reachable after the player has changed their build.
 function validateRoute(data,allocated,route){
  const visited=new Set(allocated), steps=[];
  for(const id of route){
   const n=data.byId.get(id),done=visited.has(id);
   const connected=done||!!n?.links.some(x=>visited.has(x));
   steps.push({id,done,connected});if(connected)visited.add(id);
  }
  return steps;
 }
 // Imperial interface. The art catalogue contains public image paths only; no character or market data.
 let artPromise,artCatalog=null,routeResult=null,routeBusy=false,routeNotice='',routeBuild=null;
 const slots=[['Weapon 1','Arma','weapon','⚔'],['Helmet','Capacete','helmet','◇'],['Body Armour','Peitoral','body','▣'],['Gloves','Luvas','gloves','✥'],['Boots','Botas','boots','▧'],['Amulet','Amuleto','amulet','◈'],['Ring 1','Anel I','ring1','○'],['Ring 2','Anel II','ring2','○'],['Belt','Cinto','belt','═'],['Flask 1','Vida','life','◉'],['Flask 2','Mana','mana','◉'],['Charm 1','Charm I','charm1','✧'],['Charm 2','Charm II','charm2','✧'],['Charm 3','Charm III','charm3','✧'],['Weapon 2','Arma secundária','weapon2','⚔']];
 const targetSpecs={
  'Helmet':{name:'Energy Shield e resistências',mods:['Energy Shield local elevado','Intelligence, resistências e requisitos']},
  'Body Armour':{name:'Vile Robe',base:'Vile Robe',mods:['450–650 ES · transição até 1 Divine','800+ ES · meta durável, até 3 Divines','Intelligence, resistências e Spirit conforme necessidade']},
  'Gloves':{name:'Dano elemental',mods:['Cold / Lightning damage to attacks','Energy Shield e resistências']},
  'Boots':{name:'Energy Shield e velocidade',mods:['Movement Speed, Energy Shield','Resistências e Intelligence']},
  'Ring 1':{name:'Dano e mana',mods:['Dano elemental em ataques','Mana recovery / regen e resistências','Não perder a proteção contra congelamento sem alternativa']},
  'Belt':{name:'Resistências e mana',mods:['Resistências elementais e mana','Charm slots e sustain conforme o PoB2']}
 };
 function getArt(){if(!artPromise)artPromise=fetch('/item-art.json',{cache:'force-cache'}).then(r=>{if(!r.ok)throw Error('Catálogo indisponível');return r.json()}).then(d=>{if(!d.bases||!d.uniques||d.images!=='https://art.pobredux.com/poe2/')throw Error('Catálogo inválido');d.baseIndex=new Map(Object.entries(d.bases).map(([k,v])=>[k.toLowerCase(),[k,v]]));d.uniqueIndex=new Map(Object.entries(d.uniques).map(([k,v])=>[k.toLowerCase(),[k,v]]));d.sorted=[...d.baseIndex.values()].sort((a,b)=>b[0].length-a[0].length);return artCatalog=d}).catch(()=>{artPromise=null;return null});return artPromise}
 const splitItem=item=>String(item?.text||'').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 function artFor(item,spec){
  if(!artCatalog)return null;
  const rows=splitItem(item).filter(s=>!/^Item Class:/i.test(s)&&!/^[-–—]{3,}$/.test(s)),rarity=rows[0]?.match(/^Rarity:\s*(\w+)/i)?.[1]?.toUpperCase()||'',name=rows[0]?.startsWith('Rarity:')?rows[1]:rows[0];
  const get=(index,value)=>value?index.get(String(value).toLowerCase()):null;
  let hit=spec?.base?get(artCatalog.baseIndex,spec.base):null,kind=hit?'Base pretendida':'';
  if(!hit&&rarity==='UNIQUE'){hit=get(artCatalog.uniqueIndex,name);if(hit)kind='Arte do item único'}
  if(!hit&&item){
   const baseCandidate=rarity==='RARE'||rarity==='UNIQUE'?rows[2]:name;
   hit=get(artCatalog.baseIndex,baseCandidate);
   if(!hit&&rarity==='MAGIC'&&name){const lower=' '+name.toLowerCase()+' ';hit=artCatalog.sorted.find(([k])=>lower.includes(' '+k.toLowerCase()+' '))}
   if(!hit&&baseCandidate?.startsWith('Runeforged '))hit=get(artCatalog.baseIndex,baseCandidate.slice(11));
   if(hit)kind=rarity==='UNIQUE'?'Arte da base (único não identificado)':'Arte da base';
  }
  if(!hit||!/^Art\/2DItems\/[\w.\-/]+\.webp$/i.test(hit[1]))return null;
  return {name:hit[0],path:hit[1],kind,url:artCatalog.images+hit[1]};
 }
 function itemImg(art,label,glyph){return '<span class="i-item-art"><span class="i-glyph" aria-hidden="true">'+esc(glyph)+'</span>'+(art?'<img loading="eager" referrerpolicy="no-referrer" src="'+esc(art.url)+'" data-art-path="'+esc(art.path)+'" alt="'+esc(art.kind+': '+art.name)+'">':'')+'</span>'}
 function bindArt(root){for(const img of root.querySelectorAll('img[data-art-path]')){
   const fallback=()=>{if(!img.dataset.fallback){img.dataset.fallback='1';img.src='https://cdn.poe2db.tw/image/'+img.dataset.artPath}else{img.hidden=true;img.closest('.i-item-art')?.classList.add('i-art-unavailable')}};
   img.addEventListener('error',fallback);if(img.complete&&!img.naturalWidth)fallback();
  }}
 function inspectEquipment(item){
  const all=splitItem(item),rows=all.filter(s=>!/^Item Class:/i.test(s)),rarity=rows[0]?.match(/^Rarity:\s*(\w+)/i)?.[1]?.toUpperCase()||'',name=rarity?rows[1]:rows[0],named=['RARE','UNIQUE'].includes(rarity),base=named?rows[2]:name;
  const props=[],runes=[],flags=[],groups={runes:[],implicit:[],prefix:[],suffix:[],other:[]};let implicits=0,estimated=false;
  const names={'Item Level':'Nível do item','Quality':'Qualidade','LevelReq':'Nível exigido','Required Level':'Nível exigido','Energy Shield':'Escudo de energia','Armour':'Armadura','Evasion Rating':'Evasão','Runic Ward':'Proteção rúnica','Physical Damage':'Dano físico','Elemental Damage':'Dano elemental','Chaos Damage':'Dano de caos','Critical Hit Chance':'Chance crítica da arma','Attacks per Second':'Ataques/s','Weapon Range':'Alcance','Spirit':'Spirit','Block Chance':'Chance de bloqueio','Chance to Block':'Chance de bloqueio','Requires':'Requisitos','Requirements':'Requisitos','StrReq':'Força exigida','DexReq':'Destreza exigida','IntReq':'Inteligência exigida','Charges':'Cargas','Duration':'Duração','Sockets':'Encaixes','Level':'Nível','Limited to':'Limite'};
  const modText=s=>s.replace(/^Adds (.+?) to (.+?) (Physical|Fire|Cold|Lightning|Chaos) Damage$/i,(_,a,b,k)=>'Adiciona '+a+'–'+b+' de dano '+({physical:'físico',fire:'de fogo',cold:'de frio',lightning:'de raio',chaos:'de caos'})[k.toLowerCase()])
   .replace(/^([+\d.,]+)% increased Elemental Damage with Attacks$/i,'$1% de aumento do dano elemental com ataques')
   .replace(/^([+\d.,]+)% increased Attack Speed$/i,'$1% de aumento da velocidade de ataque')
   .replace(/^([+\d.,]+)% increased Spirit$/i,'$1% de aumento de Spirit')
   .replace(/^([+\d.,]+)% increased Physical Damage$/i,'$1% de aumento do dano físico')
   .replace(/^([+\d.,]+)% increased Critical Hit Chance$/i,'$1% de aumento da chance crítica')
   .replace(/^([+\d.,]+) to (Dexterity|Strength|Intelligence)$/i,(_,n,k)=>n+' de '+({dexterity:'destreza',strength:'força',intelligence:'inteligência'})[k.toLowerCase()])
   .replace(/^([+\d.,]+)% to (Fire|Cold|Lightning|Chaos) Resistance$/i,(_,n,k)=>n+'% de resistência '+({fire:'a fogo',cold:'a frio',lightning:'a raio',chaos:'a caos'})[k.toLowerCase()])
   .replace(/^([+\d.,]+) to maximum (Energy Shield|Life|Mana)$/i,(_,n,k)=>n+' de '+({'energy shield':'escudo de energia',life:'vida',mana:'mana'})[k.toLowerCase()]+' máximo')
   .replace(/^([+\d.,]+)% increased Energy Shield$/i,'$1% de aumento de escudo de energia')
   .replace(/^Leeches ([\d.,]+)% of Physical Damage as (Mana|Life)$/i,(_,n,k)=>'Rouba '+n+'% do dano físico como '+(k.toLowerCase()==='mana'?'mana':'vida'));
  function decode(s){
   const range=s.match(/\{range:([^}]+)\}/i),clean=s.replace(/\{[^}]*\}/g,'').trim();let display=clean,note='';
   const pairs=[...clean.matchAll(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g)];
   if(range&&pairs.length){const fractions=range[1].split(',').map(Number);
    if(fractions.length===pairs.length&&fractions.every(v=>Number.isFinite(v)&&v>=0&&v<=1)){
     let j=0;display=clean.replace(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g,(_,a,b)=>{const n=Number(a)+(Number(b)-Number(a))*fractions[j++];return Number.isInteger(Number(a))&&Number.isInteger(Number(b))?String(Math.round(n)):String(Math.round(n*100)/100).replace('.',',')});note='Faixa original: '+clean;estimated=true;
    }else note='Faixa original; valor exato não reconstruído.';
   }else if(pairs.length)note='Faixa original; valor exato não informado.';
   if(/\{variant(?::|})/i.test(s))note=(note?note+' · ':'')+'Modificador de variante; ativação não confirmada.';
   if(/\{crafted\}/i.test(s))note=(note?note+' · ':'')+'Fabricado';
   if(/\{desecrated\}/i.test(s))note=(note?note+' · ':'')+'Profanado';
   if(/\{fractured\}/i.test(s))note=(note?note+' · ':'')+'Fraturado';
   const bonded=/^Bonded:\s*/i.test(display);if(bonded)display='Vinculado: '+modText(display.replace(/^Bonded:\s*/i,''));else display=modText(display);
   return {display,note};
  }
  for(const s of rows.slice(rarity?(named?3:2):1)){
   if(/^[-–—]{3,}$/.test(s)||/^(?:Unique ID|Prefix|Suffix|Crafted|Selected Variant|Variant|Title):/i.test(s))continue;
   const imp=s.match(/^Implicits:\s*(\d+)/i);if(imp){implicits=Number(imp[1]);continue}
   const rune=s.match(/^Rune:\s*(.+)/i);if(rune){runes.push(rune[1]);continue}
   if(/^(Corrupted|Mirrored|Unidentified|Fractured|Split|Synthesised)$/i.test(s)){flags.push(({Corrupted:'Corrompido',Mirrored:'Espelhado',Unidentified:'Não identificado',Fractured:'Fraturado',Split:'Dividido',Synthesised:'Sintetizado'})[s]||s);continue}
   const p=s.match(/^([^:]+):\s*(.+)$/);if(p&&Object.hasOwn(names,p[1])){props.push([names[p[1]],p[1]==='Quality'&&!p[2].includes('%')?'+'+p[2].replace(/^\+/,'')+'%':p[1]==='Sockets'&&/^[S\s-]+$/i.test(p[2])?String((p[2].match(/S/gi)||[]).length):p[2]]);continue}
   const mod=decode(s);if(!mod.display)continue;
   const prefix=/\{prefix\}/i.test(s),suffix=/\{suffix\}/i.test(s),augment=/\{(?:rune|enchant)\}/i.test(s),implicit=/\{implicit\}/i.test(s);
   const group=augment?'runes':prefix?'prefix':suffix?'suffix':implicit||implicits>0?'implicit':'other';
   if(implicits>0&&!prefix&&!suffix)implicits--;
   groups[group].push(mod);
  }
  return {name,base,rarity,props,runes,flags,groups,estimated};
 }
 function equipmentSheet(item,art,slot){
  const d=inspectEquipment(item),rarities={RARE:'Raro',UNIQUE:'Único',MAGIC:'Mágico',NORMAL:'Normal',RELIC:'Relíquia'};
  const section=(title,list,cls)=>list.length?'<section class="gear-section '+cls+'"><h4>'+title+'</h4><ul>'+list.map(x=>'<li><span>'+esc(x.display)+'</span>'+(x.note?'<small>'+esc(x.note)+'</small>':'')+'</li>').join('')+'</ul></section>':'';
  const runes=d.runes.length?'<section class="gear-section gear-sockets"><h4>Runas equipadas</h4><div class="gear-rune-list">'+d.runes.map(x=>'<div><span aria-hidden="true">◇</span>'+esc(x)+'</div>').join('')+'</div></section>':'';
  return '<div class="gear-inspector"><div class="gear-hero">'+itemImg(art,d.name||'',slots.find(s=>s[0]===slot)?.[3]||'◇')+'<div class="gear-identity"><span class="gear-rarity '+esc(d.rarity.toLowerCase())+'">'+esc(rarities[d.rarity]||d.rarity||'Equipamento')+'</span><h3>'+esc(art?.kind==='Arte do item único'?art.name:d.base||art?.name||'Base não informada')+'</h3>'+(d.flags.length?'<div class="gear-flags">'+d.flags.map(x=>'<span>'+esc(x)+'</span>').join('')+'</div>':'')+'</div></div>'+
   (d.props.length?'<section class="gear-section"><h4>Propriedades e requisitos</h4><div class="gear-properties">'+d.props.map(([k,v])=>'<div><small>'+esc(k)+'</small><b>'+esc(v)+'</b></div>').join('')+'</div></section>':'')+
   runes+section('Efeitos de runas e encantamentos',d.groups.runes,'gear-rune-effects')+section('Modificadores implícitos',d.groups.implicit,'gear-implicit')+section('Prefixos',d.groups.prefix,'gear-prefix')+section('Sufixos',d.groups.suffix,'gear-suffix')+section('Outros modificadores',d.groups.other,'gear-other')+
   (d.estimated?'<p class="gear-footnote">Valores reconstruídos das faixas do PoB2 são estimativas de apresentação; o motor original permanece inalterado. A faixa original aparece abaixo de cada valor.</p>':'')+
   '<details class="gear-technical"><summary>Dados técnicos do PoB2</summary><pre>'+esc(splitItem(item).filter(s=>!/^Unique ID:/i.test(s)).join('\n'))+'</pre></details><small class="gear-footnote">'+esc(art?art.kind+' · imagem não representa MTX':'Arte da base não identificada')+'</small></div>';
 }
 function itemDetail(item,slot,spec,build){
  const label=slots.find(s=>s[0]===slot)?.[1]||slot,art=artFor(item,spec),name=spec?.name|| (item?itemName(item):'Sem equipamento');
  showModal(name,label+(spec?' · alvo planejado':' · equipamento importado'),(item&&!spec?'':'<div class="i-item-detail">'+itemImg(art,name,slots.find(s=>s[0]===slot)?.[3]||'◇')+'<div><h3>'+esc(name)+'</h3><small>'+esc(art?art.kind+' · '+art.name:'Arte não identificada; sem imagem fictícia')+'</small></div></div>')+(spec?'<ul class="i-target-mods">'+spec.mods.map(m=>'<li>'+esc(m)+'</li>').join('')+'</ul><p class="muted">Objetivo de compra, não anúncio nem item calculado.</p>':item?equipmentSheet(item,art,slot):'<p class="muted">Não há item nesse slot.</p>')+(shopRows(build).some(r=>r[0]===slot)?'<div class="gear-inspector-actions"><button id="iItemTrade" class="primary wide">Buscar / comparar no Trade</button>'+(slot==='Body Armour'&&spec?'<button id="iItemPreset">Filtros até 3 Divines</button>':'')+'</div>':''));
  bindArt($('modalBody'));
  if($('iItemTrade'))$('iItemTrade').onclick=()=>{if(shopEligible(build)){openExileMarket(slot);return}closeModal();dockDraft.slot=slot;dockResult=null;dockError='';dockRender(selectedBuild());$('wTrade').scrollIntoView({behavior:'smooth',block:'start'})};
  if($('iItemPreset'))$('iItemPreset').onclick=async()=>{try{dockDraft.slot=slot;dockDraft.currency='divine';dockDraft.url=await preset(5,build);dockResult=null;dockError='';closeModal();dockRender(selectedBuild());$('wTrade').scrollIntoView({behavior:'smooth',block:'start'})}catch(e){fail(e.message)}};
 }
 function dollData(b,goal=false){
  const other=goal&&state.goal&&state.goal!==b?state.goal:null,source=other||b,planned=goal&&!other&&planCompatible(b),d=[];
  for(const [slot,label,key,glyph] of slots){const spec=planned?targetSpecs[slot]:null,item=source?.equipment?.find(i=>i.slot===slot);if(['Charm 3','Weapon 2'].includes(slot)&&!item)continue;d.push({slot,label,key,glyph,item:spec?null:item,spec,goal,other:!!other});}return d;
 }
 function dollHtml(b,goal){const data=dollData(b,goal),different=data.some(d=>d.spec),other=data.some(d=>d.other),chest=data.find(d=>d.slot==='Body Armour'),m=splitItem(chest?.item).find(s=>/^Energy Shield:/i.test(s));
  return '<section class="panel i-gear-panel"><div class="i-panel-heading"><div><h2>'+ (goal?'Equipamentos pretendidos':'Equipamentos atuais')+'</h2><small>'+ (goal?(other?'Versão Objetivo importada':different?'Metas de compra · não cotadas':'Sem objetivo importado'):'Conjunto '+esc(names[selected].toLowerCase()))+'</small></div><span class="tag">'+(goal?'ALVO':esc(names[selected].toUpperCase()))+'</span></div><div class="i-doll'+(data.some(d=>d.key==='weapon2'||d.key==='charm3')?' extended':'')+'">'+data.map(d=>{const art=artFor(d.item,d.spec),name=d.spec?.name||(d.item?itemName(d.item):'Vazio'),rarity=splitItem(d.item)[0]?.replace(/^Rarity: /,'').toLowerCase();return '<button class="i-slot '+esc(rarity||'')+(d.spec?' targeted':!d.item?' unfilled':'')+'" data-i-gear="'+esc(d.slot)+'" data-i-goal="'+(goal?1:0)+'" data-key="'+d.key+'" title="'+esc(d.label+' · '+name+(art?' · '+art.kind:' · arte não identificada'))+'" aria-label="'+esc(d.label+' · '+name)+'">'+itemImg(art,name,d.glyph)+'<span class="i-slot-label">'+esc(d.label)+'</span></button>'}).join('')+'</div><div class="i-gear-caption"><span>'+esc(chest?.spec?.name|| (chest?.item?itemName(chest.item):'Peitoral não equipado'))+'</span><b>'+esc(chest?.spec?'800+ ES · ideal':m?m.replace('Energy Shield: ','')+' ES':'—')+'</b></div>'+(goal?'<button class="wide primary i-compare-chest" id="iChestCompare">Comparar peitoral</button>':'')+'</section>';
 }
 function gearColumn(b){return '<aside class="i-gear-column" id="iGearColumn">'+dollHtml(b,false)+dollHtml(b,true)+'<small class="i-art-credit">Artes do jogo: Grinding Gear Games · catálogo <a href="https://github.com/pobredux/poe-art" target="_blank" rel="noopener noreferrer">poe-art</a> · fallback PoE2DB. Símbolo = arte não identificada.</small></aside>'}
 function bindDolls(b){const root=$('iGearColumn');if(!root)return;root.querySelectorAll('[data-i-gear]').forEach(el=>el.onclick=()=>{const d=dollData(b,el.dataset.iGoal==='1').find(x=>x.slot===el.dataset.iGear);if(d)itemDetail(d.item,d.slot,d.spec,b)});bindArt(root);$('iChestCompare').onclick=()=>{captureDock();dockDraft.slot='Body Armour';dockError='';dockResult=null;dockRender(b);$('wTrade').scrollIntoView({behavior:'smooth',block:'start'});$('wTradeText')?.focus({preventScroll:true})}}
 function renderItemRows(b){if(!b)return;for(const el of document.querySelectorAll('[data-item]')){const item=b.equipment[Number(el.dataset.item)];if(!item)continue;const art=artFor(item),glyph=slots.find(s=>s[0]===item.slot)?.[3]||'◇',icon=el.querySelector('.itemicon');if(icon)icon.innerHTML=itemImg(art,itemName(item),glyph);el.onclick=()=>{itemDetail(item,item.slot,null,b);if(selected!=='actual'){const btn=document.createElement('button');btn.className='wide';btn.textContent='Testar substituição';btn.onclick=()=>editModal(item.slot);$('modalBody').append(btn)}}}bindArt($('content'))}
 function metricCards(b){const group=calcGroups(b).find(g=>g.id===+b.character?.mainSocketGroup),regen=stat(b,'ManaRegenRecovery'),cost=stat(b,'ManaPerSecondCost'),sp=stat(b,'SpiritUnreserved'),total=stat(b,'Spirit');const m=(label,val,caption,symbol)=>'<div class="i-stat"><span class="i-stat-icon" aria-hidden="true">'+symbol+'</span><div><small>'+esc(label)+'</small><strong>'+esc(fmt(val))+'</strong><small>'+esc(caption)+'</small></div></div>';return '<div class="i-stats">'+m((group?.name||'Habilidade principal')+' · DPS',stat(b,'TotalDPS'),'PoB2 · configuração importada','✦')+m('Energy Shield',stat(b,'EnergyShield'),'Vida: '+fmt(stat(b,'Life')),'◈')+m('Mana',stat(b,'Mana'),num(cost)&&num(regen)?fmt(regen-cost)+'/s · só regen.':'Consulte o motor para sustain','◉')+'<div class="i-stat i-resists"><div><small>Resistências elementais</small><div class="i-resist-values">'+[['FireResist','Fogo','fire'],['ColdResist','Gelo','cold'],['LightningResist','Raio','lightning']].map(([k,l,c])=>'<span class="'+c+'" title="'+l+'">'+esc(fmt(stat(b,k)))+(stat(b,k)==null?'':'%')+'</span>').join('')+'</div><small>Objetivo · 75% cada</small></div></div>'+m('Spirit livre',sp,total==null?'Snapshot do PoB2':fmt(total)+' total'+(sp==null?'':' · '+fmt(total-sp)+' reservado'),'✧')+'</div>'}
 function goalsHtml(b){const vals=[['EnergyShield','Energy Shield',4000],['FireResist','Fogo',75],['ColdResist','Gelo',75],['LightningResist','Raio',75]];return '<section class="panel i-goals"><h2>Metas para o endgame</h2><div class="i-goal-grid">'+vals.map(([k,l,max])=>{let v=stat(b,k);return '<div><div class="row space"><small>'+l+'</small><b>'+esc(fmt(v))+' / '+fmt(max)+(k.endsWith('Resist')?'%':'')+'</b></div><div class="i-bar"><i style="width:'+Math.max(0,Math.min(100,(v||0)/max*100))+'%"></i></div></div>'}).join('')+'</div></section><section class="panel i-combat"><h2>Combate & mana</h2><div class="row"><button id="iCombat" class="primary">Simular contra chefe</button><button id="iScenario">Simulação combinada</button><button id="iOptimize">Otimizar passivas</button></div><small>Resultados reais dependem do cenário e da versão importada. Nenhuma meta representa um DPS calculado.</small></section>'}
 function routeOutput(s){if(!s)return '<p class="muted">Calcule o ganho desta rota com o motor PoB2.</p>';const a=s.baseline,z=s.after;if(!a||!z)return '<p class="notice">Resposta sem comparação válida.</p>';const expected=plan().filter(id=>!idsOf(selectedBuild()).has(id)),actual=(s.passive?.added||[]).map(n=>n.id),same=expected.length===actual.length&&expected.every(id=>actual.includes(id));return '<div class="i-route-delta">'+[['EnergyShield','Energy Shield'],['ManaRegenRecovery','Regen. de mana/s'],['ManaPerSecondCost','Custo de mana/s'],['TotalDPS','DPS da habilidade']].map(([k,l])=>'<div><span>'+l+'</span><b>'+fmtDelta(num(a[k])&&num(z[k])?z[k]-a[k]:null)+'</b></div>').join('')+'</div><small>'+esc(s.passive?.netPoints!=null?s.passive.netPoints+' pontos · PoB2 nativo':'Resultado do PoB2 · mesma configuração')+'</small>'+(same?'':'<p class="notice">O caminho nativo calculado difere do destaque. Confira os nós efetivamente alocados.</p>')+'<details><summary>Nós calculados e alertas</summary><ul>'+((s.passive?.added||[]).map(n=>'<li>'+esc(n.name)+' · #'+esc(n.id)+'</li>').join('')||'<li>Nenhum ponto novo.</li>')+'</ul>'+((s.warnings||[]).map(w=>'<p class="muted">'+esc(w)+'</p>').join(''))+'</details>'}
 function updateRouteResult(){const el=$('wRouteResult');if(!el)return;el.innerHTML=(routeNotice?'<p class="notice">'+esc(routeNotice)+'</p>':'')+routeOutput(routeResult);const button=$('wRouteCalc');if(button){button.disabled=routeBusy||!shopEligible(selectedBuild())||!planCompatible(selectedBuild());button.textContent=routeBusy?'Calculando…':'Simular rota no PoB2'}}
 async function calculateRoute(b){if(routeBusy||!shopEligible(b)||!planCompatible(b))return;const chosen=routeChoice,group=(calcGroups(b).find(g=>g.id===+b.character?.mainSocketGroup)||calcGroups(b)[0])?.id;if(!group)return;routeBusy=true;routeResult=null;routeNotice='';updateRouteResult();try{const hash=await hashXML(b.originalXML),res=await fetch('/api/calculate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({xml:b.originalXML,group,overrides:{},scenario:{equipment:[],gems:[],...(chosen==='endgame'?{characterLevel:80}:{}),passive:chosen==='endgame'?{mode:'evaluate',budget:13,routeAttribute:'Intelligence',targets:[27176,3215,59799,30634,27686,56349]}:{mode:'evaluate',budget:5,targets:chosen==='mana'?[116,29408,31888]:[116,29408,3215]}},detail:'compact'}),signal:AbortSignal.timeout(55000)}),j=await res.json();if(!res.ok)throw Error(j.error||'Falha no motor');if(j.engine?.commit!==CALC_COMMIT||j.buildHash!==hash||j.mainGroup!==group||!j.scenario?.after)throw Error('Resposta incompatível com a build');if(b===selectedBuild()&&routeChoice===chosen)routeResult=j.scenario}catch(e){if(b===selectedBuild()&&routeChoice===chosen)routeNotice=e.name==='TimeoutError'?'Tempo excedido. Tente novamente.':e.message}finally{routeBusy=false;updateRouteResult()}}
 function routeHtml(b){
  const allowed=planCompatible(b);
  return '<div class="w-route-grid"><button style="grid-column:1/-1" data-wroute="endgame" class="'+(routeChoice==='endgame'?'chosen':'')+'"><b>Froststorm · 67 → 80</b><br><small>The Power Within · ES · proteção contra atordoamento · recarga</small></button><button data-wroute="mana" class="'+(routeChoice==='mana'?'chosen':'')+'"><b>Mana estável</b><br><small>Insightfulness + eficiência</small></button><button data-wroute="shield" class="'+(routeChoice==='shield'?'chosen':'')+'"><b>Mais ES</b><br><small>Insightfulness + Melding</small></button></div>'+
   '<p class="muted">Plano do Monge/Invoker. '+(allowed?'Nós já alocados ficam marcados; os pontos restantes são conferidos pelo mapa.':'Importe uma build de Monge na versão 1_0 para conferir o caminho.')+'</p>'+
   '<div id="wRouteNodes" class="w-node-list"></div><p id="wRouteStatus" class="muted" role="status"></p><h3>Resultado da rota</h3><div id="wRouteResult" aria-live="polite"></div><div class="i-route-attrs">'+[['Str','FOR'],['Dex','DES'],['Int','INT']].map(([k,l])=>'<div><small>'+l+'</small><b>'+esc(fmt(stat(b,k)))+'</b></div>').join('')+'</div><button class="primary wide" id="wRouteCalc">Simular rota no PoB2</button>'+
   '<details><summary>Próximo objetivo: Chaos Inoculation</summary><p>Último ponto da rota 80. Ative somente após garantir ES suficiente (meta conservadora: 4.000–4.500), resistências elementais de 75% e proteção contra outros tipos de dano. CI deixa 1 de vida e concede imunidade a caos e sangramento.</p><button id="wCi" class="w-compact">Mostrar objetivo no mapa</button></details>';
 }
 function treeHtml(b){
  return '<section class="panel w-tree" id="wTree"><div class="w-tree-header"><h2>Árvore de passivas</h2><button id="wCombined" class="primary w-compact">Simulação combinada</button><button id="wOptimize" class="w-compact">Simular passivas</button><a class="w-mobile-trade shop-link" href="#wTrade">Trade ↓</a></div>'+
   '<p class="muted">Mapa completo do PoB2. Clique num nó para ver seus efeitos; use o zoom e arraste para navegar. O mapa não altera a build.</p>'+
   '<div class="w-tree-tools"><button id="wFull">Visão completa</button><button id="wFocus">Minha árvore</button><button id="wRouteFocus">Ver rota</button><button id="wZoomIn" aria-label="Aproximar">＋</button><button id="wZoomOut" aria-label="Afastar">−</button><button id="wPan" aria-pressed="false">Mover no toque</button><button id="wExpand" aria-label="Expandir árvore">⛶</button><input id="wSearch" type="search" placeholder="Buscar passiva / ID" aria-label="Buscar passiva" style="max-width:220px"><button id="wSearchGo">Buscar</button></div>'+
   '<div class="w-legend"><span><i style="background:'+color.allocated+'"></i>Alocado</span><span><i style="background:'+color.route+'"></i>Rota selecionada</span><span><i style="background:'+color.future+'"></i>Caminho até CI</span><span><i style="background:'+color.normal+'"></i>Disponível</span></div>'+
   '<div class="w-canvas-wrap"><canvas class="w-tree-canvas" id="wCanvas" aria-label="Mapa da árvore de passivas"></canvas></div><div class="w-node-detail" id="wNodeDetail" role="status">Carregando catálogo de passivas…</div>'+
   '<small>Dados: <a href="https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2" target="_blank" rel="noopener">Path of Building Community</a> · <a href="/pob-license.md" target="_blank" rel="noopener">licença</a>. As conexões são do motor; os segmentos são representados por linhas retas.</small></section><section class="panel i-route"><div class="i-panel-heading"><div><h2>Próximas passivas</h2><small>'+(b?'Planejamento para o nível '+(Number(b.character?.level||0)+5):'Importe sua build')+'</small></div><span class="tag">5</span></div>'+routeHtml(b)+'</section>';
 }
 function graph(canvas,data,b){
  const allocated=idsOf(b),compatible=planCompatible(b),asc=b?.character?.ascendClassName||'';
  const all=data.nodes.filter(n=>!n.asc||n.asc===asc||allocated.has(n.id));
  const byId=new Map(all.map(n=>[n.id,n])),ctx=canvas.getContext('2d');
  let width=1,height=1,zoom=1,x=0,y=0,chosen=null,drag=null,showCI=false,initialized=false;
  const detail=$('wNodeDetail'),routeStatus=$('wRouteStatus');
  // Compare only compatible snapshots. Never change the imported allocation.
  const before=idsOf(state.actual),after=idsOf(state.goal);
  const compareOK=(b===state.actual||b===state.goal)&&compatible&&planCompatible(state.actual)&&planCompatible(state.goal)&&before.size&&after.size;
  const removed=[...before].filter(id=>!after.has(id)),added=[...after].filter(id=>!before.has(id));
  const meta=compareOK ? new DOMParser().parseFromString(state.goal.originalXML||'','application/xml').querySelector('LabRespec') : null;
  function order(ids,key){
   const list=(meta?.getAttribute(key)||'').split(',').map(Number);
   if(list.length!==ids.length||new Set(list).size!==ids.length||!list.every(id=>ids.includes(id)))return false;
   ids.splice(0,ids.length,...list);return true;
  }
  const ordered=order(removed,'remove')&&order(added,'add');
  const changes=new Map();
  if(compareOK)for(const [ids,sign,tint] of [[removed,'−','#ff9086'],[added,'+','#64e8c1']]){
   ids.forEach((id,i)=>changes.set(id,{label:sign+(i+1),tint}));
  }
  let comparing=changes.size>0;
  const focusChanges=()=>fit(all.filter(n=>changes.has(n.id)));
  function comparePanel(){
   if(!changes.size)return;
   const old=document.querySelector('.i-route'),legend=$('wTree').querySelector('.w-legend');
   const panel=document.createElement('section');panel.className='panel i-route';
   const toggler=document.createElement('button');toggler.className='w-compact';
   $('wRouteFocus').after(toggler);old.before(panel);
   const key=document.createElement('div');key.className='w-legend';
   key.innerHTML='<span style="color:#ff9086">− Retirar</span><span style="color:#64e8c1">+ Alocar</span><span style="color:#C7A45C">Manter</span>';
   legend.after(key);
   panel.innerHTML='<h2>Atual → Objetivo</h2><p>'+removed.length+' para retirar · '+added.length+' para alocar</p><small>'+(ordered?'Siga as linhas de cima para baixo. Retire primeiro, depois aloque.':'Selecione um ponto para ver a posição. Verifique os caminhos antes de trocar.')+'</small>';
   const currentXml=new DOMParser().parseFromString(state.actual.originalXML||'','application/xml');
   const xml=new DOMParser().parseFromString(state.goal.originalXML||'','application/xml');
   const attrs=xml.querySelector('AttributeOverride'),prior=currentXml.querySelector('AttributeOverride');
   function title(id){
    for(const [k,name] of [['dex','Destreza'],['int','Inteligência'],['str','Força']]){
     if(((after.has(id)?attrs:prior)?.getAttribute(k+'Nodes')||'').split(',').includes(String(id)))return (after.has(id)?'+5 ':'−5 ')+name;
    }
    return byId.get(id)?.name||nodeName(id)||'Passiva';
   }
   for(let i=0;i<Math.max(removed.length,added.length);i++){
    const row=document.createElement('div');row.style.cssText='display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:7px 0';
    for(const id of [removed[i],added[i]]){
     if(id==null){row.append(document.createElement('span'));continue}
     const btn=document.createElement('button'),c=changes.get(id);
     btn.style.cssText='white-space:normal;overflow-wrap:anywhere;text-align:left;height:auto;padding:8px;color:'+c.tint;
     btn.innerHTML='<b>'+c.label+'</b> · '+esc(title(id))+'<br><small>#'+id+'</small>';
     btn.onclick=()=>{const n=byId.get(id);if(!n){detail.textContent='Passiva #'+id+' fora do catálogo';return}
      fit(all.filter(v=>v.id===id||n.links.includes(v.id)));display(id);
      panel.querySelectorAll('button').forEach(x=>x.style.outline='');btn.style.outline='1px solid '+c.tint;
      if(innerWidth<900)canvas.scrollIntoView({block:'center'})};
     row.append(btn);
    }
    panel.append(row);
   }
   function mode(on){
    comparing=on;old.style.display=legend.style.display=on?'none':'';
    panel.style.display=key.style.display=on?'':'none';
    toggler.textContent=on?'Rotas antigas':'Comparar com Objetivo';
    $('wRouteFocus').textContent=on?'Ver trocas':'Ver rota';
    chosen=null;detail.textContent=on?'Selecione uma troca para localizar o ponto.':'Selecione uma passiva.';
    if(on)focusChanges();else focusCurrent();
   }
   toggler.onclick=()=>mode(!comparing);mode(true);
  }
  const worldToScreen=n=>[n.x*zoom+x,n.y*zoom+y];
  const bounds=nodes=>{if(!nodes.length)return null;return {minX:Math.min(...nodes.map(n=>n.x)),minY:Math.min(...nodes.map(n=>n.y)),maxX:Math.max(...nodes.map(n=>n.x)),maxY:Math.max(...nodes.map(n=>n.y))}};
  const fit=nodes=>{const bb=bounds(nodes)||bounds(all);if(!bb)return;zoom=Math.min((width-48)/Math.max(bb.maxX-bb.minX,500),(height-48)/Math.max(bb.maxY-bb.minY,500));zoom=Math.max(.002,Math.min(zoom,3));x=width/2-(bb.minX+bb.maxX)/2*zoom;y=height/2-(bb.minY+bb.maxY)/2*zoom;draw()};
  const focusRoute=()=>fit(compatible?all.filter(n=>plan().includes(n.id)||plan().some(id=>data.byId.get(id)?.links.includes(n.id))):all);
  const focusCurrent=()=>fit(comparing?all.filter(n=>before.has(n.id)||after.has(n.id)):compatible?all.filter(n=>allocated.has(n.id)||plan().includes(n.id)):all);
  function draw(){
   if(!ctx)return;ctx.clearRect(0,0,width,height);
   const route=new Set(compatible&&!comparing?plan():[]),future=new Set(compatible&&!comparing&&showCI?CI:[]);
   const status=id=>comparing&&changes.has(id)?'change':allocated.has(id)?'allocated':route.has(id)?'route':future.has(id)?'future':'normal';
   const pos=new Map(all.map(n=>[n.id,worldToScreen(n)]));
   for(const n of all){const [a,b]=pos.get(n.id);for(const id of n.links){if(id<=n.id||!byId.has(id))continue;const [c,d]=pos.get(id);if(Math.max(a,c)<-15||Math.min(a,c)>width+15||Math.max(b,d)<-15||Math.min(b,d)>height+15)continue;const n1=status(n.id),n2=status(id);ctx.strokeStyle=n1==='allocated'&&n2==='allocated'?color.allocated:(n1==='route'&&['route','allocated'].includes(n2)||n2==='route'&&['route','allocated'].includes(n1))?color.route:n1==='future'&&['future','allocated'].includes(n2)||n2==='future'&&['future','allocated'].includes(n1)?color.future:color.edge;ctx.lineWidth=ctx.strokeStyle===color.edge?.65:1.7;ctx.setLineDash(Math.hypot(n.x-byId.get(id).x,n.y-byId.get(id).y)>1200?[4,5]:[]);ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke()}}
   ctx.setLineDash([]);
   for(const n of all){const [a,b]=pos.get(n.id);if(a<-20||a>width+20||b<-20||b>height+20)continue;const type=status(n.id),big=['Notable','Keystone','Socket','ClassStart','AscendClassStart'].includes(n.kind);const r=Math.max(big?3.2:2,Math.min(big?9:6,zoom*(big?38:23)));ctx.beginPath();ctx.arc(a,b,r,0,Math.PI*2);ctx.fillStyle=type==='change'?changes.get(n.id).tint:color[type];ctx.globalAlpha=type==='normal'?.62:1;if(type==='normal'){ctx.strokeStyle=color.normal;ctx.lineWidth=.8;ctx.stroke()}else ctx.fill();ctx.globalAlpha=1;if(chosen===n.id||route.has(n.id)){ctx.strokeStyle=chosen===n.id?'#fff':color.route;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(a,b,r+3,0,Math.PI*2);ctx.stroke()}if(chosen===n.id||route.has(n.id)&&(zoom>.2||n.id===116||n.id===29408)){ctx.fillStyle=route.has(n.id)?'#b4d3e6':'#e9e3d7';ctx.font='11px sans-serif';ctx.fillText(n.name,a+r+5,b-4)}}
   if(comparing)for(const [id,c] of changes){
    if(!pos.has(id))continue;
    const [a,b]=pos.get(id),r=chosen===id?14:10;
    ctx.beginPath();ctx.arc(a,b,r,0,2*Math.PI);ctx.fillStyle=c.tint;ctx.fill();
    ctx.strokeStyle=chosen===id?'white':'#101216';ctx.lineWidth=2;ctx.stroke();
    ctx.save();ctx.fillStyle='#111';ctx.textAlign='center';ctx.font='bold 11px sans-serif';ctx.fillText(c.label,a,b+4);ctx.restore();
   }
  }
  function display(id){const n=data.byId.get(id);if(!n)return;chosen=id;detail.innerHTML=(comparing&&changes.has(id)?changes.get(id).label+' · ':'')+'<b>'+esc(n.name)+'</b> <small> #'+id+' · '+esc(n.kind)+(allocated.has(id)?' · Alocado':compatible&&plan().includes(id)?' · Rota recomendada':'')+'</small>'+(n.stats.length?n.stats.map(s=>'<p>'+esc(s)+'</p>').join(''):'<p class="muted">Sem descrição de modificador.</p>');draw()}
  function refreshRoute(){
   const route=plan();const steps=compatible?validateRoute(data,allocated,route):[];
   $('wRouteNodes').innerHTML=route.map((id,i)=>{const step=steps[i];return '<button data-wnode="'+id+'" class="'+(step?.done?'done':'')+'">'+(step?.done?'✓ ':(routeChoice==='endgame'?'Nv. '+(68+i):i+1)+' · ')+esc(routeChoice==='endgame'&&CI.slice(0,4).includes(id)?'+5 Inteligência':nodeName(id))+'<small>'+esc((data.byId.get(id)?.stats||[]).join(' · '))+(id===56349?' · Só com 4.000+ ES, recarga confiável e 75% nas três resistências elementais. Caso contrário, guarde o ponto.':id===3215?' · Confira o consumo de mana antes de alocar.':'')+(step&&!step.connected?' · sem conexão':'')+'</small></button>'}).join('');
   routeStatus.textContent=!compatible?'Importe uma árvore compatível para validar a rota.':steps.some(s=>!s.connected)?'A rota não está totalmente conectada à build importada. Abra Simular passivas para recalcular antes de gastar pontos.':steps.filter(s=>!s.done).length+' novos pontos conectados à alocação importada.';
   document.querySelectorAll('[data-wnode]').forEach(el=>el.onclick=()=>{const id=+el.dataset.wnode;fit(all.filter(n=>n.id===id||data.byId.get(id)?.links.includes(n.id)));display(id)});
   draw();
  }
  function resize(){if(!canvas.isConnected)return;const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);width=Math.max(1,rect.width);height=Math.max(1,rect.height);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);if(!initialized){initialized=true;focusCurrent()}else draw()}
  function zoomBy(f,px=width/2,py=height/2){const nz=Math.max(.002,Math.min(3,zoom*f));x=px-(px-x)*nz/zoom;y=py-(py-y)*nz/zoom;zoom=nz;draw()}
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  canvas.onpointerdown=e=>{if(e.pointerType==='touch'&&!canvas.classList.contains('pan'))return;drag={x:e.clientX,y:e.clientY,ox:x,oy:y,moved:false};canvas.setPointerCapture(e.pointerId)};
  canvas.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(Math.abs(dx)+Math.abs(dy)>5)drag.moved=true;x=drag.ox+dx;y=drag.oy+dy;draw()};
  function pick(e){const rect=canvas.getBoundingClientRect(),px=e.clientX-rect.left,py=e.clientY-rect.top;let best=null,dist=14;for(const n of all){const [a,b]=worldToScreen(n),d=Math.hypot(px-a,py-b);if(d<dist){dist=d;best=n}}if(best)display(best.id)}
  canvas.onpointerup=e=>{if(drag){if(!drag.moved)pick(e);drag=null}else if(e.pointerType==='touch')pick(e)};canvas.onpointercancel=()=>{drag=null};
  canvas.addEventListener('wheel',e=>{e.preventDefault();const rect=canvas.getBoundingClientRect();zoomBy(e.deltaY<0?1.22:1/1.22,e.clientX-rect.left,e.clientY-rect.top)},{passive:false});
  $('wFull').onclick=()=>fit(all);$('wFocus').onclick=focusCurrent;$('wRouteFocus').onclick=()=>comparing?focusChanges():focusRoute;$('wZoomIn').onclick=()=>zoomBy(1.4);$('wZoomOut').onclick=()=>zoomBy(1/1.4);
  $('wPan').onclick=()=>{const toggle=canvas.classList.toggle('pan');$('wPan').setAttribute('aria-pressed',String(toggle));$('wPan').textContent=toggle?'Liberar rolagem':'Mover no toque'};
  $('wExpand').onclick=()=>{const wide=$('wTree').classList.toggle('i-expanded');$('wExpand').setAttribute('aria-label',wide?'Reduzir árvore':'Expandir árvore');document.body.classList.toggle('i-tree-open',wide)};
  const escape=e=>{if(e.key==='Escape'&&$('wTree')?.classList.contains('i-expanded'))$('wExpand').click()};document.addEventListener('keydown',escape);
  $('wCi').onclick=()=>{if(!compatible)return;showCI=true;fit(all.filter(n=>CI.includes(n.id)||CI.some(id=>data.byId.get(id)?.links.includes(n.id))))};
  function search(){const q=$('wSearch').value.trim().toLowerCase();if(!q)return;const n=all.find(n=>String(n.id)===q.replace(/^#/,'')||n.name.toLowerCase()===q)||all.find(n=>n.name.toLowerCase().includes(q));if(!n){detail.textContent='Nenhum nó encontrado.';return}fit(all.filter(v=>v.id===n.id||n.links.includes(v.id)));display(n.id)}
  $('wSearchGo').onclick=search;$('wSearch').onkeydown=e=>{if(e.key==='Enter')search()};
  document.querySelectorAll('[data-wroute]').forEach(el=>el.onclick=()=>{routeChoice=el.dataset.wroute;routeResult=null;routeNotice='';updateRouteResult();document.querySelectorAll('[data-wroute]').forEach(btn=>btn.classList.toggle('chosen',btn.dataset.wroute===routeChoice));refreshRoute();focusRoute()});
  resize();refreshRoute();comparePanel();if(!comparing)detail.textContent='Clique em uma passiva para consultar seus modificadores. Use a roda do mouse para aproximar ou afastar.';
  return {destroy:()=>{observer.disconnect();document.removeEventListener('keydown',escape);document.body.classList.remove('i-tree-open')}};
 }
 function targetsHtml(b){
  const c=b?.equipment?.find(i=>i.slot==='Body Armour');
  return '<section class="panel" id="wTargets"><div class="row space"><h2>Próxima compra: peitoral</h2><span class="tag">Vile Robe · nível 65</span></div>'+
   (c?'<p class="muted">Equipado: '+esc(itemName(c))+' · ES total da build: '+currentStat(b,'EnergyShield')+'</p>':'')+
   '<div class="w-target-grid"><article><h3>Transição · até 1 Divine</h3><ul><li>450–650 Energy Shield local</li><li>25–35 Intelligence, conforme requisitos</li><li>Resistências de fogo, gelo e raio</li><li>Spirit suficiente para manter as reservas</li></ul><button class="wide" data-wpreset="1">Buscar filtros</button></article>'+
   '<article><h3>Durável · até 3 Divines</h3><ul><li>800+ Energy Shield local (ideal 850–950+)</li><li>Priorize fogo e gelo, 30% de cada</li><li>Verificar nível exigido após afixos</li><li>Confirmar reservas e atributos no PoB2</li></ul><button class="wide primary" data-wpreset="5">Buscar filtros</button></article></div>'+
   '<p class="muted">Meta: 75% em cada resistência elemental após penalidades; 4.000–4.500 ES antes de Chaos Inoculation. Vile Robe exige 121 INT. Ao tirar o Rage Wrap, a build de nível 67 cai de 109 para 89 INT. Confira os requisitos sem o peitoral antes da compra. Preço e disponibilidade precisam ser conferidos no Trade; não são cotações ao vivo. Se o equipamento novo substituir Spirit, confirme a configuração de ascendência.</p></section>';
 }
 function preset(cap,b){
  // Keep price and level explicit; never imply that the search contains a listing.
  const lev=Math.max(65,Math.min(85,Number(b?.character?.level)||65));
  const q={status:{option:'available'},filters:{type_filters:{filters:{category:{option:'armour.chest'},rarity:{option:'rare'}}},req_filters:{filters:{lvl:{max:lev}}},equipment_filters:{filters:{es:{min:cap===1?450:750}}},trade_filters:{filters:{price:{option:'divine',max:cap}}}},stats:[{type:'and',filters:[{id:'explicit.stat_328541901',value:{min:cap===1?25:30}}]}]};
  return shopUrl('Conquerors of Wraeclast',q);
 }
 function captureDock(){if(!$('wTradeSlot'))return;for(const [key,id] of Object.entries({slot:'wTradeSlot',url:'wTradeUrl',text:'wTradeText',price:'wTradePrice',currency:'wTradeCurrency',group:'wTradeGroup'}))if($(id))dockDraft[key]=$(id).value}
 function marketComparison(r,c,current){
  if(c.error)return '<p class="notice">'+esc(c.error)+'</p>';
  const a=r.market.baseline,o=c.output,x=r.items?.[c.index-1]||{},warnings=[...(x.warnings||[]),...shopWarnings(r,c)];
  const skill=r.skillSelection?.name||r.selectedSkill?.name||r.skill||'Grupo '+r.mainGroup;
  const delta=k=>{const v=shopNum(a,k),n=shopNum(o,k);return v===null||n===null?null:n-v};
  const tone=(d,invert=false)=>d===null||d===0?'trade-neutral':(invert?d<0:d>0)?'trade-good':'trade-bad';
  const val=(v,s='')=>v===null?'—':fmt(v)+s;
  const pct=(k)=>{const v=shopNum(a,k),d=delta(k);return v!==null&&v>0&&d!==null?100*d/v:null};
  const diff=(d,s='')=>d===null?'—':(d>0?'+':'')+fmt(d)+s;
  const artCard=(label,name,item,price)=>{const art=artFor(item);return '<div class="trade-item-card"><span class="trade-item-label">'+label+'</span>'+itemImg(art,name,slots.find(s=>s[0]===r.market.slot)?.[3]||'◇')+'<strong>'+esc(name)+'</strong>'+(art?'<small>'+esc(art.name)+'</small>':'')+(price?'<span class="trade-price">'+esc(price)+'</span>':'')+'</div>'};
  const number=x=>{const s=String(x);return Number(s.includes(',')?s.replace(/\./g,'').replace(',','.'):s)};
  const listing=(item)=>{const text=String(item?.text||'');const d=text.match(/^DPS\s*:?\s*([\d.,]+)\s*$/im),p=text.match(/^(?:DPS F[ií]sico|Physical DPS|Dano F[ií]sico por segundo)\s*:?\s*([\d.,]+)\s*$/im),e=text.match(/^(?:DPS Elemental|Elemental DPS|Dano Elemental por Segundo)\s*:?\s*([\d.,]+)\s*$/im),crit=text.match(/^(?:Chance de Acerto Cr[ií]tico|Critical Hit Chance)\s*:\s*([\d.,]+)%/im),speed=text.match(/^(?:Ataques por segundo|Attacks per Second)\s*:\s*([\d.,]+)/im);return {dps:d?number(d[1]):null,physical:p?number(p[1]):null,elemental:e?number(e[1]):null,crit:crit?number(crit[1]):null,speed:speed?number(speed[1]):null}};
  const raw=listing(x),old=listing(current);
  const rawRow=(key,label,suffix='')=>raw[key]!==null||old[key]!==null?'<div class="trade-data-row"><span>'+label+'</span><span>'+val(old[key],suffix)+'</span><b>'+val(raw[key],suffix)+'</b></div>':'';
  const meter=(k,label)=>{const v=shopNum(a,k),n=shopNum(o,k),d=delta(k),p=pct(k),max=Math.max(v||0,n||0,1);const bar=(x,cls)=>'<div class="trade-track"><span class="'+cls+'" style="width:'+Math.max(0,Math.min(100,(x||0)/max*100))+'%"></span></div>';
   return '<div class="trade-meter"><div class="trade-meter-title"><span>'+label+'</span><strong class="'+tone(d)+'">'+(p!==null?diff(p,'%'):diff(d))+'</strong></div><div class="trade-bar-label"><span>Equipado</span><b>'+val(v)+'</b></div>'+bar(v,'trade-current-bar')+'<div class="trade-bar-label"><span>Candidato</span><b>'+val(n)+'</b></div>'+bar(n,tone(d))+'</div>'};
  const row=(k,l,s='',invert=false)=>{const v=shopNum(a,k),n=shopNum(o,k),d=delta(k);if(v===null&&n===null)return '';return '<div class="trade-data-row"><span>'+l+'</span><span>'+val(v,s)+'</span><b>'+val(n,s)+'</b><strong class="'+tone(d,invert)+'">'+diff(d,s==='%'?' p.p.':s)+'</strong></div>'};
  const group=(title,rows)=>{const body=rows.map(z=>row(...z)).join('');return body?'<section class="trade-metric-group"><h4>'+title+'</h4><div class="trade-data-row trade-data-head"><span></span><span>Atual</span><span>Novo</span><span>Δ</span></div>'+body+'</section>':''};
  const combat=[['AverageDamage','Dano médio'],['Speed','Usos/s'],['CritChance','Crítico efetivo','%'],['CritMultiplier','Multiplicador crítico','×'],['HitChance','Acerto','%'],['CombinedDPS','DPS combinado'],['FullDPS','DPS total']];
  const defense=[['EnergyShield','Escudo de energia'],['Life','Vida'],['TotalEHP','Vida efetiva (EHP)'],['FireResist','Fogo','%'],['ColdResist','Gelo','%'],['LightningResist','Raio','%'],['ChaosResist','Caos','%']];
  const sustain=[['Mana','Mana'],['ManaRegenRecovery','Regeneração/s'],['ManaPerSecondCost','Custo/s','',true],['ManaLeechRateTotal','Roubo de mana/s'],['ManaOnHitRate','Mana por acerto/s'],['SpiritUnreserved','Spirit livre']];
  const attrib=[['Str','Força'],['Dex','Destreza'],['Int','Inteligência']];
  for(const k of ['Fire','Cold','Lightning'])if(shopNum(o,k+'Resist')!==null&&o[k+'Resist']<75)warnings.push('Resistência '+({Fire:'fogo',Cold:'gelo',Lightning:'raio'})[k]+' abaixo de 75%.');
  const checks=[...new Set(warnings)],incomplete=!!(x.warnings?.length||c.unsupported?.length),req=['Str','Dex','Int'].some(k=>shopNum(o,k)!==null&&shopNum(o,'Req'+k)!==null&&o[k]<o['Req'+k]);
  const reason=[];if(raw.crit===0)reason.push('O anúncio tem 0% de chance crítica na arma. Confira o crítico efetivo da habilidade abaixo.');if(delta('CritChance')<0)reason.push('O crítico efetivo perdeu '+fmt(-delta('CritChance'))+' pontos percentuais.');if(delta('Speed')<0)reason.push('A frequência de uso da habilidade caiu.');if(req)reason.push('Há requisitos de atributos insuficientes no cenário simulado. O requisito pode ser de um item ou gema da build.');if(incomplete)reason.push('A importação é estimada ou tem modificadores não interpretados. Não atribua toda a diferença à arma até conferir os dados.');
  const rawBody=rawRow('dps','DPS total')+rawRow('physical','DPS físico')+rawRow('elemental','DPS elemental')+rawRow('crit','Crítico na arma','%')+rawRow('speed','Ataques/s');
  const price=x.price!==''&&x.price!=null?fmt(Number(x.price))+' '+(SHOP_CURRENCY[r.currency]||r.currency||''):'';
  return '<div class="trade-comparison"><div class="trade-heading"><h3>Impacto na build</h3><small>'+esc(skill)+' · mesmas configurações do PoB2</small></div><div class="trade-items">'+artCard('EQUIPADO',r.market.currentItem||(current?itemName(current):'Equipamento atual'),current,'')+artCard('CANDIDATO',c.name||'Item novo',{text:x.normalized||''},price)+'</div><div class="trade-condition '+(incomplete||req?'trade-caution':'')+'">'+(incomplete||req?'Simulação com ressalvas — confira antes de comprar.':'Resultado calculado pelo PoB2')+'</div>'+meter('TotalDPS','DPS da habilidade')+meter('EnergyShield','Escudo de energia')+
   (rawBody?'<section class="trade-metric-group trade-raw"><h4>Dados brutos do anúncio</h4><small>Não são o DPS da habilidade. — significa que o dado não foi informado.</small><div class="trade-data-row trade-data-head"><span></span><span>Atual</span><span>Novo</span></div>'+rawBody+'</section>':'')+
   (reason.length?'<section class="trade-explain"><h4>O que pode explicar a diferença?</h4><ul>'+reason.map(v=>'<li>'+esc(v)+'</li>').join('')+'</ul></section>':'')+
   group('Dano e crítico',combat)+group('Defesas',defense)+group('Mana e Spirit',sustain)+group('Atributos',attrib)+'<details class="trade-details"><summary>Mais métricas do motor</summary>'+group('Afecções e dano máximo suportado',SHOP_METRICS.filter(([k])=>![...combat,...defense,...sustain,...attrib,['TotalDPS']].some(([used])=>used===k)).map(([k,l])=>[k,l,k==='ShockChance'?'%':'']))+'</details>'+
   (checks.length?'<details class="trade-alerts" open><summary>Alertas da simulação ('+checks.length+')</summary><ul>'+checks.map(v=>'<li>'+esc(v)+'</li>').join('')+'</ul></details>':'')+
   (c.unsupported?.length?'<details class="trade-alerts"><summary>Modificadores sinalizados pelo motor</summary><pre>'+esc(c.unsupported.map(v=>typeof v==='string'?v:JSON.stringify(v)).join('\n'))+'</pre></details>':'')+
   (x.text?'<details class="trade-details"><summary>Anúncio original</summary><pre>'+esc(x.text)+'</pre></details>':'')+(x.normalized?'<details class="trade-details"><summary>Texto interpretado pelo PoB2</summary><pre>'+esc(x.normalized)+'</pre></details>':'')+'</div>';
 }
 function resultHtml(r){if(!r)return '';return marketComparison(r,r.market.candidates[0],selectedBuild()?.equipment?.find(i=>i.slot===r.market.slot))}
 function dockRender(b){
  const el=$('wTrade');if(!el)return;
  const current=b?.equipment?.find(i=>i.slot===dockDraft.slot),rows=shopRows(b);
  if(!rows.some(r=>r[0]===dockDraft.slot))dockDraft.slot='Body Armour';
  const groups=b?.skills?calcGroups(b):[];if(!groups.some(g=>String(g.id)===String(dockDraft.group)))dockDraft.group=String(groups.find(g=>g.id===+b?.character?.mainSocketGroup)?.id||groups[0]?.id||'');
  el.innerHTML='<div class="panel trade-dock-panel"><div class="row space"><h2>Trade rápido</h2><button id="wAdvanced" class="quiet w-compact">Avançado</button></div>'+
   (shopEligible(b)?'<button type="button" class="wide" id="wMarket">Pesquisar no mercado</button>':'')+
   '<label>Equipamento<select id="wTradeSlot">'+shopOptions(rows.map(x=>x.slice(0,2)),dockDraft.slot)+'</select></label>'+
   (current?'<div class="trade-equipped">'+itemImg(artFor(current),itemName(current),slots.find(s=>s[0]===dockDraft.slot)?.[3]||'◇')+'<div><small>Equipado</small><b>'+esc(itemName(current))+'</b></div></div>':'')+
   (groups.length?'<label>Habilidade para comparar<select id="wTradeGroup">'+shopOptions(groups.map(g=>[String(g.id),g.name]),dockDraft.group)+'</select></label><small>O grupo principal importado do PoB2 é selecionado por padrão; você pode trocar para outra habilidade da build.</small>':'')+
   '<label>Link oficial<input id="wTradeUrl" type="url" placeholder="https://www.pathofexile.com/trade2/…" value="'+esc(dockDraft.url)+'"></label><div class="trade-field-actions"><button type="button" id="wPasteUrl">Colar link</button><button type="button" id="wClearUrl">Limpar link</button></div><button id="wOpenLink" class="w-compact">Abrir pesquisa ↗</button>'+
   '<label>Item copiado do Trade ou Overlay<textarea id="wTradeText" rows="4" placeholder="Cole o anúncio em português ou inglês">'+esc(dockDraft.text)+'</textarea></label><div class="trade-field-actions"><button type="button" id="wPasteText">Colar item</button><button type="button" id="wClearText">Limpar item</button></div>'+
   '<div class="row"><label style="flex:1">Preço (opcional)<input id="wTradePrice" type="number" min="0.01" step="any" value="'+esc(dockDraft.price)+'"></label><label style="flex:1">Moeda<select id="wTradeCurrency">'+shopOptions(Object.entries(SHOP_CURRENCY),dockDraft.currency)+'</select></label></div>'+
   '<button id="wCompare" class="primary wide" '+(!shopEligible(b)||dockBusy?'disabled':'')+'>'+(dockBusy?'Calculando…':'Comparar com equipado')+'</button>'+
   '<button id="wBatchOffers" class="wide" '+(!shopEligible(b)||dockBusy?'disabled':'')+'>Importar lista e classificar ofertas</button>'+
   (!shopEligible(b)?'<small>Importe um snapshot PoB2 com XML original para calcular.</small>':'')+
   '<p class="muted" style="margin:0"><small>Cole o anúncio completo, inclusive preço. O Lab aceita bases e modificadores PT-BR reconhecidos; conversões estimadas exibem alertas. Não acessamos automaticamente anúncios, sessão ou cookies do jogo.</small></p><div id="wDockOutput" aria-live="polite">'+(dockError?'<p class="notice">'+esc(dockError)+'</p>':'')+resultHtml(dockResult)+'</div></div>';
  bindArt(el);
  if(!artCatalog&&!artPromise)getArt().then(d=>{if(d&&selectedBuild()===b&&!dockBusy&&el.isConnected){captureDock();dockRender(b)}});
  $('wTradeSlot').onchange=()=>{captureDock();dockResult=null;dockError='';dockRender(b)};
  if($('wTradeGroup'))$('wTradeGroup').onchange=()=>{captureDock();dockResult=null;dockError='';dockRender(b)};
  const resetOutput=()=>{dockResult=null;dockError='';$('wDockOutput').innerHTML=''};
  const setNotice=message=>{$('wDockOutput').innerHTML='<p class="notice">'+esc(message)+'</p>'};
  const importText=()=>{if(!$('wTradeText').value.trim())return;try{const p=shopOfferFromText($('wTradeText').value);if(p.price){$('wTradePrice').value=p.price;$('wTradeCurrency').value=p.currency;}if(p.url)$('wTradeUrl').value=p.url;captureDock();if(p.warnings?.length)setNotice(p.warnings[0])}catch(e){setNotice(e.message)}};
  for(const id of ['wTradeUrl','wTradeText','wTradePrice','wTradeCurrency'])$(id).oninput=()=>{if(id==='wTradeText')$('wTradePrice').value='';captureDock();resetOutput()};
  $('wTradeText').onchange=importText;
  const clearField=id=>{const field=$(id);field.value='';if(id==='wTradeText')$('wTradePrice').value='';captureDock();resetOutput();field.focus()};
  async function pasteField(id){
   const field=$(id);try{
    if(!navigator.clipboard?.readText)throw Error('Clipboard unavailable');
    let value=await navigator.clipboard.readText();
    if(!field.isConnected)return;
    if(!value.trim()){setNotice('Área de transferência vazia. Copie o link ou o anúncio primeiro.');return}
    if(id==='wTradeUrl'){
     const link=value.split(/\r?\n/).map(s=>s.trim()).find(s=>/^https?:\/\//i.test(s));if(!link)throw Error('Link não encontrado');
     try{value=shopOfficialLink(link);if(!value)throw Error()}catch{setNotice('Copie um link oficial de pesquisa do Trade.');return}
    }
    field.value=value.trim();if(id==='wTradeText')$('wTradePrice').value='';captureDock();resetOutput();if(id==='wTradeText')importText();
   }catch(e){if(!field.isConnected)return;field.focus();setNotice(id==='wTradeUrl'&&e.message==='Link não encontrado'?'Copie um link oficial de pesquisa do Trade.':'O navegador não liberou a área de transferência. Toque e segure no campo e escolha Colar.')}
  }
  $('wPasteUrl').onclick=()=>pasteField('wTradeUrl');$('wClearUrl').onclick=()=>clearField('wTradeUrl');
  $('wPasteText').onclick=()=>pasteField('wTradeText');$('wClearText').onclick=()=>clearField('wTradeText');
  $('wOpenLink').onclick=()=>{try{captureDock();const url=shopOfficialLink(dockDraft.url);if(!url)throw Error('Cole um link de pesquisa do Trade.');window.open(url,'_blank','noopener,noreferrer')}catch(e){dockError=e.message;dockRender(b)}};
  if($('wMarket'))$('wMarket').onclick=()=>{captureDock();openExileMarket(dockDraft.slot)};
  $('wAdvanced').onclick=()=>{captureDock();shopModal(dockDraft.slot)};
  $('wBatchOffers').onclick=()=>{captureDock();if(!shopEligible(b)||dockBusy)return;if(!shopDraft||shopDraft.build!==b)shopDraft=shopNew(b,dockDraft.slot);else if(shopDraft.slot!==dockDraft.slot)shopSlotChange(shopDraft,dockDraft.slot);shopDraft.currency=dockDraft.currency;shopDraft.target='inherit';if(dockDraft.group)shopDraft.group=+dockDraft.group;if(dockDraft.url){try{shopDraft.url=shopOfficialLink(dockDraft.url)}catch{}}shopOpenBatch()};
  $('wCompare').onclick=async()=>{
   if(dockBusy||!shopEligible(b))return;captureDock();dockError='';dockResult=null;
   let timeout,ctl;
   try{
    const d=shopNew(b,dockDraft.slot);d.currency=dockDraft.currency;d.target='inherit';if(dockDraft.group)d.group=+dockDraft.group;
    const parsed=shopOfferFromText(dockDraft.text);if(parsed.currency&&!dockDraft.price){dockDraft.currency=parsed.currency;d.currency=parsed.currency;dockDraft.price=parsed.price;}if(parsed.url)dockDraft.url=parsed.url;const items=shopBudgetCandidates([{text:dockDraft.text,price:dockDraft.price,url:dockDraft.url}],d).included;
    dockBusy=true;dockRender(b);ctl=new AbortController();timeout=setTimeout(()=>ctl.abort(),55000);
    const res=await fetch('/api/calculate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({xml:b.originalXML,group:+d.group,overrides:{},market:{slot:d.slot,items:items.map(x=>x.normalized)}}),signal:ctl.signal});
    const r=await res.json();if(!res.ok)throw Error(r.error||'Falha do motor.');
    if(r.engine?.commit!==CALC_COMMIT||r.buildHash!==await hashXML(b.originalXML)||r.mainGroup!==+d.group||r.market?.slot!==d.slot||r.market.candidates?.length!==1)throw Error('Resposta não corresponde à build original.');
    if(selectedBuild()===b&&dockDraft.slot===d.slot&&(!dockDraft.group||+dockDraft.group===+d.group)&&dockDraft.text.trim()===items[0].text.trim())dockResult={...r,items,priceLimit:'',currency:d.currency};
   }catch(e){if(selectedBuild()===b)dockError=e.name==='AbortError'?'Tempo de cálculo excedido. Tente novamente.':e.message}
   finally{clearTimeout(timeout);dockBusy=false;dockRender(selectedBuild())}
  };
 }
 function workspaceLayout(){
  const b=selectedBuild(),content=$('content');if(graphInstance){graphInstance.destroy();graphInstance=null}
  if(!$('wTrade')){const shell=document.createElement('div');shell.className='workspace-shell';content.before(shell);shell.append(content);const aside=document.createElement('aside');aside.id='wTrade';aside.className='workspace-dock';shell.append(aside)}
  if(dockState!==b){dockState=b;dockDraft.group='';dockResult=null;dockError=''}if(routeBuild!==b){routeBuild=b;routeResult=null;routeNotice=''}
  const header=document.querySelector('header'),nav=$('tabs'),main=document.querySelector('main');header.classList.add('i-header');nav.classList.add('workspace-nav');if(nav.parentElement!==header)header.insertBefore(nav,$('settings'));
  const mark=header.querySelector('.brand-mark');mark.textContent='✦';header.querySelector('.brand b').innerHTML='EXILE<span>LAB</span>';header.querySelector('.brand small').textContent='IMPERIAL EDITION';
  const more=document.createElement('details'),summary=document.createElement('summary'),menu=document.createElement('div');summary.textContent='Mais ▾';menu.className='w-more';more.append(summary,menu);
  for(const btn of [...nav.children]){const t=btn.dataset.tab;if(['Progressão','Passivas','Equipamentos'].includes(t)){if(t===tab)summary.textContent=t+' ▾';menu.append(btn)}else{btn.textContent=t==='Laboratório'?'Combate & Lab':t}}nav.append(more);
  main.classList.toggle('i-has-build',!!b);const hero=main.querySelector('.hero');if(!hero.parentElement.classList.contains('i-intro')){const intro=document.createElement('div');intro.className='i-intro';hero.before(intro);intro.append(hero,$('home'))}
  hero.innerHTML='<div class="eyebrow">Laboratório de build</div><h1>Planejamento <span>'+esc(b?.character?.className==='Monk'&&b?.character?.ascendClassName==='Invoker'?'Froststorm':'de build')+'</span></h1><p class="muted">'+(b?esc(buildLabel(b))+' · '+esc(origin(b)):'Importe um snapshot do Path of Building 2')+'</p>';
  document.querySelector('footer').firstChild.textContent='ExileLab · Imperial Edition · Dados locais · ';
  content.parentElement.classList.toggle('i-overview-shell',tab==='Visão geral');
  if(tab==='Visão geral'||tab==='Passivas'){
   if(tab==='Visão geral'){
    const panels=[...content.querySelectorAll(':scope > .panel')];const overview=panels.find(p=>p.querySelector('h2')?.textContent==='Visão geral');
    if(b&&overview){overview.classList.add('i-summary');const grid=overview.querySelector('.grid');if(grid){const cards=document.createElement('div');cards.innerHTML=metricCards(b);grid.replaceWith(cards.firstElementChild)}let resist=$('resists');if(resist){resist.className='quiet i-resist-detail';resist.textContent='Ver resistências e caos'}overview.querySelector('.row.space')?.classList.add('i-summary-actions');}
    const management=panels.find(p=>p.querySelector('h2')?.textContent==='Gerenciar build');let mgmt=null;if(management){mgmt=document.createElement('details');mgmt.className='w-management panel';const s=document.createElement('summary');s.textContent='Gerenciar build · versões, anotações e exportação';mgmt.append(s,...Array.from(management.children).filter(x=>x.tagName!=='H2'));management.replaceWith(mgmt)}
    const board=document.createElement('div');board.className='i-board';board.innerHTML=treeHtml(b)+gearColumn(b);if(mgmt)mgmt.before(board);else content.append(board);
    const below=document.createElement('div');below.className='i-bottom';if(b)below.innerHTML=goalsHtml(b);if(planCompatible(b))below.insertAdjacentHTML('beforeend',targetsHtml(b));board.append(below);board.querySelector('#iGearColumn').append($('wTrade'));
    if($('iCombat'))$('iCombat').onclick=calcModal;if($('iScenario'))$('iScenario').onclick=scenarioModal;if($('iOptimize'))$('iOptimize').onclick=passiveOptModal;
    bindDolls(b);getArt().then(()=>{const live=$('iGearColumn');if(live&&live===board.querySelector('#iGearColumn')&&b===selectedBuild()){const dock=$('wTrade');if(dock)content.parentElement.append(dock);live.outerHTML=gearColumn(b);if(dock)$('iGearColumn').append(dock);bindDolls(b)}});
   }else content.insertAdjacentHTML('beforeend','<div class="i-passive-board">'+treeHtml(b)+'</div>');
   const canvas=$('wCanvas');$('wOptimize').onclick=()=>passiveOptModal();$('wCombined').onclick=()=>scenarioModal();$('wRouteCalc').onclick=()=>calculateRoute(b);updateRouteResult();
   getTree().then(d=>{if(canvas.isConnected)graphInstance=graph(canvas,d,b)}).catch(e=>{if(canvas.isConnected)$('wNodeDetail').textContent='Não foi possível carregar o mapa: '+e.message+'. A otimização nativa continua disponível.'});
   document.querySelectorAll('[data-wpreset]').forEach(btn=>btn.onclick=async()=>{const cap=+btn.dataset.wpreset;try{captureDock();dockDraft.slot='Body Armour';dockDraft.currency='divine';dockDraft.url=await preset(cap,b);dockResult=null;dockError='';dockRender(b);$('wTrade').scrollIntoView({block:'nearest',behavior:'smooth'});$('wTradeUrl').focus({preventScroll:true})}catch(e){dockError=e.message;dockRender(b)}});
  }
  if(tab==='Equipamentos'){renderItemRows(b);getArt().then(()=>{if(tab==='Equipamentos'&&b===selectedBuild())renderItemRows(b)})}
  dockRender(b);
 }
 window.exileTradeComparison=marketComparison;
 window.exileTradeBindArt=bindArt;
 const originalRender=render;
 render=function(){captureDock();const dock=$('wTrade'),shell=$('content')?.parentElement;if(dock&&shell&&dock.parentElement!==shell)shell.append(dock);originalRender();workspaceLayout()};
 render();
})();
