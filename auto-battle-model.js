/* ExileLab — independent tactical arena. A bounded policy search; all hit
 * profiles come from PoB, and explicit assumptions are included in reports. */
(function(root,factory){const m=factory();if(typeof module==='object'&&module.exports)module.exports=m;else root.ExileAutoBattle=m})(globalThis,function(){
'use strict';
const TYPES=['Physical','Fire','Cold','Lightning','Chaos'], n=(v,d=0)=>Number.isFinite(v)?v:d, pos=(v,d=0)=>Math.max(0,n(v,d)), cap=(v,a,b)=>Math.min(b,Math.max(a,v));
const rng=seed=>{let s=seed>>>0||1;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}};
const policyList=[
 {name:'Froststorm · preparar explosão',staff:1,bell:2,flicker:1,flask:.49},
 {name:'Explosão rápida',staff:0,bell:1,flicker:.75,flask:.49},
 {name:'Bastão + Flicker imediato',staff:1,bell:0,flicker:.75,flask:.49},
 {name:'Sinos sucessivos',staff:1,bell:1,flicker:1,flask:.49},
 {name:'Economia de mana',staff:1,bell:1,flicker:1,flask:.28,economy:true},
 {name:'Ataques sustentados',staff:1,bell:2,flicker:2,flask:.49},
 {name:'Flicker prioritário',staff:0,bell:0,flicker:.25,flask:.70},
 {name:'Explosão oportunista · janela de controle',staff:1,bell:1,flicker:.75,flask:.49,opportunistic:true},
 {name:'Somente ataque principal',staff:0,bell:0,flicker:2,flask:.49,plain:true}
];
function strategies(p,m){
 if(!p.arena)return policyList;
 const combos=[3,4].filter(k=>m.flicker?.[k]).map(k=>({
   name:'Froststorm · '+k+' cargas + sino',target:k,staff:1,bell:1,flask:.55
 }));
 return [...combos,...policyList];
}
function simulate(p, m, policy, seed=p.seed, trace=true){
 const o=m.primary.output,maxLife=pos(o.LifeUnreserved,o.Life),maxES=pos(o.EnergyShield),maxMana=pos(o.ManaUnreserved,o.Mana),maxPower=pos(o.PowerChargesMax),maxFrenzy=pos(o.FrenzyChargesMax);
 if(!(maxLife>0&&o.Speed>0&&o.AverageDamage>0&&p.hp>0&&p.interval>=.2&&p.limit>=1&&p.limit<=300))throw Error('Perfis nativos ou encontro insuficientes para o modo inteligente.');
 if(TYPES.some(t=>!Number.isFinite(o[t+'TakenHit'])||!Number.isFinite(o[t+'EnemyDamage'])))throw Error('Mitigação nativa incompleta.');
 const rand=rng(seed),enemyRand=rng(seed^0x5af76d31),evadeRand=rng(seed^0xc1974983),step=.05,flask=m.flask,lifeFlask=m.lifeFlask,evadeChance=p.nativeAttackEvade?cap(pos(o.EvadeChance)/100,0,1):0;
 let t=0,life=maxLife,es=maxES,mana=maxMana,manaMin=mana,boss=p.hp,bossES=pos(p.bossES),power=cap(m.initialPower,0,maxPower),frenzy=0,powerUntil=pos(o.PowerChargesDuration,15),frenzyUntil=0,staffUntil=0,staffStacks=0,markUntil=0,markReady=0,frenzyReady=0,bellReady=0,combo=0,comboUntil=0,bells=[],flickerReady=0,flaskCharges=pos(flask?.maxCharges),flaskUntil=0,flaskRate=0,flaskUses=0,flaskRecovered=0,lifeFlaskCharges=pos(lifeFlask?.maxCharges),lifeFlaskUntil=0,lifeFlaskRate=0,lifeFlaskUses=0,lifeFlaskRecovered=0,chargeGains=0,staffUses=0,bellUses=0,flickerUses=0,markUses=0,actionAt=0,queue=[],flickeringUntil=0,enemyAt=p.interval,lastHit=-1e6,spent=0,manaStarved=0,manaWait=0,damage=0,greatestHit=0,largestBurst=0,currentBurst=0,iceIndex=0,iceUntil=0,damageTaken=0,totalRaw=0,hitCount=0,avoided=0,evaded=0,freezePrevented=0,deathHit=null,freezeBuild=0,freezeUntil=0,shockUntil=0,freezeCount=0,shockCount=0,freezeTime=0,shockTime=0,recoup=[],manaRecoup=[];
 const cfg=p.arena, stages=cfg?.twoBars, totalHP=p.hp*(stages?2:1);
 let phase=1, safeAt=0, beamAt=Infinity, dodging=false, blocked=0, dodges=0, failures=0, phaseAt=null;
 const events=[], dodgeRoll=rng(seed^0x3191);
 function event(label){if(trace)events.push({time:+t.toFixed(2),label,life,es,mana,power,phase})}
 function transition(){
   if(!stages||phase!==1||boss+bossES>1e-7)return;
   phase=2;phaseAt=t;boss=p.hp;bossES=pos(p.bossES);
   queue=[];bells=[];markUntil=freezeUntil=shockUntil=freezeBuild=0;
   safeAt=t+cfg.transition;beamAt=safeAt+cfg.opening;enemyAt=safeAt+p.interval;
   event('Transformação · segunda barra');
 }
 const actions=[],timeline=[],log=[],bySkill={},bd=Object.fromEntries(TYPES.map(k=>[k,{raw:0,taken:0}]));
 const rec=(kind,label,value=0)=>{if(trace&&log.length<4000)log.push({time:+t.toFixed(2),kind,label,value})};
 const snap=()=>{if(trace)timeline.push({time:+t.toFixed(2),boss:boss+(stages&&phase===1?p.hp:0),bossES,life,es,mana,power,...(cfg?{phase,blocked:t<safeAt}:{}),frenzy,staffStacks,bells:bells.length,combo,flaskCharges,lifeFlaskCharges,freeze:t<freezeUntil,shock:t<shockUntil})};
 const use=(name,reason,cost=0)=>{if(trace)actions.push({name,status:'executada',time:+t.toFixed(2),reason,mana,power,bells:bells.length});rec('action',name+' · '+reason,cost);const x=bySkill[name]||(bySkill[name]={damage:0,uses:0,maxAction:0});x.uses++;};
 const pay=cost=>{if(mana+1e-7<cost)return false;mana=Math.max(0,mana-cost);spent+=cost;manaMin=Math.min(mana,manaMin);return true};
 const cast=(q,reason,time)=>{const cost=pos(q.output.ManaCost);if(!pay(cost))return false;use(q.name,reason,cost);actionAt=t+Math.max(step,time);return true};
 function gain(count,extra,randomExtra,reason){
   if(t<flickeringUntil)return;
   let before=power;
   if(rand()<extra)count++;
   const charge=(type,k)=>{if(type==='power'||(type==='frenzy'&&m.resonance)){power=cap(power+k,0,maxPower);powerUntil=t+pos(o.PowerChargesDuration,15)}else if(type==='frenzy'){frenzy=cap(frenzy+k,0,maxFrenzy);frenzyUntil=t+pos(o.FrenzyChargesDuration,15)}};
   charge('frenzy',count);if(rand()<randomExtra)charge(['power','frenzy','endurance'][Math.floor(rand()*3)],1);
   chargeGains+=power-before;rec('charge',reason+' · cargas de poder',power);
 }
 function consume(retain){const available=power;power=0;for(let j=0;j<available;j++)if(rand()<retain)power++;return available}
 function rawDamage(name,amount,perHit){const dealt=Math.min(boss+bossES,pos(amount)),shield=Math.min(bossES,dealt);bossES-=shield;boss-=dealt-shield;damage+=dealt;greatestHit=Math.max(greatestHit,Math.min(pos(perHit),dealt));const x=bySkill[name]||(bySkill[name]={damage:0,uses:0,maxAction:0});x.damage+=dealt;x.maxAction=Math.max(x.maxAction,dealt);rec('damage',name,dealt);return dealt}
 function ailment(q,weight){
   if(t>=freezeUntil)freezeBuild+=pos(q.FreezeBuildupAvg)*weight;
   if(freezeBuild>=100){freezeBuild=0;freezeCount++;freezeUntil=t+4*pos(q.FreezeDurationMod,1);rec('ailment','Freeze estimado',freezeCount);if(m.frenzy&&t>=frenzyReady&&t>=flickeringUntil){frenzyReady=t+m.frenzy.cooldown;gain(1,m.frenzy.extra,m.frenzy.randomExtra,'Combat Frenzy · congelamento')}}
   if(rand()<cap(pos(q.ShockChance)/100*weight,0,1)){shockCount++;shockUntil=t+pos(q.ShockDuration,8);rec('ailment','Shock estimado',shockCount)}
 }
 function strike(q,amount,weight=1,isFlicker=false,striking=true){
   if(boss+bossES<=1e-7)return;
   const out=q.output;const landed=rand()<cap(pos(out.HitChance,100)/100,0,1);
   // Native AverageDamage already includes crit/accuracy expectation. Random
   // hit/crit rolls control triggers only, never apply expected damage twice.
   const dealt=rawDamage(q.name,amount,amount);if(isFlicker)currentBurst+=dealt;
   if(landed){
     if(t<markUntil&&rand()<cap(pos(out.CritChance)/100,0,1)){markUntil=0;if(!isFlicker)gain(3,m.mark.extra,m.mark.randomExtra,'Sniper’s Mark · crítico');}
     if(striking&&t>=flickeringUntil&&(/Strike/i.test(q.name)||q.name==='Ice Strike')){combo=Math.min(m.bell?.combo||4,combo+1);comboUntil=t+6}
     ailment(out,weight);
     for(const b of bells){if(b.hits>0&&t<b.until&&boss+bossES>1e-7){const hit=rawDamage(m.bell.pulse.name,pos(m.bell.pulse.output.AverageDamage)*weight,pos(m.bell.pulse.output.AverageDamage)*weight);bySkill[m.bell.pulse.name].uses++;b.hits--;ailment(m.bell.pulse.output,weight);if(isFlicker)currentBurst+=hit}}
     mana=cap(mana+pos(out.ManaOnHit)+pos(out.ManaLeechAmountInstant),0,maxMana);
     if(pos(out.ManaLeechAmountPerHit)>0)recoup.push({until:t+Math.max(.05,pos(out.ManaLeechDuration,1)),rate:pos(out.ManaLeechAmountPerHit)/Math.max(.05,pos(out.ManaLeechDuration,1))});
   }
 }
 function incoming(beam=false){const manualRoll=enemyRand(),evadeRoll=evadeRand();if(!beam&&p.freezeControl&&t<freezeUntil){freezePrevented++;rec('control','Golpe programado cancelado por Freeze (modelo)');return}if(!beam&&manualRoll<cap(p.avoid,0,1)){avoided++;rec('avoid','Golpe evitado (hipótese manual)');return}if(!beam&&evadeRoll<evadeChance){evaded++;rec('avoid','Golpe evadido (chance nativa PoB)');return}const preLife=life,preES=es,byType={};let hit=0,raw=0;
   for(const k of TYPES){const factorHit=beam?cfg.severity:1,a=pos(o[k+'TakenHit'])*factorHit,b=pos(o[k+'EnemyDamage'])*factorHit;bd[k].raw+=b;bd[k].taken+=a;raw+=b;hit+=a;byType[k]=a;const bypass=a*cap(pos(o[k+'EnergyShieldBypass'])/100,0,1),factor=k==='Chaos'&&!p.chaosNormalES?2:1,shield=Math.min(es,(a-bypass)*factor);es-=shield;let left=a-shield/factor,redir=Math.min(mana,left*cap(pos(o[k+'MindOverMatter'])/100,0,1));mana-=redir;life=Math.max(0,life-left+redir)}
   if(hit>0){const recoupAmount=TYPES.reduce((sum,k)=>sum+byType[k]*(pos(o.ManaRecoup)+pos(o[k+'ManaRecoup']))/100,0);if(recoupAmount>0)manaRecoup.push({until:t+pos(m.recoupDuration,8),rate:recoupAmount/Math.max(.05,pos(m.recoupDuration,8))});lastHit=t;hitCount++;totalRaw+=raw;damageTaken+=hit;rec('incoming',beam?'Feixe · impacto estimado':'Golpe padrão do encontro',hit);if(life<=0)deathHit={time:t,...(beam?{source:"Feixe · falha de esquiva"}:{}),raw,damage:hit,byType,lifeBefore:preLife,esBefore:preES}}
 }
 function profile(q){if(!m.staff||t>=staffUntil||!q.buff)return q;const frac=cap(staffStacks/Math.max(1,q.buffReference||maxPower),0,1),base=q.output,buff=q.buff;const out={...base};for(const k of ['AverageDamage','AverageBurstDamage','FreezeBuildupAvg','ShockChance','CritChance'])if(Number.isFinite(buff[k])&&Number.isFinite(base[k]))out[k]=base[k]+frac*(buff[k]-base[k]);return {...q,output:out}}
 function drink(){if(!flask||policy.flask<=0||t<flaskUntil||flaskCharges+1e-7<flask.chargeCost||mana>maxMana*policy.flask)return;
   flaskCharges-=flask.chargeCost;const amount=flask.recovery*(mana<=maxMana*.5?flask.lowManaMultiplier:1),instant=Math.min(maxMana-mana,amount*flask.instant);mana+=instant;flaskRecovered+=instant;flaskRate=amount*(1-flask.instant)/Math.max(step,flask.duration);flaskUntil=t+flask.duration;flaskUses++;use(flask.name,'recuperar mana sem interromper o ataque',0);rec('flask','Cargas restantes no frasco',flaskCharges);
 }
 function drinkLife(){
   if(!lifeFlask||life<=0||maxLife<=1||t<lifeFlaskUntil||lifeFlaskCharges+1e-7<lifeFlask.chargeCost||life>maxLife*.70)return;
   lifeFlaskCharges-=lifeFlask.chargeCost;const amount=lifeFlask.recovery*(life<=maxLife*.5?(lifeFlask.lowLifeMultiplier||1):1),instant=Math.min(maxLife-life,amount*lifeFlask.instant);life+=instant;lifeFlaskRecovered+=instant;
   lifeFlaskRate=amount*(1-lifeFlask.instant)/Math.max(step,lifeFlask.duration);lifeFlaskUntil=t+lifeFlask.duration;lifeFlaskUses++;use(lifeFlask.name,'recuperar vida após dano; sem recuperar ES',0);rec('flask','Cargas restantes no frasco de vida',lifeFlaskCharges);
 }
 function choose(){
   bells=bells.filter(b=>b.hits>0&&t<b.until);if(t>=staffUntil)staffStacks=0;if(t>=comboUntil)combo=0;
   if(t>=iceUntil)iceIndex=0;const main=m.finalStrike&&iceIndex>=2?m.finalStrike:m.primary,primary=profile(main), basic=m.basic&&profile(m.basic), affordable=q=>q&&mana+1e-7>=pos(q.output.ManaCost);
   const target=policy.target, ready=!target||power>=target;
   const reserved=target&&ready&&m.flicker?.[power]?pos(m.flicker[power].output.ManaCost):0;
   if(target&&beamAt-t<.4){
     event('Recuar antes dos feixes');actionAt=beamAt;return;
   }
   if(ready&&m.staff&&policy.staff&&power>0&&t>=staffUntil&&affordable(m.staff)&&!policy.plain){
     const time=1/Math.max(.1,pos(m.staff.output.Speed,1));if(cast(m.staff,'consumir '+power+' cargas para energizar o bastão',time)){
       const c=consume(m.staff.retain);staffStacks=Math.min(maxPower,staffStacks+c);staffUntil=t+time+6*c*pos(m.staff.output.DurationMod,1);staffUses++;return;
     }
   }
   if(m.mark&&!policy.plain&&t>=markReady&&t>=markUntil&&power<(target||maxPower)&&affordable(m.mark)){
      const dt=m.mark.castTime||.5;if(cast(m.mark,'preparar geração de cargas com o próximo crítico',dt)){markReady=t+pos(m.mark.output.Cooldown,6);markUntil=t+dt+pos(m.mark.output.Duration,8);markUses++;return}
   }
   const flick=m.flicker?.[power],threshold=target||Math.max(1,Math.ceil(maxPower*policy.flicker)),canFlick=flick&&power>=threshold&&t>=flickerReady&&affordable(flick);
   if((!target||(canFlick&&mana>=reserved+pos(m.bell?.summon.output.ManaCost)))&&m.bell&&policy.bell&&combo>=m.bell.combo&&bells.length<Math.min(policy.bell,m.bell.limit)&&t>=bellReady&&affordable(m.bell.summon)&&(!policy.economy||mana>maxMana*.25)){
     const q=m.bell.summon,dt=1/Math.max(.1,pos(q.output.Speed,2));if(cast(q,'combo completo · invocar sino '+(bells.length+1),dt)){combo=0;bellReady=t+pos(q.output.Cooldown,.5);bells.push({hits:m.bell.hits,until:t+dt+pos(q.output.Duration,6)});bellUses++;rawDamage(m.bell.impact.name,pos(m.bell.impact.output.AverageDamage),pos(m.bell.impact.output.AverageDamage));bySkill[m.bell.impact.name].uses++;return}
   }
   const inTime=!target||!canFlick||beamAt-t>=pos(flick.output.AverageBurstHits)/Math.max(.1,pos(flick.output.Speed,2))||boss+bossES<=pos(profile(flick).output.AverageBurstDamage)*Math.min(1,(beamAt-t)*pos(flick.output.Speed,2)/Math.max(1,pos(flick.output.AverageBurstHits)));
   if(inTime&&canFlick&&((target&&(beamAt-t<1.5||mana<reserved+pos(m.bell?.summon.output.ManaCost)))||!policy.bell||(policy.opportunistic&&(t<freezeUntil||life<maxLife*.6))||bells.length>=Math.min(policy.bell,m.bell?.limit||0)||!m.bell||!affordable(m.bell.summon)||boss+bossES<=pos(flick.output.AverageBurstDamage))&&!policy.plain){
     const q=profile(flick),hits=pos(q.output.AverageBurstHits),total=pos(q.output.AverageBurstDamage);
     if(hits>0&&total>0){const pace=1/Math.max(.1,pos(q.output.Speed,2)),dur=Math.max(step,pace*hits);if(cast(q,'explodir '+power+' cargas · '+bells.length+' sino(s) ativo(s)',dur)){
       if(cfg)event('Flicker · '+power+' cargas · '+bells.length+' sino(s)');const used=consume(m.flickerRetain);flickerUses++;currentBurst=0;flickeringUntil=t+dur;flickerReady=Math.max(flickeringUntil,t+pos(q.output.Cooldown));
       for(let j=0;j<Math.ceil(hits);j++){const w=Math.min(1,hits-j);queue.push({at:t+pace*(j+w),q,amount:total*w/hits,w})}
       rec('charge','Flicker · cargas disponíveis depois do consumo',power);return;
     }}
   }
   // If mana is tight, the free basic attack both sustains DPS and can trigger
   // a mark/prepare bells; never wait while an affordable attack exists.
   const q=affordable(primary)&&(!reserved||mana>=reserved+pos(primary.output.ManaCost)||(!basic&&!pos(o.ManaRegenRecovery)))&&(!policy.economy||mana>maxMana*.18||!basic)?primary:affordable(basic)?basic:null;
   if(q){const dt=1/(Math.max(.1,pos(q.output.Speed))*cap(p.uptime,.05,1));if(cast(q,q===basic?'ataque sem custo para recuperar mana':'dano contínuo e preparação de combo',dt)){strike(q,pos(q.output.AverageDamage));if(q===primary&&m.finalStrike){iceIndex=(iceIndex+1)%m.iceCombo;iceUntil=t+2;}else iceIndex=0;return}}
   manaStarved++;manaWait+=step;actionAt=t+step;
 }
 snap();
 for(let i=1;i<=Math.ceil(p.limit/step);i++){
   const next=Math.min(p.limit,i*step),dt=next-t;t=next;
   if(stages&&safeAt)blocked+=Math.max(0,Math.min(t,safeAt)-(t-dt));
   if(t>=powerUntil)power=0;if(t>=frenzyUntil)frenzy=0;
   recoup=recoup.filter(x=>x.until>t);manaRecoup=manaRecoup.filter(x=>x.until>t);
   mana=cap(mana+dt*(pos(o.ManaRegenRecovery)-pos(o.ManaDegen)+manaRecoup.reduce((a,x)=>a+x.rate,0)+Math.min(pos(o.ManaLeechRateTotal,1e9),recoup.reduce((a,x)=>a+x.rate,0))),0,maxMana);
   if(flask&&t<=flaskUntil){const recovered=Math.min(maxMana-mana,flaskRate*dt);mana+=recovered;flaskRecovered+=recovered;if(mana>=maxMana-1e-7)flaskUntil=t;}
   if(flask)flaskCharges=Math.min(flask.maxCharges,flaskCharges+pos(flask.chargeRegen)*dt);
   life=cap(life+dt*(pos(o.LifeRegenRecovery)-pos(o.LifeDegen)),0,maxLife);
   if(lifeFlask&&life>0&&t<=lifeFlaskUntil){const recovered=Math.min(maxLife-life,lifeFlaskRate*dt);life+=recovered;lifeFlaskRecovered+=recovered;if(life>=maxLife-1e-7)lifeFlaskUntil=t;}
   if(lifeFlask)lifeFlaskCharges=Math.min(lifeFlask.maxCharges,lifeFlaskCharges+pos(lifeFlask.chargeRegen)*dt);
   es=cap(es+dt*(pos(o.EnergyShieldRegenRecovery)-pos(o.EnergyShieldDegen)+(t-lastHit>=pos(o.EnergyShieldRechargeDelay,4)?pos(o.EnergyShieldRecharge):0)),0,maxES);
   if(t<freezeUntil)freezeTime+=dt;if(t<shockUntil)shockTime+=dt;
   if(life<=0){deathHit={time:t,raw:0,damage:0,byType:{},source:'Degeneração modelada'};break}
   if(stages){
     if(t+1e-8>=beamAt){
       dodging=true;safeAt=t+cfg.beams;beamAt=safeAt+cfg.opening;
       enemyAt=safeAt+p.interval;queue=[];bells=[];
       const success=dodgeRoll()<cfg.dodge;
       event(success?'Feixes · esquiva bem-sucedida':'Feixes · falha de esquiva');
       if(success){dodges++;avoided++}else{failures++;incoming(true);if(life<=0)break}
     }
     if(t+1e-8<safeAt){
       drink();drinkLife();if(i%10===0)snap();continue;
     }
     if(safeAt){event(dodging?'Fim dos feixes · retomar ataque':'Fase 2 · atacar');safeAt=0;dodging=false}
   }
   if(t+1e-8>=enemyAt){incoming();enemyAt+=p.interval;if(life<=0)break}
   drink();drinkLife();
   while(queue.length&&queue[0].at<=t+1e-8){const h=queue.shift();strike(h.q,h.amount,h.w,true,false);largestBurst=Math.max(largestBurst,currentBurst)}
   transition();
   if(t+1e-8>=safeAt&&t+1e-8>=actionAt&&boss+bossES>1e-7)choose();
   transition();
   manaMin=Math.min(mana,manaMin);
   if(i%10===0)snap();
   if(boss+bossES<=1e-7||life<=0)break;
 }
 snap();
 const outcome=life<=0?'defeat':boss+bossES<=1e-7?'victory':'timeout';
 return {schema:'exilelab/battle-result/1',outcome,duration:t,...(cfg?{arena:{phase,phaseAt,blocked,dodges,failures,events,active:t-blocked,bar:boss,barMax:p.hp}}:{}),boss:{maxLife:totalHP,life:boss+(stages&&phase===1?p.hp:0),maxES:pos(p.bossES),es:bossES,percentRemoved:100*((phase-1)*p.hp+p.hp-boss)/totalHP},player:{maxLife,life,maxES,es,maxMana,mana,manaMin,initialPower:m.initialPower,power,flaskCharges,lifeFlaskCharges},damage,greatestHit,largestBurst:Math.max(largestBurst,greatestHit),dps:damage/Math.max(step,t),spent,manaStarved,manaWait,hitCount,avoided,evaded,freezePrevented,totalRaw,totalTaken:damageTaken,damageBreakdown:bd,deathHit,ailments:{freeze:{count:freezeCount,seconds:freezeTime},shock:{count:shockCount,seconds:shockTime}},bySkill,actions,timeline,log,notes:m.notes||[],tactics:{policy:policy.name,flaskUses,flaskRecovered,lifeFlaskUses,lifeFlaskRecovered,lifeFlaskMax:lifeFlask?.maxCharges||0,evadeChance,freezePrevented,chargeGains,staffUses,bellUses,flickerUses,markUses,flaskMax:flask?.maxCharges||0}};
}
function optimize(p,m,preferred){
 const seeds=[p.seed,p.seed+7919,p.seed+15839].map(s=>s>>>0||1);
 const scores=strategies(p,m).map(policy=>{const runs=seeds.map(s=>simulate(p,m,policy,s,false));return {policy,wins:runs.filter(r=>r.outcome==='victory').length,meanTime:runs.reduce((a,r)=>a+(r.outcome==='victory'?r.duration:p.limit),0)/runs.length,meanProgress:runs.reduce((a,r)=>a+r.boss.percentRemoved,0)/runs.length,meanFlasks:runs.reduce((a,r)=>a+r.tactics.flaskUses+r.tactics.lifeFlaskUses,0)/runs.length,meanSurvival:runs.reduce((a,r)=>a+r.duration,0)/runs.length,meanFlicker:runs.reduce((a,r)=>a+r.tactics.flickerUses,0)/runs.length,meanDamage:runs.reduce((a,r)=>a+r.damage,0)/runs.length}});
 scores.sort((a,b)=>b.wins-a.wins||b.meanProgress-a.meanProgress||a.meanTime-b.meanTime||b.meanSurvival-a.meanSurvival||a.meanFlasks-b.meanFlasks);
 const selected=(preferred&&scores.find(s=>s.policy.name===preferred)?.policy)||scores[0].policy,validationSeeds=[p.seed+23743,p.seed+31663,p.seed+39581].map(s=>s>>>0||1),validation=validationSeeds.map(s=>simulate(p,m,selected,s,false));
 const result=simulate(p,m,selected,validationSeeds[0],true);
 result.tactics={...result.tactics,selection:preferred&&selected.name===preferred?"manual":"auto",candidates:scores.map(x=>({...x,policy:x.policy.name})),trainingSeeds:seeds,validationSeeds,validationWins:validation.filter(r=>r.outcome==='victory').length,reportSeed:validationSeeds[0]};
 return result;
}
return {simulate,optimize,policyList,TYPES,strategies};
});
