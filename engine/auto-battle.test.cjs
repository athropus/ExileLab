'use strict';
const assert=require('node:assert/strict'),A=require('../auto-battle-model.js'),P=require('../auto-battle.js');
const o={Life:5000,LifeUnreserved:5000,EnergyShield:500,Mana:200,ManaUnreserved:200,Speed:4,AverageDamage:100,TotalDPS:400,ManaCost:15,ManaRegenRecovery:2,PowerChargesMax:4,PowerChargesDuration:15,FrenzyChargesMax:3,HitChance:100,CritChance:100,FreezeBuildupAvg:0};
for(const k of A.TYPES){o[k+'EnemyDamage']=0;o[k+'TakenHit']=0}
const skill=(name,fields={})=>({name,output:{...o,...fields}});
const model=()=>({primary:{...skill('Ice Strike'),buff:{...o,AverageDamage:170}},basic:skill('Quarterstaff Strike',{ManaCost:0,AverageDamage:40}),initialPower:0,resonance:true,notes:[],staff:{...skill('Charged Staff',{ManaCost:10,Speed:2}),retain:0},mark:{...skill("Sniper's Mark",{ManaCost:10,Cooldown:6,Duration:8}),castTime:.5,extra:0,randomExtra:0},bell:{summon:skill('Tempest Bell',{ManaCost:10,Duration:6,Cooldown:.5,Speed:4}),impact:skill('Tempest Bell · impacto',{AverageDamage:30}),pulse:skill('Tempest Bell · onda',{AverageDamage:100}),limit:2,combo:4,hits:10},flicker:Object.fromEntries([1,2,3,4].map(c=>[c,skill('Flicker Strike',{ManaCost:20,Speed:8,AverageDamage:150,AverageBurstHits:1+2*c,AverageBurstDamage:150*(1+2*c)})])),flickerRetain:0,flask:{name:'Mana Flask',recovery:150,instant:0,duration:3,maxCharges:20,chargeCost:10,chargeRegen:0,lowManaMultiplier:1.7}});
const p={hp:20000,bossES:0,interval:2,limit:40,seed:42,uptime:1,avoid:0},pol=A.policyList[0];
let a=A.simulate(p,model(),pol);
assert.ok(a.tactics.markUses>0);assert.ok(a.tactics.chargeGains>0);assert.ok(a.tactics.staffUses>0);assert.ok(a.tactics.bellUses>0);assert.ok(a.tactics.flaskUses<=2);assert.ok(a.player.mana>=0);assert.ok(a.timeline.every(t=>t.power<=4&&t.bells<=2&&t.mana>=0&&t.flaskCharges>=0));
const firstBell=a.actions.find(x=>x.name==='Tempest Bell');assert.ok(a.actions.filter(x=>x.name==='Ice Strike'&&x.time<firstBell.time).length>=4);
assert.deepEqual(a,A.simulate(p,model(),pol));
let b=model();b.resonance=false; a=A.simulate(p,b,pol);assert.equal(a.tactics.chargeGains,0);assert.equal(a.tactics.staffUses,0);assert.equal(a.tactics.flickerUses,0);
b=model();b.initialPower=4;b.primary.output.Mana=0;b.primary.output.ManaUnreserved=0;b.flask=null;a=A.simulate(p,b,pol);assert.equal(a.spent,0);assert.ok(a.bySkill['Quarterstaff Strike'].damage>0);
b=model();b.initialPower=4;b.staff=null;b.bell=null;a=A.simulate({...p,hp:100000},b,A.policyList[6]);assert.ok(a.tactics.flickerUses>0);assert.ok(a.log.filter(x=>x.label==='Flicker Strike').length>1);assert.ok(a.actions.some(x=>x.name==='Flicker Strike'));
a=A.optimize(p,model());assert.equal(a.tactics.candidates.length,8);assert.equal(a.tactics.trainingSeeds.some(x=>a.tactics.validationSeeds.includes(x)),false);assert.deepEqual(a,A.optimize(p,model()));
b=model();b.primary.output.PhysicalTakenHit=10000;b.primary.output.PhysicalEnemyDamage=12000;a=A.simulate(p,b,pol);assert.equal(a.outcome,'defeat');assert.ok(a.deathHit);assert.equal(a.damageBreakdown.Physical.taken,10000);
const discovered=P.discover({skills:[{attributes:{enabled:'true'},gems:[{nameSpec:'Ice Strike',enabled:'true'}]},{attributes:{enabled:'true'},gems:[{nameSpec:'Tempest Bell',enabled:'true'}]}]},{gems:[{group:2,index:1,enabled:false}]});assert.ok(discovered.ice);assert.equal(discovered.bell,undefined);
console.log('Auto Arena: geração condicionada, consumo, frasco finito, sino, fallback, burst temporal, morte e validação determinística OK');
