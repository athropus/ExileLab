/* ExileLab temporal encounter model. PoB calculates stats; this layer uses
 * native per-action and per-hit outputs, never claims to replicate boss AI. */
(function(root,factory){const m=factory();if(typeof module==='object'&&module.exports)module.exports=m;else root.ExileBattle=m})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const TYPES=['Physical','Fire','Cold','Lightning','Chaos'];
const finite=(v)=>typeof v==='number'&&Number.isFinite(v);
const num=(v,d=0)=>finite(v)?v:d;
const pos=(v,d=0)=>Math.max(0,num(v,d));
const cap=(v,min,max)=>Math.min(max,Math.max(min,v));
function rng(seed){let s=(seed>>>0)||1;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
function simulate(p,plan){
 const o=plan.primary.output, maxLife=pos(o.LifeUnreserved,pos(o.Life)), maxES=pos(o.EnergyShield), maxMana=pos(o.ManaUnreserved,pos(o.Mana));
 if(!finite(o.Life)||maxLife<=0||!finite(o.TotalDPS)||!finite(o.Speed)||o.Speed<=0)throw Error('Saída nativa insuficiente para simular a habilidade principal.');
 if(!finite(p.hp)||p.hp<=0||!finite(p.limit)||p.limit<1||p.limit>300||!finite(p.interval)||p.interval<.2||p.interval>60)throw Error('Parâmetros de encontro inválidos.');
 if(TYPES.some(t=>!finite(o[t+'TakenHit'])||!finite(o[t+'EnemyDamage'])))throw Error('PoB não retornou os cinco tipos de dano recebido.');
 const random=rng(p.seed), step=.05, bossMax=p.hp, maxBossES=pos(p.bossES), maxTime=p.limit;
 let life=maxLife,es=maxES,mana=maxMana,boss=bossMax,bossES=maxBossES,t=0,lastHit=-1e9,lastAction=-1e9,attackAt=0,enemyAt=p.interval,activeUntil=0;
 let greatestHit=0,largestBurst=0,damage=0,spent=0,manaStarved=0,manaWait=0,hitCount=0,avoided=0,totalRaw=0,totalTaken=0,deathHit=null,freezeUntil=0,shockUntil=0,freezeBuild=0,freezeCount=0,shockCount=0,freezeTime=0,shockTime=0;
 let bell=null;let power=cap(pos(o.PowerCharges),0,pos(o.PowerChargesMax)),initialPower=power,actions=[],log=[],timeline=[],notes=[],bySkill={},used=new Set(),manaMin=maxMana;const breakdown=Object.fromEntries(TYPES.map(k=>[k,{raw:0,taken:0}]));
 const manaRecovery=pos(o.ManaRegenRecovery)-pos(o.ManaDegen), lifeRecovery=pos(o.LifeRegenRecovery)-pos(o.LifeDegen), esRecovery=pos(o.EnergyShieldRegenRecovery)-pos(o.EnergyShieldDegen);
 const record=(kind,label,val)=>{if(log.length<1500)log.push({time:+t.toFixed(2),kind,label,value:val})};
 const snapshot=()=>timeline.push({time:+t.toFixed(2),boss:+boss.toFixed(2),bossES:+bossES.toFixed(2),life:+life.toFixed(2),es:+es.toFixed(2),mana:+mana.toFixed(2),power,freeze:t<freezeUntil,shock:t<shockUntil});
 const hitsPerSec=pos(o.Speed)*cap(num(p.uptime,1),.05,1), primaryHit=pos(o.AverageDamage,pos(o.TotalDPS)/pos(o.Speed)), primaryCost=pos(o.ManaCost,pos(o.ManaPerSecondCost)/pos(o.Speed));
 if(primaryHit<=0)notes.push('Habilidade principal não possui dano médio positivo.');
 if(plan.steps?.some(x=>x.mode==='burst'&&!finite(x.output.AverageBurstDamage)))notes.push('Sequência sem dano de burst nativo: usado dano médio de um golpe, sem multiplicadores inventados.');
 function pay(cost){if(mana+1e-7<cost){manaStarved++;return false}mana=Math.max(0,mana-cost);spent+=cost;manaMin=Math.min(mana,manaMin);return true}
 function land(name,amount,perHit,attackOutput,count=1){
   if(amount<=0)return;
   let dealt=Math.min(boss+bossES,amount),toES=Math.min(bossES,dealt);bossES-=toES;boss=Math.max(0,boss-(dealt-toES));damage+=dealt;
   greatestHit=Math.max(greatestHit,Math.min(perHit,dealt));largestBurst=Math.max(largestBurst,dealt);
   const x=bySkill[name]||(bySkill[name]={damage:0,uses:0,maxAction:0});x.damage+=dealt;x.uses++;x.maxAction=Math.max(x.maxAction,dealt);
   // These are illustrative proc estimates, not used twice in damage or to
   // cancel boss attacks. Native skill outputs retain their chosen conditions.
   freezeBuild+=pos(attackOutput.FreezeBuildupAvg)*count;
   if(freezeBuild>=100){freezeCount++;freezeBuild=0;freezeUntil=t+Math.max(.1,3*pos(attackOutput.FreezeDurationMod,1));record('ailment','Freeze estimado',freezeCount)}
   const chance=cap(pos(attackOutput.ShockChance)/100,0,1);
   for(let i=0;i<Math.min(100,Math.max(1,Math.round(count)));i++)if(chance>0&&random()<chance){shockCount++;shockUntil=t+pos(attackOutput.ShockDuration,8);record('ailment','Shock estimado',shockCount)}
   record('damage',name,dealt);
 }
 function recover(dt){
   const attacking=t-lastAction<Math.max(.3,1/hitsPerSec);
   mana=cap(mana+dt*(manaRecovery+(attacking?pos(o.ManaLeechRateTotal)+pos(o.ManaOnHitRate):0)),0,maxMana);
   life=cap(life+dt*(lifeRecovery+(attacking?pos(o.LifeLeechRateTotal)+pos(o.LifeOnHitRate):0)),0,maxLife);
   es=cap(es+dt*(esRecovery+(attacking?pos(o.EnergyShieldLeechRateTotal)+pos(o.EnergyShieldOnHitRate):0)+(t-lastHit>=pos(o.EnergyShieldRechargeDelay,4)?pos(o.EnergyShieldRecharge):0)),0,maxES);
 }
 function incoming(){
   if(random()<cap(num(p.avoid,0),0,1)){avoided++;record('avoid','Ataque evitado (hipótese)',0);return}
   let hit=0,raw=0,preLife=life,preES=es;const byType={};
   for(const type of TYPES){
     const before=pos(o[type+'EnemyDamage']),after=pos(o[type+'TakenHit']);
     raw+=before;hit+=after;breakdown[type].raw+=before;breakdown[type].taken+=after;byType[type]=after;
     // PoB provides bypass and mana redirection percentages for the
     // configured hit. Chaos normally spends twice the ES per damage.
     let bypass=cap(pos(o[type+'EnergyShieldBypass'])/100,0,1),direct=after*bypass,shielded=after-direct;
     const factor=type==='Chaos'&&!p.chaosNormalES?2:1;
     const shieldUsed=Math.min(es,shielded*factor);es-=shieldUsed;let remaining=direct+shielded-shieldUsed/factor;
     let redirect=cap(pos(o[type+'MindOverMatter'])/100,0,1),manaUsed=Math.min(mana,remaining*redirect);mana-=manaUsed;remaining-=manaUsed;life=Math.max(0,life-remaining);
   }
   if(hit>0){lastHit=t;hitCount++;totalRaw+=raw;totalTaken+=hit;record('incoming','Golpe padrão do cenário',hit);if(life<=0)deathHit={time:t,raw,damage:hit,byType,lifeBefore:preLife,esBefore:preES};}
 }
 const steps=(plan.steps||[]).map((s,i)=>({...s,i})).sort((a,b)=>a.at-b.at);
 snapshot();
 for(let index=1;index<=Math.ceil(maxTime/step);index++){
   const next=Math.min(maxTime,index*step),dt=next-t;t=next;recover(dt);
   if(life<=0){deathHit={time:t,raw:0,damage:0,byType:{},source:'Degeneração modelada'};snapshot();break}
   if(t<freezeUntil)freezeTime+=dt;if(t<shockUntil)shockTime+=dt;
   if(t+1e-8>=enemyAt){incoming();enemyAt+=p.interval;if(life<=0){snapshot();break}}
   const nextStep=steps.find(s=>!used.has(s.i)&&s.at<=t&&t>=activeUntil);
   if(nextStep){
     used.add(nextStep.i);const q=nextStep.output, cost=pos(q.ManaCost);
     if(nextStep.charges>power){record('skip',nextStep.name+' · cargas insuficientes',power);actions.push({name:nextStep.name,status:'sem cargas',time:t});}
     else if(!pay(cost)){actions.push({name:nextStep.name,status:'sem mana',time:t});record('skip',nextStep.name+' · sem mana',0)}
     else {
       power=cap(power-nextStep.charges+pos(nextStep.gain),0,pos(o.PowerChargesMax));lastAction=t;activeUntil=t+(nextStep.mode==='bell'?1/Math.max(.1,pos(q.Speed,2)):Math.max(.05,nextStep.duration));if(nextStep.mode==='bell'){bell={name:nextStep.name,output:q,expires:t+nextStep.duration,remaining:nextStep.pulses};}
       let amount=['buff','bell'].includes(nextStep.mode)?0:nextStep.mode==='burst'?pos(q.AverageBurstDamage,pos(q.AverageDamage)):pos(q.AverageDamage);
       if(nextStep.mode==='burst')land(nextStep.name,amount,pos(q.AverageDamage,amount),q,pos(q.AverageBurstHits,1));
       else if(nextStep.mode==='hit')land(nextStep.name,amount,amount,q);
       actions.push({name:nextStep.name,status:'executada',time:t,damage:amount,charges:nextStep.charges,gain:pos(nextStep.gain)});
       record('action',nextStep.name,nextStep.charges);
     }
   }
   if(t+1e-8>=activeUntil&&t+1e-8>=attackAt&&boss+bossES>0){
     if(pay(primaryCost)){lastAction=t;land(plan.primary.name,primaryHit,primaryHit,o);if(bell&&boss+bossES>0&&t<bell.expires&&bell.remaining>0){const hit=pos(bell.output.AverageDamage);land(bell.name+' · impacto',hit,hit,bell.output);bell.remaining--;}attackAt=Math.max(t-step,attackAt)+1/hitsPerSec}
     else {manaWait+=step;attackAt=t+step}
   }
   manaMin=Math.min(mana,manaMin);
   if(index%10===0||boss+bossES<=1e-7||life<=0||t===maxTime)snapshot();
   if(boss+bossES<=1e-7||life<=0)break;
 }
 if(timeline[timeline.length-1].time!==+t.toFixed(2))snapshot();
 const outcome=life<=0?'defeat':boss+bossES<=1e-7?'victory':'timeout';
 notes.push('Modelo temporal com golpes médios PoB, condições congeladas no cálculo, ataques repetidos e taxa de esquiva escolhida; não reproduz IA, fases, projéteis múltiplos ou padrões reais.');
 notes.push('Freeze/Shock são estimativas de aplicação, não alteram o dano já condicionado pelo PoB nem impedem ataques; afecções recebidas e efeitos especiais não são simulados.');
 notes.push('Sino opcional: um pulso nativo por ataque principal durante a janela e limite escolhidos; posição e acúmulo de combo não são simulados. Cargas iniciais herdadas; ações opcionais gastam as cargas informadas. Ganhos manuais são hipóteses; não há geração automática de cargas, flasks, frascos de charme ou mana por abate.');
 return {schema:'exilelab/battle-result/1',outcome,duration:t,boss:{maxLife:bossMax,life:boss,maxES:maxBossES,es:bossES,percentRemoved:100*(bossMax-boss)/bossMax},player:{maxLife,life,maxES,es,maxMana,mana,manaMin,initialPower,power},damage,greatestHit,largestBurst,dps:damage/t,spent,manaStarved,manaWait,hitCount,avoided,totalRaw,totalTaken,damageBreakdown:breakdown,deathHit,ailments:{freeze:{count:freezeCount,seconds:freezeTime},shock:{count:shockCount,seconds:shockTime}},bySkill,actions,timeline,log,notes};
}
return {simulate,TYPES};
});
