/* ExileLab v0.8 — passive optimizer. Only actual native PoB recalculations
   are sorted; candidate selection is deliberately bounded and transparent. */
(() => {
  'use strict';
  const ATTRS = ['Str','Dex','Int'], ATTR_NAMES={Str:'Strength',Dex:'Dexterity',Int:'Intelligence'};
  const ATTR_PT={Str:'Força',Dex:'Destreza',Int:'Inteligência'};
  const OBJECTIVES={balanced:'Equilíbrio',damage:'Dano',defense:'Defesa / Energy Shield',mana:'Mana',charges:'Cargas e afecções'};
  const KEYWORDS={
    damage:/damage|critical|attack speed|penetrat|accuracy|skill level|power charge/i,
    defense:/energy shield|life|evasion|armour|resistance|recharge|recovery|deflect|block/i,
    mana:/mana|cost efficiency|resource cost/i,
    charges:/charge|freeze|shock|electrocut|ailment|chill|combo/i,
  };
  const SAFE_ATTR = ['Strength','Dexterity','Intelligence'];
  const arr=v=>Array.isArray(v)?v:[];
  const numeric=v=>typeof v==='number'&&Number.isFinite(v);
  const nfmt=v=>numeric(v)?fmt(v):'—';
  const delta=(a,b)=>numeric(a)&&numeric(b)?b-a:null;
  const pc=(a,b)=>numeric(a)&&numeric(b)&&Math.abs(a)>1e-9?(b/a-1)*100:null;
  const sign=v=>numeric(v)?(v>0?'+':'')+fmt(v):'—';
  const statText=n=>[n?.name,...arr(n?.stats)].join(' ');
  const labelNode=n=>esc(n.name)+' <small>· #'+esc(n.id)+'</small>';
  const attrTitle=name=>ATTR_PT[ATTRS.find(k=>ATTR_NAMES[k]===name)]||name;
  function routeHtml(route) {
    return arr(route).map((n,i)=>'<div class="tile compact"><small>'+(i+1)+' · '+labelNode(n)+'</small><div>'+arr(n.stats).map(esc).join(' · ')+'</div></div>').join('')||'<p class="muted">Sem novos pontos na rota.</p>';
  }
  function readNumber(input,min,max,def) {
    if(input.value.trim()==='')return def;
    const n=Number(input.value);
    if(!Number.isInteger(n)||n<min||n>max)throw Error('Valor inválido: '+input.previousElementSibling?.textContent);
    return n;
  }
  function requirementRows(o,min={}) {
    return ATTRS.map(k=>{
      const allocated=o[k],required=o['Req'+k],desired=Math.max(numeric(required)?required:0,min[k]||0);
      return {k,allocated,required,desired,short:numeric(allocated)?Math.max(0,desired-allocated):null};
    });
  }
  function requirementStatus(o,min) {
    const rows=requirementRows(o,min);
    const unknown=rows.some(x=>x.short===null||!numeric(x.required));
    const deficit=rows.reduce((s,x)=>s+(x.short||0),0);
    const reservations=(numeric(o.SpiritUnreserved)&&o.SpiritUnreserved<0)||(numeric(o.ManaUnreserved)&&o.ManaUnreserved<0);
    const charges=['Power','Frenzy','Endurance'].some(k=>numeric(o[k+'Charges'])&&numeric(o[k+'ChargesMax'])&&o[k+'Charges']>o[k+'ChargesMax']);
    return {rows,unknown,deficit,reservations,charges,ok:!unknown&&!deficit&&!reservations&&!charges};
  }
  function requirementsHtml(o,min={}) {
    return '<div class="scroll compact"><table><tr><th>Atributo</th><th>Total</th><th>Req. PoB</th><th>Meta</th><th>Saldo</th></tr>'+
      requirementRows(o,min).map(x=>'<tr><td>'+ATTR_PT[x.k]+'</td><td>'+nfmt(x.allocated)+'</td><td>'+nfmt(x.required)+'</td><td>'+x.desired+'</td><td class="'+(x.short?'negative':'positive')+'">'+(numeric(x.allocated)?sign(x.allocated-x.desired):'—')+'</td></tr>').join('')+'</table></div>';
  }
  const manaNet=o=>numeric(o.ManaRegenRecovery)&&numeric(o.ManaPerSecondCost)?o.ManaRegenRecovery+(o.ManaLeechRateTotal||0)+(o.ManaOnHitRate||0)-o.ManaPerSecondCost:null;
  function relative(a,b,key,floor=1){return numeric(a[key])&&numeric(b[key])?(b[key]-a[key])/Math.max(Math.abs(a[key]),floor):0}
  function score(a,b,objective,netPoints=0){
    const damage=relative(a,b,'TotalDPS',1);
    const defense=(relative(a,b,'EnergyShield',500)+relative(a,b,'TotalEHP',1000)+relative(a,b,'Life',1000))/3;
    const resGain=['Fire','Cold','Lightning'].reduce((sum,k)=>sum+(numeric(a[k+'Resist'])&&numeric(b[k+'Resist'])?(Math.min(75,b[k+'Resist'])-Math.min(75,a[k+'Resist']))/225:0),0);
    const sustain=numeric(manaNet(a))&&numeric(manaNet(b))?(manaNet(b)-manaNet(a))/Math.max(a.ManaPerSecondCost||0,50):0;
    const charges=(['Power','Frenzy','Endurance'].reduce((s,k)=>s+relative(a,b,k+'ChargesMax',3),0)+relative(a,b,'FreezeBuildupAvg',0.1)+relative(a,b,'ElectrocuteBuildupAvg',0.1)+relative(a,b,'ShockChance',1))/6;
    const value=({damage,defense:defense+resGain,mana:sustain,charges,balanced:.4*damage+.3*(defense+resGain)+.2*sustain+.1*charges})[objective]??damage;
    return value/Math.max(1,netPoints);
  }
  async function request(ctx,passive,signal) {
    const res=await fetch('/api/calculate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({xml:ctx.xml,group:ctx.group,overrides:ctx.overrides,detail:'compact',passive}),signal:signal||AbortSignal.timeout(55000)});
    const result=await res.json();
    if(!res.ok)throw Error(result.error||'O motor não concluiu o cálculo.');
    if(result.engine?.commit!==CALC_COMMIT||result.buildHash!==ctx.hash||result.mainGroup!==ctx.group||result.passive?.mode!==passive.mode)throw Error('Resposta do motor não corresponde à versão/build selecionada.');
    if(result.passive.error)throw Error(result.passive.error);
    return result.passive;
  }
  function readControls(ctx) {
    ctx.min=Object.fromEntries(ATTRS.map(k=>[k,readNumber($('poMin'+k),0,2000,0)]));
    ctx.routeAttribute=$('poAttrRoute').value||undefined;
    ctx.swaps=[...document.querySelectorAll('[data-po-attr]')].filter(e=>e.value).map(e=>({id:Number(e.dataset.poAttr),attribute:e.value}));
    ctx.refunds=[...document.querySelectorAll('[data-po-refund]:checked')].map(e=>Number(e.dataset.poRefund));
    if(ctx.swaps.length>20||ctx.refunds.length>12)throw Error('Limite de 20 trocas e 12 reembolsos por teste.');
  }
  function buildPlan(ctx,target) {
    return {mode:'evaluate',budget:ctx.budget,...(target?{target}:{}),...(ctx.swaps.length?{swaps:ctx.swaps}:{}),...(ctx.refunds.length?{refunds:ctx.refunds}:{}),...(target&&ctx.routeAttribute?{routeAttribute:ctx.routeAttribute}:{})};
  }
  function launch(){
    const b=state[selected];
    if(!b||b.source==='Exemplo fictício'||b.statsStatus!=='snapshot'||b.edits?.length)return showModal('Otimizar passivas','Laboratório','<p>Importe uma build real do PoB, sem hipóteses locais de itens. O XML original será preservado.</p>');
    const groups=calcGroups(b);if(!groups.length)return fail('Nenhuma habilidade ativa na build.');
    const ctx={xml:b.originalXML,buildLabel:buildLabel(b),budget:5,objective:'balanced',min:{},swaps:[],refunds:[],query:'',results:[]};
    const fallback=groups.find(g=>String(g.id)===String(b.character.mainSocketGroup))||groups[0];
    showModal('Otimizar passivas','Etapa 1 · cenário e orçamento',
      '<div class="tile"><b>'+esc(ctx.buildLabel)+'</b><p>O PoB recalcula seus equipamentos, gemas e passivas. Nenhuma alteração será aplicada à build original.</p></div>'+
      '<label>Habilidade analisada<select id="poSkill">'+groups.map(g=>'<option value="'+g.id+'" '+(g.id===fallback.id?'selected':'')+'>'+esc(g.name)+'</option>').join('')+'</select></label>'+
      '<label>Cenário<select id="poScene"><option value="inherit">Herdar configurações do PoB</option><option value="Boss" selected>Chefe padrão</option><option value="None">Monstro comum</option><option value="Pinnacle">Pinnacle · 82</option><option value="Uber">Uber · 85</option></select></label>'+
      '<label>Nível do alvo<input id="poLevel" type="number" min="1" max="85" value="'+Math.min(85,Math.max(1,Number(b.character.level)||70))+'"></label>'+
      '<label>Pontos adicionais para testar<input id="poBudget" type="number" min="0" max="60" value="5"></label><small>Use 0 para reavaliar pontos alocados. Para planejamento distante, informe o número de pontos futuros que quer simular.</small>'+
      '<label>Objetivo<select id="poObjective">'+Object.entries(OBJECTIVES).map(([v,n])=>'<option value="'+v+'">'+esc(n)+'</option>').join('')+'</select></label>'+
      '<button id="poStart" class="primary wide">Encontrar rotas e atributos</button>');
    $('poScene').onchange=()=>{const v=$('poScene').value;$('poLevel').disabled=v==='inherit';if(v==='Pinnacle')$('poLevel').value=82;if(v==='Uber')$('poLevel').value=85;};
    $('poStart').onclick=async()=>{try{
      ctx.budget=readNumber($('poBudget'),0,60,5);ctx.group=Number($('poSkill').value);ctx.objective=$('poObjective').value;
      const target=$('poScene').value,level=readNumber($('poLevel'),1,85,70);
      if(['Pinnacle','Uber'].includes(target)&&level<82)throw Error('Nível mínimo 82 para Pinnacle/Uber.');
      ctx.overrides=target==='inherit'?{}:{enemyIsBoss:target,enemyLevel:level};ctx.hash=await hashXML(ctx.xml);
      await loadCatalog(ctx,'');
    }catch(e){fail(e.message)}};
  }
  async function loadCatalog(ctx,query) {
    showModal('Mapeando a árvore','Motor PoB2 '+CALC_VERSION,'<p id="poLoading" role="status">Lendo caminhos reais, pontos e atributos…</p>');
    const token=$('poLoading');
    try{ctx.catalog=await request(ctx,{mode:'catalog',budget:ctx.budget,query});ctx.query=query;if(modal.open&&$('poLoading')===token)editor(ctx)}
    catch(e){if(modal.open&&$('poLoading')===token){token.textContent='Não foi possível carregar a árvore.';fail(e.message);const back=document.createElement('button');back.className='wide';back.textContent='Voltar';back.onclick=launch;token.after(back)}}
  }
  function editor(ctx) {
    const c=ctx.catalog, routes=arr(c.candidates),attrs=arr(c.attributes),refunds=arr(c.refundable);
    const shortlist=routes.filter(n=>n.inBudget||n.type==='Keystone'||ctx.query);
    showModal('Otimizar passivas','Etapa 2 · rotas e requisitos',
      '<div class="row space"><div><b>'+esc(ctx.buildLabel)+'</b><small>'+esc(OBJECTIVES[ctx.objective])+' · '+esc(c.points?.used??'—')+' pontos alocados · '+ctx.budget+' adicionais</small></div><span class="tag">PoB2</span></div>'+
      '<details open><summary>Atributos e requisitos atuais</summary>'+requirementsHtml(c.baseline,ctx.min)+'<small>Metas adicionais para equipamentos/gemas futuras. O maior valor entre o requisito do PoB e sua meta será respeitado no ranking.</small><div class="grid compact">'+ATTRS.map(k=>'<label>'+ATTR_PT[k]+' mínima<input id="poMin'+k+'" type="number" min="0" max="2000" value="'+(ctx.min[k]||'')+'" placeholder="Auto"></label>').join('')+'</div></details>'+
      '<details open><summary>Rotas para novas passivas</summary><label>Buscar em inglês (nome ou modificador)<input id="poQuery" type="text" maxlength="100" value="'+esc(ctx.query)+'" placeholder="Chaos Inoculation, Freeze, Mana"></label><button id="poSearch" class="wide compact">Buscar na árvore</button>'+
      '<label>Passiva de destino<select id="poTarget"><option value="">Sem novo destino</option>'+shortlist.map(n=>'<option value="'+n.id+'">'+esc(n.name)+' · '+n.cost+' pt'+(n.inBudget?'':' · distante')+'</option>').join('')+'</select></label>'+
      '<div id="poPath"></div><label>Atributo dos novos nós de caminho<select id="poAttrRoute"><option value="">Padrão do PoB</option>'+SAFE_ATTR.map(a=>'<option value="'+a+'" '+(ctx.routeAttribute===a?'selected':'')+'>'+attrTitle(a)+'</option>').join('')+'</select></label><small>'+c.eligible+' destino(s) encontrados'+(c.truncated?' · lista limitada, refine a busca':'')+'. Rotas preliminares. O motor verifica a alocação ao calcular.</small></details>'+
      '<details><summary>Trocar atributos já alocados · '+attrs.length+'</summary><p class="muted">Escolha apenas os nós que deseja alterar. As alternativas desbloqueadas vêm da árvore real.</p><button id="poSuggest" class="wide compact">Sugerir trocas para atingir metas</button><div id="poSuggestStatus"></div><div class="scroll">'+attrs.map(n=>'<label>'+labelNode(n)+'<small>'+arr(n.stats).map(esc).join(' · ')+'</small><select data-po-attr="'+n.id+'"><option value="">Manter</option>'+arr(n.options).filter(a=>SAFE_ATTR.includes(a)&&a!==n.name).map(a=>'<option value="'+esc(a)+'" '+(ctx.swaps.some(s=>s.id===n.id&&s.attribute===a)?'selected':'')+'>'+esc(attrTitle(a))+'</option>').join('')+'</select></label>').join('')+'</div></details>'+
      '<details><summary>Recuperar pontos isolados · '+refunds.length+'</summary><p class="muted">Apenas nós sem dependentes, fora de ascendência, sockets e keystones. O motor verifica conexões de todas as suas passivas após a simulação. Marque até 12.</p><div class="scan-check-list">'+refunds.map(n=>'<label class="checkline"><input type="checkbox" data-po-refund="'+n.id+'" '+(ctx.refunds.includes(n.id)?'checked':'')+'><span>'+labelNode(n)+'<small>'+arr(n.stats).map(esc).join(' · ')+'</small></span></label>').join('')+'</div></details>'+
      '<button id="poEval" class="primary wide">Recalcular alterações selecionadas</button><button id="poRank" class="wide">Comparar até 8 rotas sugeridas</button><button id="poBack" class="quiet wide">Alterar cenário ou orçamento</button><p class="muted">O ranking testa uma amostra de destinos relacionados ao objetivo; não prova que é a melhor rota possível. O XML original permanece intacto.</p>');
    const paint=()=>{const n=shortlist.find(x=>x.id===Number($('poTarget').value));$('poPath').innerHTML=n?'<div class="tile compact"><b>'+n.cost+' ponto(s) até '+esc(n.name)+'</b><small>'+(n.cost>ctx.budget?'Acima do orçamento inicial; reembolsos podem liberar pontos.':'Dentro do orçamento inicial.')+'</small><details><summary>Ver nós da rota</summary>'+routeHtml(n.route)+'</details></div>':'';};
    $('poTarget').onchange=paint;paint();
    $('poSearch').onclick=()=>{try{readControls(ctx);loadCatalog(ctx,$('poQuery').value.trim())}catch(e){fail(e.message)}};
    $('poBack').onclick=launch;
    $('poEval').onclick=()=>{try{readControls(ctx);const id=Number($('poTarget').value)||null;if(!id&&!ctx.swaps.length&&!ctx.refunds.length)throw Error('Selecione um destino, uma troca de atributo ou um reembolso.');evaluate(ctx,[buildPlan(ctx,id)])}catch(e){fail(e.message)}};
    $('poRank').onclick=()=>{try{
      readControls(ctx);const plans=rankCandidates(ctx,shortlist);
      if(!plans.length)throw Error('Nenhuma rota comum cabe no orçamento; aumente os pontos ou escolha outra busca.');
      evaluate(ctx,plans.map(n=>buildPlan(ctx,n.id)));
    }catch(e){fail(e.message)}};
    $('poSuggest').onclick=()=>{try{
      readControls(ctx);const msg=$('poSuggestStatus'),current=c.baseline;
      const toDo=attributeSuggestions(attrs,current,ctx.min);
      for(const sel of document.querySelectorAll('[data-po-attr]'))sel.value='';
      for(const s of toDo.swaps){const sel=document.querySelector('[data-po-attr="'+s.id+'"]');if(sel)sel.value=s.attribute}
      msg.textContent=toDo.swaps.length?toDo.swaps.length+' troca(s) proposta(s). Recalcule para verificar requisitos e efeitos; a sugestão não altera a build.':'Nenhuma troca simples sugerida. Aumente uma meta de atributo ou teste manualmente.';
    }catch(e){fail(e.message)}};
  }
  function attributeSuggestions(attrs,current,min) {
    const totals=Object.fromEntries(ATTRS.map(k=>[k,current[k]||0]));
    const required=Object.fromEntries(requirementRows(current,min).map(x=>[x.k,x.desired]));
    const swaps=[],used=new Set();
    const amount=(stats,name)=>{const m=arr(stats).join(' ').match(new RegExp('\\+(\\d+) to '+name+'(?:\\b|$)','i'));return m?Number(m[1]):0;};
    for(let loop=0;loop<20;loop++){
      const need=[...ATTRS].sort((a,b)=>(required[b]-totals[b])-(required[a]-totals[a]))[0];
      if(required[need]<=totals[need])break;
      let chosen=null;
      for(const node of attrs){
        if(used.has(node.id))continue;
        const origin=ATTRS.find(k=>amount(node.stats,ATTR_NAMES[k])>0&&ATTRS.filter(x=>amount(node.stats,ATTR_NAMES[x])>0).length===1);
        if(!origin||origin===need)continue;
        const gain=amount(arr(node.optionDetails).find(o=>o.name===ATTR_NAMES[need])?.stats,ATTR_NAMES[need]),loss=amount(node.stats,ATTR_NAMES[origin]);
        if(!gain||totals[origin]-loss<required[origin])continue;
        if(!chosen||totals[origin]-required[origin]>totals[chosen.origin]-required[chosen.origin])chosen={node,origin,gain,loss};
      }
      if(!chosen)break;
      used.add(chosen.node.id);totals[chosen.origin]-=chosen.loss;totals[need]+=chosen.gain;swaps.push({id:chosen.node.id,attribute:ATTR_NAMES[need]});
    }
    return {swaps,totals};
  }
  function rankCandidates(ctx,routes) {
    const patterns=ctx.objective==='balanced'?Object.values(KEYWORDS):[KEYWORDS[ctx.objective]];
    const allowed=routes.filter(n=>n.cost<=ctx.budget+ctx.refunds.length&&n.type!=='Keystone'&&n.type!=='Socket'&&!n.attribute);
    const merit=n=>patterns.filter(p=>p?.test(statText(n))).length*4+(n.type==='Notable'?2:0)-n.cost*.16;
    // Rank a varied bounded set. Text is only a nomination heuristic, not the final score.
    const sorted=allowed.sort((a,b)=>merit(b)-merit(a)||a.cost-b.cost||a.id-b.id),picked=[],seen=new Set();
    for(const n of sorted){let key=n.name+'|'+arr(n.stats).join('|');if(seen.has(key))continue;seen.add(key);picked.push(n);if(picked.length===8)break}
    return picked;
  }
  async function evaluate(ctx,plans) {
    showModal('Recalculando passivas','Etapa 3 · motor original do PoB2','<div class="tile"><h3 id="poProgress">Preparando…</h3><progress id="poBar" max="'+plans.length+'" value="0"></progress><p class="muted">Cada rota será calculada separadamente sobre o XML original.</p></div><button id="poCancel" class="wide">Parar e ver resultados</button>');
    const token=$('poProgress'),controller=new AbortController();
    let cancel=false;
    const stop=()=>{cancel=true;controller.abort()};
    $('poCancel').onclick=stop;modal.addEventListener('close',stop,{once:true});
    const values=[],errors=[];
    try{
      for(let i=0;i<plans.length&&!cancel;i++){
        const p=plans[i],n=arr(ctx.catalog.candidates).find(n=>n.id===p.target);
        if($('poProgress')===token)token.textContent='Teste '+(i+1)+' / '+plans.length+' · '+(n?.name||'Atributos e reembolsos');
        let timeout=setTimeout(()=>controller.abort(),55000);
        try{const data=await request(ctx,p,controller.signal);values.push({plan:p,data})}catch(e){if(!cancel)errors.push({target:p.target??null,error:String(e.message||e)});if(controller.signal.aborted)break}
        finally{clearTimeout(timeout)}
        if($('poBar'))$('poBar').value=i+1;
      }
    }finally{
      modal.removeEventListener('close',stop);
      ctx.results=values;ctx.errors=errors;ctx.planned=plans.length;
      if(modal.open&&$('poProgress')===token)results(ctx);
    }
  }
  function results(ctx) {
    const list=ctx.results.map(({plan,data})=>({plan,data,req:requirementStatus(data.after||{},ctx.min),score:score(data.baseline,data.after||{},ctx.objective,data.netPoints)}))
      .sort((a,b)=>Number(b.req.ok)-Number(a.req.ok)||a.req.deficit-b.req.deficit||b.score-a.score);
    const title=r=>r.data.target?.name||'Ajuste de atributos / reembolsos';
    const fields=[['TotalDPS','DPS da habilidade'],['AverageBurstDamage','Dano por ativação'],['EnergyShield','Energy Shield'],['Life','Vida'],['TotalEHP','EHP'],['ManaPerSecondCost','Mana/s consumida'],['ManaRegenRecovery','Mana/s regenerada'],['Mana','Mana máxima'],['SpiritUnreserved','Spirit livre'],['CritChance','Crítico efetivo'],['PreEffectiveCritChance','Crítico natural'],['FreezeBuildupAvg','Freeze por hit'],['PowerChargesMax','Cargas máximas de Poder'],['FireResist','Res. fogo'],['ColdResist','Res. frio'],['LightningResist','Res. raio'],['ChaosResist','Res. caos']];
    showModal('Resultados das passivas','PoB2 '+CALC_VERSION,
      '<p class="muted">'+list.length+' de '+ctx.planned+' testes concluídos · '+esc(OBJECTIVES[ctx.objective])+' · Classificação por ganho ponderado por ponto líquido; requisitos/metas têm prioridade.</p>'+
      (ctx.errors.length?'<details><summary>'+ctx.errors.length+' teste(s) com erro</summary>'+ctx.errors.map(e=>'<p>'+esc(e.target??'Atributos')+': '+esc(e.error)+'</p>').join('')+'</details>':'')+
      list.map((r,i)=>{
        const a=r.data.baseline,b=r.data.after,ok=r.req.ok;
        return '<div class="tile"><div class="row space"><b>'+esc(title(r))+'</b><span class="tag">'+esc(ok?'Requisitos OK':r.req.unknown?'Requisitos não verificados':'Inviável nas condições informadas')+'</span></div><small>'+r.data.netPoints+' pontos líquidos · '+arr(r.data.added).length+' novos · '+arr(r.data.removed).length+' removidos · '+arr(r.data.swaps).length+' trocas</small>'+
          '<div class="grid compact"><div><small>DPS</small><div class="value">'+sign(pc(a.TotalDPS,b.TotalDPS))+'%</div></div><div><small>Energy Shield</small><div class="value">'+sign(delta(a.EnergyShield,b.EnergyShield))+'</div></div><div><small>Saldo mana/s*</small><div class="value">'+sign(delta(manaNet(a),manaNet(b)))+'</div></div></div>'+
          (r.req.deficit?'<p class="notice">Déficit de '+r.req.deficit+' pontos de atributos em relação aos requisitos/metas.</p>':'')+
          (r.req.reservations||r.req.charges?'<p class="notice">Reservas ou cargas incompatíveis com o cenário.</p>':'')+
          (b.Life===1?'<p class="notice">Vida = 1. Avalie ES, recarga, dano físico/elemental e sangramento separadamente; imunidade a caos não significa imunidade geral.</p>':'')+
          '<details><summary>Comparação completa e rota</summary><div class="scroll compact"><table><tr><th>Atributo</th><th>Antes</th><th>Depois</th><th>Δ</th></tr>'+fields.map(([k,n])=>'<tr><td>'+esc(n)+'</td><td>'+nfmt(a[k])+'</td><td>'+nfmt(b[k])+'</td><td>'+sign(delta(a[k],b[k]))+'</td></tr>').join('')+'</table></div>'+requirementsHtml(b,ctx.min)+
          '<h4>Rota alocada</h4>'+routeHtml(r.data.route)+'<h4>Nós recuperados</h4>'+routeHtml(r.data.removed)+'<h4>Trocas de atributo</h4>'+arr(r.data.swaps).map(s=>'<p>'+esc(s.before.name)+' → '+esc(s.after.name)+' · #'+s.id+'</p>').join('')+'</details></div>';
      }).join('')+
      (list.length?'':'<p class="muted">Nenhum resultado válido. Revise os pontos ou as opções escolhidas.</p>')+
      '<p class="muted">*Saldo estático: regeneração + leech e mana por acerto modelados – custo/s. Não inclui abates, frascos nem recoup. A comparação é da habilidade e conjunto de armas selecionados; não é uma rotação completa.</p>'+
      '<button id="poExport" class="primary wide" '+(list.length?'':'disabled')+'>Exportar comparação (JSON)</button><button id="poAgain" class="wide">Voltar às rotas</button>');
    $('poAgain').onclick=()=>editor(ctx);
    $('poExport').onclick=()=>download('exilelab-passivas-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify({schema:'exilelab/passives/1',labVersion:LAB_VERSION,engine:{version:CALC_VERSION,commit:CALC_COMMIT},xml:ctx.xml,buildHash:ctx.hash,buildLabel:ctx.buildLabel,group:ctx.group,overrides:ctx.overrides,objective:ctx.objective,minimumAttributes:ctx.min,planned:ctx.planned,results:list,errors:ctx.errors}), 'application/json');
  }
  // Pure helpers are exposed only in CommonJS for the regression tests.
  if(typeof module!=='undefined'&&module.exports)module.exports={requirementRows,requirementStatus,score,attributeSuggestions,rankCandidates,manaNet};
  else window.passiveOptModal=launch;
})();
