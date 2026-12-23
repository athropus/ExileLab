/* Native-profile preparation for the tactical arena. It never mutates the
 * imported build or the manual arena; only read-only calculation scenarios. */
(function(root,factory){const m=factory();if(typeof module==='object'&&module.exports)module.exports=m;else root.ExileAutoProfiles=m})(globalThis,function(){
'use strict';
function discover(base,scenario){
 const edits=new Map((scenario?.gems||[]).map(e=>[e.group+':'+e.index,e]));
 const all=(base.skills||[]).map((g,i)=>{
   const gems=g.gems.map((x,j)=>({...x,...(edits.get((i+1)+':'+(j+1))||{})})).filter(x=>x.enabled!==false&&x.enabled!=='false');
   return {id:i+1,name:gems[0]?.nameSpec||'',gems,enabled:g.attributes.enabled!=='false'&&g.attributes.removed!=='true'&&!!gems.length,source:g.attributes.source,original:g};
 }).filter(x=>x.enabled);
 const find=name=>all.find(x=>x.name.toLowerCase()===name.toLowerCase());
 return {all,ice:find('Ice Strike'),basic:all.find(x=>x.source==='Default Attack'||x.name==='Quarterstaff Strike'),staff:find('Charged Staff'),flicker:find('Flicker Strike'),mark:find("Sniper's Mark"),bell:find('Tempest Bell'),frenzy:find('Combat Frenzy')};
}
async function prepare({base,scenario,overrides,primaryGroup,primaryStat,calculate,progress}){
 const g=discover(base,scenario),native={},notes=[],warnings=[];
 const main=g.all.find(x=>x.id===primaryGroup);
 if(!main||['Charged Staff',"Sniper's Mark",'Combat Frenzy','Flicker Strike','Tempest Bell'].includes(main.name))throw Error('Escolha um ataque de sustentação, como Ice Strike, para a Arena Inteligente.');
 
 function sup(group,name){return group?.gems.some(x=>x.nameSpec===name)}
 const off=()=>{
   if(!g.staff)return scenario;
   const index=g.staff.original.gems.findIndex(x=>x.nameSpec==='Charged Staff')+1;
   const gems=(scenario?.gems||[]).map(x=>({...x}));let edit=gems.find(x=>x.group===g.staff.id&&x.index===index);
   if(edit)edit.enabled=false;else gems.push({group:g.staff.id,index,enabled:false});
   if(gems.length>16)throw Error('O perfil sem bastão necessita de um espaço livre na lista de alterações de gemas.');
   return {...(scenario||{}),gems};
 };
 const req=async(key,group,stat,charges,staffOff=false)=>{
   progress('PoB2 · '+group.name+' · '+charges+' carga(s)'+(staffOff?' · sem buff do bastão':'')+'…');
   const {autoInitialPower,...serverOverrides}=overrides;const cfg={...serverOverrides,usePowerCharges:charges>0,overridePowerCharges:charges||null,FlickerStrikeBypassCD:false};
   const response=await calculate(group.id,stat,cfg,staffOff?off():scenario);
   native[key]=response;

   const o=response.scenario?.after||response.output;
   if(!o||response.skill!==group.name)throw Error('Perfil nativo não corresponde à habilidade '+group.name+'.');
   return {name:response.skill,output:o};
 };
 const initial=overrides.autoInitialPower===undefined?await req('initial',main,primaryStat,overrides.usePowerCharges===false?0:Math.max(0,overrides.overridePowerCharges??0)):null;
 // If inherited, retrieve the original charge configuration, but still force
 // subsequent profiles to the actual state. The caller supplies the imported
 // starting value from the PoB config/summary.
 const primary=await req('primary',main,main.name==='Ice Strike'?1:primaryStat,0),o=primary.output,meta=native.primary.battleMeta;
 if(!meta)throw Error('Metadados de frasco e passivas indisponíveis. O motor precisa da atualização da Arena Inteligente.');
 const max=Math.min(20,Math.max(0,Math.floor(o.PowerChargesMax||0))),model={primary,initialPower:Math.max(0,Math.min(max,overrides.autoInitialPower??initial?.output.PowerCharges??0)),resonance:meta.resonance,recoupDuration:meta.manaRecoupDuration||8,notes};
 const tasks=[];
 if(g.staff&&max>0){tasks.push(async()=>{model.staff={...await req('staff',g.staff,null,max),retain:sup(g.staff,'Perpetual Charge') ? .25 :0};primary.buff=(await req('primary-buff',main,main.name==='Ice Strike'?1:primaryStat,max)).output})}
 if(main.name==='Ice Strike')tasks.push(async()=>{model.finalStrike=await req('ice-final',main,2,0);model.finalStrike.name='Ice Strike · golpe final';model.iceCombo=sup(main,'Crescendo II')||sup(main,'Crescendo I')?4:3;if(g.staff&&max>0)model.finalStrike.buff=(await req('ice-final-buff',main,2,max)).output});
 if(g.basic&&g.basic.id!==main.id){tasks.push(async()=>{model.basic=await req('basic',g.basic,null,0);if(g.staff&&max>0)model.basic.buff=(await req('basic-buff',g.basic,null,max)).output})}
 if(g.mark)tasks.push(async()=>{const q=await req('mark',g.mark,null,0);model.mark={...q,castTime:.5,extra:sup(g.mark,'Charge Profusion II') ? .30 :sup(g.mark,'Charge Profusion I') ? .20 :0,randomExtra:sup(g.mark,'Charge Profusion II') ? .15 :0}});
 if(g.frenzy)tasks.push(async()=>{const q=await req('frenzy',g.frenzy,null,0),level=Number(g.frenzy.gems[0].level)||1;model.frenzy={...q,cooldown:Math.max(5,8.1-level*.1),extra:sup(g.frenzy,'Charge Profusion II') ? .30 :sup(g.frenzy,'Charge Profusion I') ? .20 :0,randomExtra:sup(g.frenzy,'Charge Profusion II') ? .15 :0}});
 if(g.bell)tasks.push(async()=>{const summon=await req('bell-summon',g.bell,1,0),impact=await req('bell-impact',g.bell,2,0),pulse=await req('bell-pulse',g.bell,3,0);model.bell={summon,impact:{...impact,name:'Tempest Bell · impacto'},pulse:{...pulse,name:'Tempest Bell · onda'},combo:4,hits:10,limit:1+(sup(g.bell,'Overabundance II')||sup(g.bell,'Overabundance I')?1:0)}});
 if(g.flicker&&max>0){
   model.flicker={};model.flickerRetain=sup(g.flicker,'Perpetual Charge') ? .25 :0;
   // Bound native calls with high charge caps; every tested count is exact.
   const counts=max<=6?Array.from({length:max},(_,i)=>i+1):[1,Math.ceil(max/2),max];
   for(const c of [...new Set(counts)])tasks.push(async()=>{const q=await req('flicker-'+c,g.flicker,null,c,!!g.staff);if(g.staff){const buff=await req('flicker-buff-'+c,g.flicker,null,c);q.buff=buff.output; q.buffReference=c}model.flicker[c]=q});
   if(max>6)notes.push('Limite alto de cargas: perfis de Flicker de 1, metade arredondada e máximo; só estes pontos são usados na busca.');
 }
 // Two concurrent native requests limit wait while avoiding a large burst of
 // serverless invocations. Any failure cancels the complete result.
 let cursor=0;await Promise.all(Array.from({length:2},async()=>{while(cursor<tasks.length)await tasks[cursor++]()}));
 const flask=meta.flasks?.[0];if(flask&&flask.recovery>0&&flask.chargeCost>0&&flask.maxCharges>=flask.chargeCost&&flask.duration>0)model.flask={...flask,instant:Math.max(0,Math.min(1,flask.instant||0)),lowManaMultiplier:Math.max(1,flask.lowManaMultiplier||1)};
 else notes.push('Sem frasco de mana utilizável identificado; nenhuma recuperação de frasco foi presumida.');
 const lifeFlask=meta.lifeFlask;if(lifeFlask&&lifeFlask.recovery>0&&lifeFlask.chargeCost>0&&lifeFlask.maxCharges>=lifeFlask.chargeCost&&lifeFlask.duration>0)model.lifeFlask={...lifeFlask,instant:Math.max(0,Math.min(1,lifeFlask.instant||0)),lowLifeMultiplier:Math.max(1,lifeFlask.lowLifeMultiplier||1)};
 else notes.push('Sem frasco de vida utilizável identificado; nenhuma recuperação de frasco de vida presumida.');
 const recognized=new Set([main.id,g.basic?.id,g.staff?.id,g.mark?.id,g.bell?.id,g.flicker?.id,g.frenzy?.id]);
 const ignored=g.all.filter(x=>!recognized.has(x.id)).map(x=>x.name);
 if(ignored.length)notes.push('Sem regra de ação autônoma: '+ignored.join(', ')+'. Buffs/efeitos já computados pelo PoB podem permanecer condicionais; não são acionados separadamente.');
 notes.push('Busca de nove políticas adaptativas, três sementes de seleção e três novas de validação. Não é prova de rotação ótima nem taxa de sucesso real.');
 notes.push('Dano por hit, custo e velocidade vêm do PoB. Buff do bastão separado do estado sem buff; contribuição parcial aproximada por interpolação, sem adicionar uma onda do bastão que possa duplicar o dano. Perfis de dano Frozen/Shock continuam fixos. Freeze modelado por acúmulo, base de 4s e sem novo acúmulo durante o congelamento; se habilitado, cancela somente golpes programados, não projéteis ou fases.');
 notes.push('Sino: 4 combos, 10 pulsos, duração nativa e limite pelo suporte; assume sinos ao alcance dos golpes. Sniper’s Mark: três cargas de Frenzy por crítico contra único; Resonance converte quando alocada. Combat Frenzy aproxima recarga por nível, apenas Freeze modelado; Shock não gera carga de Electrocute.');
 notes.push('Frasco: recuperação base e modificadores nativos, quantidade finita de cargas, recuperação encerrada ao atingir o recurso cheio. Frasco de vida usado abaixo de 70%, apenas se o personagem sobreviver ao golpe; não recupera ES, nem presume conversões especiais. Recoup de mana usa percentual nativo ao longo da duração calculada. Arcane Surge, efeitos de charm e outros bônus temporários não têm regra dinâmica; não são inventados.');
 notes.push('Golpes inimigos e esquiva manual são hipóteses. Esquiva nativa do PoB é opcional e pressupõe ataques evadíveis; é uma chance adicional independente da esquiva manual. Sem fases, IA do chefe, padrões reais, movimento, interrupções e afecções recebidas.');
 for(const r of Object.values(native))warnings.push(...(r.configWarnings||[]),...(r.scenario?.warnings||[]));
 return {model,native,warnings:[...new Set(warnings)],primary:'primary'};
}
return {discover,prepare};
});
