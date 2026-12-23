/* ExileLab workspace v0.9. All imported character data stays in the browser.
 * The map is generated from the pinned PoB2 engine, not a reconstruction. */
(() => {
 'use strict';
 const COMMON=[41372,6715,116,29408], ROUTES={mana:[...COMMON,31888],shield:[...COMMON,3215]};
 const CI=[59538,47976,14446,61403,56349];
 const FALLBACK={41372:'Energy Shield / Mana Regeneration',6715:'Energy Shield / Mana Regeneration',116:'Insightfulness',29408:'Mana Cost Efficiency',31888:'Mana Cost Efficiency',3215:'Melding'};
 const color={allocated:'#78c5a2',route:'#f3cb79',future:'#87aedd',normal:'#64717c',edge:'#303b46'};
 let routeChoice='mana', treePromise, treeData, graphInstance, dockDraft={slot:'Body Armour',url:'',text:'',price:'',currency:'divine'},dockState=null,dockResult=null,dockError='',dockBusy=false;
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
   for(const id of [...ROUTES.mana,...ROUTES.shield,...CI])if(!d.byId.has(id))throw Error('Rota ausente no catálogo.');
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
 function routeHtml(b){
  const allowed=planCompatible(b);
  return '<div class="w-route-grid"><button data-wroute="mana" class="'+(routeChoice==='mana'?'chosen':'')+'"><b>Mana estável · 5 pontos</b><br><small>Insightfulness + 2 nós de eficiência. Prioridade atual.</small></button><button data-wroute="shield" class="'+(routeChoice==='shield'?'chosen':'')+'"><b>Mais Energy Shield · 5 pontos</b><br><small>Insightfulness + eficiência + Melding (−10% mana máxima).</small></button></div>'+
   '<p class="muted">Plano do Monge/Invoker. '+(allowed?'Nós já alocados ficam marcados; os pontos restantes são conferidos pelo mapa.':'Importe uma build de Monge na versão 1_0 para conferir o caminho.')+'</p>'+
   '<div id="wRouteNodes" class="w-node-list"></div><p id="wRouteStatus" class="muted" role="status"></p>'+
   '<details><summary>Próximo objetivo: Chaos Inoculation</summary><p>Rota futura, não incluída nos cinco pontos. Ative somente após garantir ES suficiente (meta conservadora: 4.000–4.500), resistências elementais de 75% e proteção contra outros tipos de dano. CI concede imunidade ao caos, não imunidade universal a dano físico ou de sangramento.</p><button id="wCi" class="w-compact">Mostrar objetivo no mapa</button></details>';
 }
 function treeHtml(b){
  return '<section class="panel w-tree" id="wTree"><div class="w-tree-header"><h2>Árvore de passivas</h2><button id="wCombined" class="primary w-compact">Simulação combinada</button><button id="wOptimize" class="w-compact">Simular passivas</button><a class="w-mobile-trade shop-link" href="#wTrade">Trade ↓</a></div>'+
   '<p class="muted">Mapa completo do PoB2. Clique num nó para ver seus efeitos; use o zoom e arraste para navegar. O mapa não altera a build.</p>'+
   '<div class="w-tree-tools"><button id="wFull">Visão completa</button><button id="wFocus">Minha árvore</button><button id="wRouteFocus">Próximos 5</button><button id="wZoomIn" aria-label="Aproximar">＋</button><button id="wZoomOut" aria-label="Afastar">−</button><button id="wPan" aria-pressed="false">Mover no toque</button><input id="wSearch" type="search" placeholder="Buscar passiva / ID" aria-label="Buscar passiva" style="max-width:220px"><button id="wSearchGo">Buscar</button></div>'+
   '<div class="w-legend"><span><i style="background:'+color.allocated+'"></i>Alocado</span><span><i style="background:'+color.route+'"></i>Rota de 5 pontos</span><span><i style="background:'+color.future+'"></i>CI futuro</span><span><i style="background:'+color.normal+'"></i>Disponível</span></div>'+
   '<div class="w-canvas-wrap"><canvas class="w-tree-canvas" id="wCanvas" aria-label="Mapa da árvore de passivas"></canvas></div><div class="w-node-detail" id="wNodeDetail" role="status">Carregando catálogo de passivas…</div>'+
   '<h3>Rota recomendada · nível 63–68</h3>'+routeHtml(b)+
   '<small>Dados: <a href="https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2" target="_blank" rel="noopener">Path of Building Community</a> · <a href="/pob-license.md" target="_blank" rel="noopener">licença</a>. As conexões são do motor; os segmentos são representados por linhas retas.</small></section>';
 }
 function graph(canvas,data,b){
  const allocated=idsOf(b),compatible=planCompatible(b),asc=b?.character?.ascendClassName||'';
  const all=data.nodes.filter(n=>!n.asc||n.asc===asc||allocated.has(n.id));
  const byId=new Map(all.map(n=>[n.id,n])),ctx=canvas.getContext('2d');
  let width=1,height=1,zoom=1,x=0,y=0,chosen=null,drag=null,showCI=false,initialized=false;
  const detail=$('wNodeDetail'),routeStatus=$('wRouteStatus');
  const worldToScreen=n=>[n.x*zoom+x,n.y*zoom+y];
  const bounds=nodes=>{if(!nodes.length)return null;return {minX:Math.min(...nodes.map(n=>n.x)),minY:Math.min(...nodes.map(n=>n.y)),maxX:Math.max(...nodes.map(n=>n.x)),maxY:Math.max(...nodes.map(n=>n.y))}};
  const fit=nodes=>{const bb=bounds(nodes)||bounds(all);if(!bb)return;zoom=Math.min((width-48)/Math.max(bb.maxX-bb.minX,500),(height-48)/Math.max(bb.maxY-bb.minY,500));zoom=Math.max(.002,Math.min(zoom,3));x=width/2-(bb.minX+bb.maxX)/2*zoom;y=height/2-(bb.minY+bb.maxY)/2*zoom;draw()};
  const focusRoute=()=>fit(compatible?all.filter(n=>plan().includes(n.id)||plan().some(id=>data.byId.get(id)?.links.includes(n.id))):all);
  const focusCurrent=()=>fit(compatible?all.filter(n=>allocated.has(n.id)||plan().includes(n.id)):all);
  function draw(){
   if(!ctx)return;ctx.clearRect(0,0,width,height);
   const route=new Set(compatible?plan():[]),future=new Set(compatible&&showCI?CI:[]);
   const status=id=>allocated.has(id)?'allocated':route.has(id)?'route':future.has(id)?'future':'normal';
   const pos=new Map(all.map(n=>[n.id,worldToScreen(n)]));
   for(const n of all){const [a,b]=pos.get(n.id);for(const id of n.links){if(id<=n.id||!byId.has(id))continue;const [c,d]=pos.get(id);if(Math.max(a,c)<-15||Math.min(a,c)>width+15||Math.max(b,d)<-15||Math.min(b,d)>height+15)continue;const n1=status(n.id),n2=status(id);ctx.strokeStyle=n1==='allocated'&&n2==='allocated'?color.allocated:(n1==='route'&&['route','allocated'].includes(n2)||n2==='route'&&['route','allocated'].includes(n1))?color.route:n1==='future'&&['future','allocated'].includes(n2)||n2==='future'&&['future','allocated'].includes(n1)?color.future:color.edge;ctx.lineWidth=ctx.strokeStyle===color.edge?.8:1.8;ctx.beginPath();ctx.moveTo(a,b);ctx.lineTo(c,d);ctx.stroke()}}
   for(const n of all){const [a,b]=pos.get(n.id);if(a<-20||a>width+20||b<-20||b>height+20)continue;const type=status(n.id),big=['Notable','Keystone','Socket','ClassStart','AscendClassStart'].includes(n.kind);const r=Math.max(big?3.2:2,Math.min(big?9:6,zoom*(big?38:23)));ctx.beginPath();ctx.arc(a,b,r,0,Math.PI*2);ctx.fillStyle=color[type];ctx.globalAlpha=type==='normal'?.65:1;ctx.fill();ctx.globalAlpha=1;if(chosen===n.id||route.has(n.id)){ctx.strokeStyle=chosen===n.id?'#fff':color.route;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(a,b,r+3,0,Math.PI*2);ctx.stroke()}if(zoom>.2&&(route.has(n.id)||chosen===n.id)){ctx.fillStyle='#e9e3d7';ctx.font='11px sans-serif';ctx.fillText(n.name,a+r+5,b-4)}}
  }
  function display(id){const n=data.byId.get(id);if(!n)return;chosen=id;detail.innerHTML='<b>'+esc(n.name)+'</b> <small> #'+id+' · '+esc(n.kind)+(allocated.has(id)?' · Alocado':compatible&&plan().includes(id)?' · Rota recomendada':'')+'</small>'+(n.stats.length?n.stats.map(s=>'<p>'+esc(s)+'</p>').join(''):'<p class="muted">Sem descrição de modificador.</p>');draw()}
  function refreshRoute(){
   const route=plan();const steps=compatible?validateRoute(data,allocated,route):[];
   $('wRouteNodes').innerHTML=route.map((id,i)=>{const step=steps[i];return '<button data-wnode="'+id+'" class="'+(step?.done?'done':'')+'">'+(step?.done?'✓ ':i+1+' · ')+esc(nodeName(id))+'<small>#'+id+(step&&!step.connected?' · sem conexão':'')+'</small></button>'}).join('');
   routeStatus.textContent=!compatible?'Importe uma árvore compatível para validar os cinco pontos.':steps.some(s=>!s.connected)?'A rota não está totalmente conectada à build importada. Abra Simular passivas para recalcular antes de gastar pontos.':steps.filter(s=>!s.done).length+' novos pontos conectados à alocação importada.';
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
  canvas.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();const rect=canvas.getBoundingClientRect();zoomBy(e.deltaY<0?1.22:1/1.22,e.clientX-rect.left,e.clientY-rect.top)},{passive:false});
  $('wFull').onclick=()=>fit(all);$('wFocus').onclick=focusCurrent;$('wRouteFocus').onclick=focusRoute;$('wZoomIn').onclick=()=>zoomBy(1.4);$('wZoomOut').onclick=()=>zoomBy(1/1.4);
  $('wPan').onclick=()=>{const toggle=canvas.classList.toggle('pan');$('wPan').setAttribute('aria-pressed',String(toggle));$('wPan').textContent=toggle?'Liberar rolagem':'Mover no toque'};
  $('wCi').onclick=()=>{if(!compatible)return;showCI=true;fit(all.filter(n=>CI.includes(n.id)||CI.some(id=>data.byId.get(id)?.links.includes(n.id))))};
  function search(){const q=$('wSearch').value.trim().toLowerCase();if(!q)return;const n=all.find(n=>String(n.id)===q.replace(/^#/,'')||n.name.toLowerCase()===q)||all.find(n=>n.name.toLowerCase().includes(q));if(!n){detail.textContent='Nenhum nó encontrado.';return}fit(all.filter(v=>v.id===n.id||n.links.includes(v.id)));display(n.id)}
  $('wSearchGo').onclick=search;$('wSearch').onkeydown=e=>{if(e.key==='Enter')search()};
  document.querySelectorAll('[data-wroute]').forEach(el=>el.onclick=()=>{routeChoice=el.dataset.wroute;document.querySelectorAll('[data-wroute]').forEach(btn=>btn.classList.toggle('chosen',btn.dataset.wroute===routeChoice));refreshRoute();focusRoute()});
  resize();refreshRoute();detail.textContent='Clique em uma passiva para consultar seus modificadores. Ctrl + roda também aproxima ou afasta.';
  return {destroy:()=>observer.disconnect()};
 }
 function targetsHtml(b){
  const c=b?.equipment?.find(i=>i.slot==='Body Armour');
  return '<section class="panel" id="wTargets"><div class="row space"><h2>Próxima compra: peitoral</h2><span class="tag">Vile Robe · nível 65</span></div>'+
   (c?'<p class="muted">Equipado: '+esc(itemName(c))+' · ES total da build: '+currentStat(b,'EnergyShield')+'</p>':'')+
   '<div class="w-target-grid"><article><h3>Transição · até 1 Divine</h3><ul><li>450–650 Energy Shield local</li><li>25–35 Intelligence, conforme requisitos</li><li>Resistências de fogo, gelo e raio</li><li>Spirit suficiente para manter as reservas</li></ul><button class="wide" data-wpreset="1">Buscar filtros</button></article>'+
   '<article><h3>Durável · até 5 Divines</h3><ul><li>750+ Energy Shield local (ideal 850–950+)</li><li>Intelligence 30+ e boas resistências</li><li>Verificar nível exigido após afixos</li><li>Confirmar reservas e atributos no PoB2</li></ul><button class="wide primary" data-wpreset="5">Buscar filtros</button></article></div>'+
   '<p class="muted">Meta: 75% em cada resistência elemental após penalidades; 4.000–4.500 ES antes de Chaos Inoculation. A base Vile Robe exige 121 Intelligence. Preço e disponibilidade precisam ser conferidos no Trade; não são cotações ao vivo. Se o equipamento novo substituir Spirit, confirme a configuração de ascendência.</p></section>';
 }
 function preset(cap,b){
  // Keep price and level explicit; never imply that the search contains a listing.
  const lev=Math.max(65,Math.min(85,Number(b?.character?.level)||65));
  const q={status:{option:'available'},filters:{type_filters:{filters:{category:{option:'armour.chest'},rarity:{option:'rare'}}},req_filters:{filters:{lvl:{max:lev}}},equipment_filters:{filters:{es:{min:cap===1?450:750}}},trade_filters:{filters:{price:{option:'divine',max:cap}}}},stats:[{type:'and',filters:[{id:'explicit.stat_328541901',value:{min:cap===1?25:30}}]}]};
  return shopUrl('Conquerors of Wraeclast',q);
 }
 function captureDock(){if(!$('wTradeSlot'))return;for(const [key,id] of Object.entries({slot:'wTradeSlot',url:'wTradeUrl',text:'wTradeText',price:'wTradePrice',currency:'wTradeCurrency'}))dockDraft[key]=$(id).value}
 function resultHtml(r){
  if(!r)return '';const c=r.market.candidates[0],a=r.market.baseline,o=c.output;
  if(c.error)return '<p class="notice">'+esc(c.error)+'</p>';
  const fields=[['TotalDPS','DPS'],['EnergyShield','ES'],['Mana','Mana'],['ManaRegenRecovery','Regen/s'],['ManaPerSecondCost','Custo/s'],['SpiritUnreserved','Spirit livre'],['Int','Int'],['Str','For'],['Dex','Des'],['FireResist','Fogo %'],['ColdResist','Gelo %'],['LightningResist','Raio %']];
  const warnings=shopWarnings(r,c);
  for(const k of ['Fire','Cold','Lightning'])if(num(o[k+'Resist'])&&o[k+'Resist']<75)warnings.push('Resistência '+({Fire:'fogo',Cold:'gelo',Lightning:'raio'})[k]+' abaixo de 75%.');
  return '<div class="w-result"><h3>'+esc(c.name||'Item novo')+'</h3><small>'+esc(r.selectedSkill?.name||'Habilidade principal')+' · configuração do PoB original</small><table><thead><tr><th></th><th>Atual</th><th>Novo</th><th>Δ</th></tr></thead><tbody>'+fields.map(([k,l])=>{const va=shopNum(a,k),vo=shopNum(o,k),d=va===null||vo===null?null:vo-va;return '<tr><td>'+l+'</td><td>'+fmt(va)+'</td><td>'+fmt(vo)+'</td><td class="'+(!num(d)||!d?'':(k==='ManaPerSecondCost'?d<0:d>0)?'w-go':'w-bad')+'">'+fmtDelta(d)+'</td></tr>'}).join('')+'</tbody></table>'+(warnings.length?'<ul class="notice">'+warnings.map(w=>'<li>'+esc(w)+'</li>').join('')+'</ul>':'<p class="muted">Sem alertas detectados pelo motor; confira os requisitos no jogo.</p>')+'</div>';
 }
 function dockRender(b){
  const el=$('wTrade');if(!el)return;
  const current=b?.equipment?.find(i=>i.slot===dockDraft.slot),rows=shopRows(b);
  if(!rows.some(r=>r[0]===dockDraft.slot))dockDraft.slot='Body Armour';
  el.innerHTML='<div class="panel"><div class="row space"><h2>Trade rápido</h2><button id="wAdvanced" class="quiet w-compact">Avançado</button></div>'+
   '<label>Equipamento<select id="wTradeSlot">'+shopOptions(rows.map(x=>x.slice(0,2)),dockDraft.slot)+'</select></label>'+
   (current?'<small>Equipado: <b>'+esc(itemName(current))+'</b></small>':'')+
   '<label>Link oficial<input id="wTradeUrl" type="url" placeholder="https://www.pathofexile.com/trade2/…" value="'+esc(dockDraft.url)+'"></label><button id="wOpenLink" class="w-compact">Abrir pesquisa ↗</button>'+
   '<label>Item copiado do Trade ou Overlay<textarea id="wTradeText" rows="4" placeholder="Cole o texto completo do item (inglês)">'+esc(dockDraft.text)+'</textarea></label>'+
   '<div class="row"><label style="flex:1">Preço (opcional)<input id="wTradePrice" type="number" min="0.01" step="any" value="'+esc(dockDraft.price)+'"></label><label style="flex:1">Moeda<select id="wTradeCurrency">'+shopOptions(Object.entries(SHOP_CURRENCY),dockDraft.currency)+'</select></label></div>'+
   '<button id="wCompare" class="primary wide" '+(!shopEligible(b)||dockBusy?'disabled':'')+'>'+(dockBusy?'Calculando…':'Comparar com equipado')+'</button>'+
   (!shopEligible(b)?'<small>Importe um snapshot PoB2 com XML original para calcular.</small>':'')+
   '<p class="muted" style="margin:0"><small>O link abre a pesquisa; para calcular, cole o item. Não acessamos automaticamente anúncios, sessão ou cookies do jogo.</small></p><div id="wDockOutput" aria-live="polite">'+(dockError?'<p class="notice">'+esc(dockError)+'</p>':'')+resultHtml(dockResult)+'</div></div>';
  $('wTradeSlot').onchange=()=>{captureDock();dockResult=null;dockError='';dockRender(b)};
  for(const id of ['wTradeUrl','wTradeText','wTradePrice','wTradeCurrency'])$(id).oninput=()=>{captureDock();if(dockResult){dockResult=null;$('wDockOutput').innerHTML=''}};
  $('wOpenLink').onclick=()=>{try{captureDock();const url=shopOfficialLink(dockDraft.url);if(!url)throw Error('Cole um link de pesquisa do Trade.');window.open(url,'_blank','noopener,noreferrer')}catch(e){dockError=e.message;dockRender(b)}};
  $('wAdvanced').onclick=()=>{captureDock();shopModal(dockDraft.slot)};
  $('wCompare').onclick=async()=>{
   if(dockBusy||!shopEligible(b))return;captureDock();dockError='';dockResult=null;
   let timeout,ctl;
   try{
    const d=shopNew(b,dockDraft.slot);d.currency=dockDraft.currency;d.target='inherit';
    const items=shopBudgetCandidates([{text:dockDraft.text,price:dockDraft.price,url:dockDraft.url}],d).included;
    dockBusy=true;dockRender(b);ctl=new AbortController();timeout=setTimeout(()=>ctl.abort(),55000);
    const res=await fetch('/api/calculate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({xml:b.originalXML,group:+d.group,overrides:{},market:{slot:d.slot,items:items.map(x=>x.text.replace(/^(?:~(?:b\/o|price)|Price\s*:)[^\n]*$/gim,'').trim())}}),signal:ctl.signal});
    const r=await res.json();if(!res.ok)throw Error(r.error||'Falha do motor.');
    if(r.engine?.commit!==CALC_COMMIT||r.buildHash!==await hashXML(b.originalXML)||r.mainGroup!==+d.group||r.market?.slot!==d.slot||r.market.candidates?.length!==1)throw Error('Resposta não corresponde à build original.');
    if(selectedBuild()===b&&dockDraft.slot===d.slot&&dockDraft.text.trim()===items[0].text.trim())dockResult={...r,items,priceLimit:'',currency:d.currency};
   }catch(e){if(selectedBuild()===b)dockError=e.name==='AbortError'?'Tempo de cálculo excedido. Tente novamente.':e.message}
   finally{clearTimeout(timeout);dockBusy=false;dockRender(selectedBuild())}
  };
 }
 function workspaceLayout(){
  const b=selectedBuild(),content=$('content');if(graphInstance){graphInstance.destroy();graphInstance=null}
  if(!$('wTrade')){const shell=document.createElement('div');shell.className='workspace-shell';content.before(shell);shell.append(content);const aside=document.createElement('aside');aside.id='wTrade';aside.className='workspace-dock';shell.append(aside)}
  if(dockState!==b){dockState=b;dockResult=null;dockError=''}
  const nav=$('tabs');nav.classList.add('workspace-nav');
  const more=document.createElement('details'),summary=document.createElement('summary'),menu=document.createElement('div');summary.textContent='Mais ▾';menu.className='w-more';more.append(summary,menu);
  for(const btn of [...nav.children])if(['Progressão','Gemas','Economia'].includes(btn.dataset.tab)){if(btn.dataset.tab===tab)summary.textContent=tab+' ▾';menu.append(btn)}nav.append(more);
  if(tab==='Visão geral'||tab==='Passivas'){
   if(tab==='Visão geral'){
    // Retain all existing actions but make administration secondary.
    for(const panel of content.querySelectorAll('.panel'))if(panel.querySelector('h2')?.textContent==='Gerenciar build'){const details=document.createElement('details');details.className='w-management';const s=document.createElement('summary');s.textContent='Gerenciar build · anotações e exportação';details.append(s,...Array.from(panel.children).filter(x=>x.tagName!=='H2'));panel.replaceWith(details);content.append(details)}
    const mgmt=content.querySelector('.w-management'),holder=document.createElement('div');
    holder.innerHTML=targetsHtml(b)+treeHtml(b);
    if(mgmt)mgmt.before(holder);else content.append(holder);
   } else content.insertAdjacentHTML('beforeend',treeHtml(b));
   const canvas=$('wCanvas');$('wOptimize').onclick=()=>passiveOptModal();$('wCombined').onclick=()=>scenarioModal();
   getTree().then(d=>{if(canvas.isConnected)graphInstance=graph(canvas,d,b)}).catch(e=>{if(canvas.isConnected)$('wNodeDetail').textContent='Não foi possível carregar o mapa: '+e.message+'. A otimização nativa continua disponível.'});
   document.querySelectorAll('[data-wpreset]').forEach(btn=>btn.onclick=async()=>{const cap=+btn.dataset.wpreset;try{captureDock();dockDraft.slot='Body Armour';dockDraft.currency='divine';dockDraft.url=await preset(cap,b);dockResult=null;dockError='';dockRender(b);$('wTrade').scrollIntoView({block:'nearest',behavior:'smooth'});$('wTradeUrl').focus({preventScroll:true})}catch(e){dockError=e.message;dockRender(b)}});
  }
  dockRender(b);
 }
 const originalRender=render;
 render=function(){captureDock();originalRender();workspaceLayout()};
 render();
})();
