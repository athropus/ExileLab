/* Combined scenario: all edits in one isolated native PoB2 instance. */
(() => {
 'use strict';
 const slots=['Body Armour','Weapon 1','Weapon 2','Helmet','Gloves','Boots','Ring 1','Ring 2','Amulet','Belt'];
 const names={'Body Armour':'Peitoral','Weapon 1':'Arma principal','Weapon 2':'Arma secundária',Helmet:'Capacete',Gloves:'Luvas',Boots:'Botas','Ring 1':'Anel 1','Ring 2':'Anel 2',Amulet:'Amuleto',Belt:'Cinto'};
 const opt=(v,t)=>'<option value="'+esc(v)+'">'+esc(t)+'</option>';
 const fields=[['TotalDPS','DPS da habilidade'],['CombinedDPS','DPS combinado da habilidade'],['AverageDamage','Dano médio'],['AverageBurstDamage','Dano médio da sequência'],['AverageBurstHits','Acertos da sequência'],['EnergyShield','Energy Shield'],['Life','Vida'],['TotalEHP','EHP estimado'],['Mana','Mana'],['ManaRegenRecovery','Regeneração/s'],['ManaPerSecondCost','Custo/s'],['ManaLeechRateTotal','Leech/s'],['ManaOnHitRate','Mana por hit/s'],['ManaOnKill','Mana por abate'],['SpiritUnreserved','Spirit livre'],['FireResist','Res. fogo %'],['ColdResist','Res. gelo %'],['LightningResist','Res. raio %'],['ChaosResist','Res. caos %'],['Str','Força'],['ReqStr','Força exigida'],['Dex','Destreza'],['ReqDex','Destreza exigida'],['Int','Inteligência'],['ReqInt','Inteligência exigida']];
 const numeric=v=>typeof v==='number'&&Number.isFinite(v);
 const val=v=>numeric(v)?fmt(v):'—';
 const delta=(a,b)=>numeric(a)&&numeric(b)?(b>=a?'+':'')+fmt(b-a):'—';
 const byId=id=>document.getElementById(id);
 function readInt(id,min,max){let n=Number(byId(id).value);if(!Number.isInteger(n)||n<min||n>max||!byId(id).value.trim())throw Error('Valor inválido: '+id);return n}
 function show(){
  const b=state[selected];
  if(!shopEligible(b))return showModal('Simulação combinada','Motor PoB2','<p>Importe uma build real com XML original, sem hipóteses locais pendentes.</p>');
  const groups=calcGroups(b);if(!groups.length)return showModal('Simulação combinada','Motor PoB2','<p>Nenhuma habilidade ativa.</p>');
  const selectedGroup=groups.find(g=>g.id===+b.character.mainSocketGroup)||groups[0];
  const gemOptions=[];
  b.skills.forEach((g,i)=>{if(g.attributes.source)return;g.gems.forEach((gem,j)=>{if(gem.nameSpec)gemOptions.push(opt((i+1)+':'+(j+1),gem.nameSpec+' · '+(groups.find(x=>x.id===i+1)?.name||'Grupo '+(i+1))))})});
  showModal('Simulação combinada','PoB2 nativo · equipamento + árvore + gemas',
   '<p>Compare tudo em conjunto, no mesmo alvo e com a mesma habilidade. Não altera sua build original.</p>'+
   '<label>Habilidade<select id="scSkill">'+groups.map(g=>'<option '+(g.id===selectedGroup.id?'selected':'')+' value="'+g.id+'">'+esc(g.name)+'</option>').join('')+'</select></label><label>Variante da habilidade<select id="scStatSet"><option value="">Herdar do PoB</option></select></label>'+
   '<div class="grid compact"><label>Alvo<select id="scBoss">'+[['Boss','Chefe padrão'],['Pinnacle','Pinnacle'],['Uber','Uber'],['None','Monstro comum'],['inherit','XML original']].map(a=>opt(...a)).join('')+'</select></label><label>Nível do inimigo<input id="scLevel" type="number" min="1" max="85" value="'+Math.min(85,+b.character.level||65)+'"></label></div>'+
   '<div class="grid compact"><label>Penalidade de resistências<select id="scPenalty">'+[['inherit','Herdar'],['-60','-60%'],['-40','-40%'],['0','0%']].map(a=>opt(...a)).join('')+'</select></label><label>Cargas de poder<select id="scPower">'+[['inherit','Herdar'],['0','Sem cargas'],['3','3 cargas'],['4','4 cargas'],['5','5 cargas'],['6','6 cargas'],['8','8 cargas']].map(a=>opt(...a)).join('')+'</select></label></div>'+
   '<details><summary>Condições e recarga</summary><label>Flicker Strike ignora recarga?<select id="scFlickerCD"><option value="inherit">Herdar</option><option value="false">Não (sustentado)</option><option value="true">Sim (com cargas disponíveis)</option></select></label><div class="grid compact">'+[['Frozen','Congelado'],['Shocked','Eletrizado'],['Chilled','Resfriado'],['Electrocuted','Eletrocutado']].map(([k,l])=>'<label>'+l+'<select id="sc'+k+'">'+[['inherit','Herdar'],['false','Não forçar'],['true','Forçar']].map(a=>opt(...a)).join('')+'</select></label>').join('')+'</div><small>Forçar é hipótese; o motor não comprova a duração real da condição.</small></details>'+
   '<details open><summary>Equipamentos novos</summary><div id="scGear"></div><button id="scAddGear" class="wide compact">+ Equipamento</button><small>Cole o texto completo em inglês do Trade/Overlays. Até 9 posições.</small></details>'+
   '<details open><summary>Passivas</summary><label>Plano<select id="scRoute">'+[['','Sem alteração'],['mana','Insightfulness + eficiência (5 pontos)'],['es','Insightfulness + Melding (5 pontos)'],['custom','IDs personalizados']].map(a=>opt(...a)).join('')+'</select></label><label>Orçamento de pontos<input id="scBudget" type="number" min="0" max="60" value="5"></label><label>IDs dos destinos (se personalizado)<input id="scTargets" placeholder="116, 29408, 31888"></label><small>Escolha destinos na árvore pelo ID; caminhos são validados pelo PoB.</small></details>'+
   '<details><summary>Gemas existentes / supports</summary><div id="scGems"></div><button class="wide compact" id="scAddGem">+ Alteração de gema</button><small>Altere nível, qualidade ou habilitação. Trocar o tipo por uma gema nova ainda exige editar no PoB e reimportar; níveis futuros são hipóteses.</small></details>'+
   '<button class="primary wide" id="scRun">Calcular cenário combinado</button><div id="scOutput" aria-live="polite"></div>');
  const root=byId('scOutput');
  const addGear=()=>{if(byId('scGear').children.length>=9)return;const row=document.createElement('div');row.className='tile compact';row.innerHTML='<div class="row space"><label>Posição<select data-sc-slot>'+slots.map(s=>opt(s,names[s])).join('')+'</select></label><button class="quiet" data-sc-remove>Remover</button></div><textarea rows="5" data-sc-item placeholder="Texto original do item em inglês"></textarea>';row.querySelector('[data-sc-remove]').onclick=()=>row.remove();byId('scGear').append(row)};
  const addGem=()=>{if(byId('scGems').children.length>=16)return;const row=document.createElement('div');row.className='tile compact';row.innerHTML='<div class="row space"><label>Gema<select data-sc-gem>'+gemOptions.join('')+'</select></label><button class="quiet" data-sc-remove>Remover</button></div><div class="grid compact"><label>Nível<input data-sc-level type="number" min="1" max="40" placeholder="Manter"></label><label>Qualidade<input data-sc-quality type="number" min="0" max="30" placeholder="Manter"></label><label>Estado<select data-sc-enabled>'+opt('','Manter')+opt('true','Habilitar')+opt('false','Desabilitar')+'</select></label></div>';row.querySelector('[data-sc-remove]').onclick=()=>row.remove();byId('scGems').append(row)};
  function variants(){const name=groups.find(g=>g.id===+byId('scSkill').value)?.name||'';const labels=name==='Ice Strike'?['Normal Strikes','Third Strike']:name==='Tempest Bell'?['Tempest Bell (invocação)','Impact','Shockwave']:[];byId('scStatSet').innerHTML=opt('','Herdar do PoB')+labels.map((l,i)=>opt(i+1,l)).join('')}
  byId('scSkill').value=String(selectedGroup.id);byId('scSkill').onchange=variants;variants();
  byId('scAddGear').onclick=addGear;byId('scAddGem').onclick=addGem;
  byId('scBoss').onchange=()=>{let v=byId('scBoss').value;if(v==='Pinnacle')byId('scLevel').value=82;if(v==='Uber')byId('scLevel').value=85;byId('scLevel').disabled=v==='inherit'};
  byId('scRun').onclick=async()=>{
   const btn=byId('scRun');if(btn.disabled)return;btn.disabled=true;root.textContent='Calculando com o motor nativo…';fail('');
   try{
    const group=+byId('scSkill').value,overrides={},scenario={equipment:[],gems:[]};
    const boss=byId('scBoss').value;if(boss!=='inherit'){overrides.enemyIsBoss=boss;overrides.enemyLevel=readInt('scLevel',1,85)}
    const penalty=byId('scPenalty').value;if(penalty!=='inherit')overrides.resistancePenalty=+penalty;
    const flicker=byId('scFlickerCD').value;if(flicker!=='inherit')overrides.FlickerStrikeBypassCD=flicker==='true';
    const power=byId('scPower').value;if(power!=='inherit'){overrides.usePowerCharges=power!=='0';if(power!=='0')overrides.overridePowerCharges=+power}
    for(const k of ['Frozen','Shocked','Chilled','Electrocuted']){const v=byId('sc'+k).value;if(v!=='inherit')overrides['conditionEnemy'+k]=v==='true'}
    for(const row of byId('scGear').children){const item=row.querySelector('[data-sc-item]').value.trim().replace(/^(?:~(?:b\/o|price)|Price\s*:)[^\n]*$/gim,'').trim();if(item)scenario.equipment.push({slot:row.querySelector('[data-sc-slot]').value,item})}
    const route=byId('scRoute').value;
    if(route){const targets=route==='mana'?[116,29408,31888]:route==='es'?[116,29408,3215]:byId('scTargets').value.split(/[\s,;]+/).filter(Boolean).map(Number);if(!targets.length||targets.some(n=>!Number.isSafeInteger(n)||n<=0))throw Error('Informe IDs válidos.');scenario.passive={mode:'evaluate',budget:readInt('scBudget',0,60),targets}}
    for(const row of byId('scGems').children){const [g,index]=row.querySelector('[data-sc-gem]').value.split(':').map(Number),x={group:g,index};for(const k of ['level','quality']){const input=row.querySelector('[data-sc-'+k+']');if(input.value!==''){if(!input.checkValidity()||!Number.isInteger(+input.value))throw Error('Nível/qualidade inválidos.');x[k]=+input.value}}const v=row.querySelector('[data-sc-enabled]').value;if(v!=='')x.enabled=v==='true';if(Object.keys(x).length>2)scenario.gems.push(x)}
    if(!scenario.equipment.length&&!scenario.gems.length&&!scenario.passive)throw Error('Adicione uma alteração.');
    const r=await fetch('/api/calculate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({xml:b.originalXML,group,overrides,scenario,detail:'compact',...(byId('scStatSet').value?{selection:{active:1,statSet:+byId('scStatSet').value}}:{})}),signal:AbortSignal.timeout(55000)});
    const j=await r.json();if(!r.ok)throw Error(j.error||'Falha no cálculo');
    if(j.engine?.commit!==CALC_COMMIT||j.buildHash!==await hashXML(b.originalXML)||j.mainGroup!==group||!j.scenario?.after)throw Error('Resposta incompatível com a build.');
    if(!root.isConnected)return;
    const s=j.scenario,a=s.baseline,z=s.after;
    const warning=[...(s.warnings||[]),...(j.configWarnings||[])];if(numeric(z.PowerCharges)&&numeric(z.PowerChargesMax)&&z.PowerCharges>z.PowerChargesMax)warning.push('Cargas forçadas acima do máximo da build.');
    const regen=o=>numeric(o.ManaRegenRecovery)&&numeric(o.ManaPerSecondCost)?o.ManaRegenRecovery-o.ManaPerSecondCost:null;
    root.innerHTML='<h3>'+esc(j.skill)+' · comparativo</h3><small>Mesmo inimigo / condições. Cálculo não é uma luta em tempo real.</small>'+
     '<div class="scroll"><table><tr><th>Estatística</th><th>Atual</th><th>Plano</th><th>Δ</th></tr>'+fields.map(([k,l])=>'<tr><td>'+esc(l)+'</td><td>'+val(a[k])+'</td><td>'+val(z[k])+'</td><td>'+delta(a[k],z[k])+'</td></tr>').join('')+'<tr><td>Saldo mana/s só regen</td><td>'+val(regen(a))+'</td><td>'+val(regen(z))+'</td><td>'+delta(regen(a),regen(z))+'</td></tr></table></div>'+
     (s.passive?'<p><b>Passivas:</b> '+esc(s.passive.netPoints)+' ponto(s) · '+(s.passive.route||[]).map(n=>esc(n.name)+' #'+n.id).join(' → ')+'</p>':'')+
     (s.equipment?.length?'<p><b>Equipamentos:</b> '+s.equipment.map(i=>esc(i.name)+' ('+esc(i.slot)+')').join(' · ')+'</p>':'')+
     (s.gems?.length?'<p><b>Gemas:</b> '+s.gems.map(i=>esc(i.after.name)+' nv. '+esc(i.after.level)+' / '+esc(i.after.quality)+'%').join(' · ')+'</p>':'')+
     (warning.length?'<div class="notice"><b>Restrições e alertas</b><ul>'+warning.map(w=>'<li>'+esc(w)+'</li>').join('')+'</ul></div>':'')+
     [...(s.equipment||[])].filter(i=>i.unsupported?.length).map(i=>'<p><b>'+esc(i.name)+':</b> '+i.unsupported.map(esc).join(' · ')+'</p>').join('')+
     '<small>O dano é por habilidade, não a soma da rotação; mana por abate não entra no saldo de chefe.</small>';
   }catch(e){if(root.isConnected){root.textContent='';fail(e.name==='TimeoutError'?'Tempo limite de cálculo.':e.message)}}
   finally{if(btn.isConnected)btn.disabled=false}
  };
 }
 window.scenarioModal=show;
})();
