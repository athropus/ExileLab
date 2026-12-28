// Synthetic XML. No player snapshots and no market or account access.

const assert = require('node:assert/strict');
const {run} = require('./handler.cjs');
const xml = '<PathOfBuilding2><Build level="90" className="Monk" targetVersion="0_1" mainSocketGroup="1" characterLevelAutoMode="false"/>'+
  '<Tree activeSpec="1"><Spec treeVersion="1_0" classId="10" ascendClassId="0" nodes="" /></Tree>'+
  '<Items activeItemSet="1"><Item id="1">Rarity: RARE\nTest Staff\nLong Quarterstaff\nQuality: 0\nImplicits: 0\n+80 to Dexterity\n+80 to Intelligence</Item>'+
  '<ItemSet id="1" weaponSet="1"><Slot name="Weapon 1" itemId="1"/></ItemSet></Items>'+
  '<Skills activeSkillSet="1"><SkillSet id="1"><Skill enabled="true" mainActiveSkill="1" set1="true">'+
  '<Gem nameSpec="Tempest Flurry" gemId="Metadata/Items/Gems/SkillGemTempestFlurry" skillId="TempestFlurryPlayer" level="12" quality="0" enabled="true" count="1"/>'+
  '</Skill></SkillSet></Skills></PathOfBuilding2>';
const options={xml,group:1,detail:'compact'};
const slot='Ring 1';
const ring='Rarity: RARE\nDawn Band\nGold Ring\nItem Level: 80\nQuality: 0\nLevelReq: 30\nImplicits: 1\n{implicit}10% increased Rarity of Items found\nAdds 9 to 23 Lightning Damage to Attacks\n+30 to maximum Mana';
const staff='Rarity: RARE\nOther Staff\nLong Quarterstaff\nQuality: 20\nSockets: S\nRune: Soul Core of Citaqualotl\nImplicits: 1\n{enchant}{rune}40% increased Elemental Damage with Attacks\nAdds 5 to 15 Physical Damage\nCorrupted';
async function main(){
  const t=Date.now();
  const r=await run({...options,market:{slot,audit:true,items:[ring,staff,'Rarity: RARE\nDawn\nNot A Real Base',ring.replace('LevelReq: 30','LevelReq: 95'),ring]}});
  const [first,wrong,unknown,higher,last]=r.market.candidates;
  console.log('Native market',r.skill,r.market.effectId,r.market.baseline.CombinedDPS,first.output?.CombinedDPS,first.error,Date.now()-t,'ms');
  console.log('Skill variants',JSON.stringify(r.availableSkills));
  assert.equal(r.skill,'Tempest Flurry');
  assert.ok(r.market.baseline.CombinedDPS>0);
  assert.ok(first.output?.CombinedDPS>r.market.baseline.CombinedDPS,first.error);
  assert.ok(wrong.error && unknown.error);
  console.log('Level projection',JSON.stringify([higher.requirements,higher.projection?.missing,higher.projection?.level]));
  assert.equal(higher.projection?.missing.level,5);
  assert.equal(higher.projection.level,95);
  assert.equal(higher.projection.output.CombinedDPS,first.output.CombinedDPS);
  assert.equal(last.projection,undefined);
  assert.deepEqual(first.output,last.output);
  assert.ok(first.output.Mana>r.market.baseline.Mana);
  const full=await run({...options,scenario:{equipment:[{slot,item:ring}]}});
  for(const k of ['CombinedDPS','TotalDPS','Mana','Speed','CritChance','EnergyShield']){
    const expected=full.scenario.after[k],actual=first.output[k];
    assert.ok(Number.isFinite(actual)&&Math.abs(expected-actual)<=1e-6*Math.max(1,Math.abs(expected)),k+' '+expected+' vs '+actual);
  }
  const model=await run({...options,market:{slot,audit:true,models:[{name:'Andvarius',baseType:'Gold Ring'}]}});
  const u=model.market.candidates[0];
  assert.ok(u.model && u.output.Dex>model.market.baseline.Dex, u.error||'Unique model failed');
  const weapon=await run({...options,market:{slot:'Weapon 1',audit:true,items:[staff]}});
  const w=weapon.market.candidates[0];
  assert.ok(w.corrupted && w.quality===20 && w.lines.rune===1, w.error||JSON.stringify([w.quality,w.corrupted,w.lines]));
  console.log("Native requirements", JSON.stringify(w.issues));
  assert.ok(w.issues.some(x=>x.includes("Tempest Flurry")),"Missing gem requirement failure");
  console.log('Virtual requirements',JSON.stringify([w.projection?.missing,w.projection?.output?.Dex,w.projection?.output?.Int,w.projection?.output?.CombinedDPS]));
  assert.ok(w.projection?.output?.CombinedDPS>0);
  assert.equal(w.projection.output.Dex,w.output.Dex+w.projection.missing.Dex);
  assert.equal(w.projection.output.Int,w.output.Int+w.projection.missing.Int);
  assert.equal(w.output.Dex,11);
  assert.equal(weapon.market.baseline.Dex,91);
  // Give the test Monk permanent attributes outside the swapped weapon.
  const equipped=xml.replace('<ItemSet id="1"', '<Item id="2">Rarity: RARE\nLab Ring\nGold Ring\nQuality: 0\nImplicits: 0\n+180 to Dexterity\n+180 to Intelligence</Item><ItemSet id="1"')
    .replace('</ItemSet>', '<Slot name="Ring 2" itemId="2"/></ItemSet>');
  const fs=require('node:fs'),page=fs.readFileSync('index.html','utf8');
  const parse=require('node:vm').runInNewContext(page.slice(page.indexOf('function shopNormalize('),page.indexOf('function shopOfferFromText('))+
    fs.readFileSync('market-capture.js','utf8')+'\nreadMarketCapture');
  const captures=require('./market-staves.cjs').map(parse);
  const audit=await run({...options,xml:equipped,market:{slot:'Weapon 1',audit:true,items:captures.map(x=>x.raw)}});
  const results=audit.market.candidates;
  console.log('Native Trade cards',JSON.stringify(results.map(x=>({base:x.baseName,error:x.error,level:x.output?.SkillLevel,
    dps:x.output?.CombinedDPS,issues:x.issues,unsupported:x.unsupported,inactive:x.inactiveBonded,quality:x.quality,
    sockets:x.sockets,rarity:x.rarity,sanctified:x.sanctified,counts:x.lines}))));
  const core=require('../market-core.js');
  for(const [i,candidate] of results.entries()){
    const capture=captures[i];
    const base=capture.raw.split('\n')[2];
    assert.equal(candidate.baseName,base,candidate.error);
    assert.ok(candidate.output.CombinedDPS>0);
    assert.equal(candidate.output.SkillLevel,audit.market.baseline.SkillLevel+(i?4:0));
    assert.deepEqual(core.inspect({...capture,base},candidate,audit.market),[]);
  }
  assert.equal(results[2].inactiveBonded.length,2);
  assert.equal(results[2].sanctified,true);
  const copied=require('./market-copy.cjs');
  const mixed=parse(copied.staff);
  const clipboard=require('../market-clipboard.js');
  const game=clipboard.add([],copied.gameStaff,{bases:{'Dreaming Quarterstaff':'Warstaff'}}).added[0];
  const actual=await run({...options,xml:equipped,market:{slot:'Weapon 1',audit:true,items:[mixed.raw,game.raw]}});
  const native=actual.market.candidates[1];
  const tested=actual.market.candidates[0];
  console.log('Idol + Perfect Storm',JSON.stringify({error:tested.error,lines:tested.lines,unsupported:tested.unsupported,issues:tested.issues,
    inactive:tested.inactiveBonded,level:tested.output?.SkillLevel,fire:tested.output?.FireResist,original:actual.market.baseline.FireResist}));
  assert.equal(tested.baseName,'Dreaming Quarterstaff',tested.error);
  assert.ok(tested.output.CombinedDPS>0);
  assert.equal(tested.output.SkillLevel,actual.market.baseline.SkillLevel+5);
  assert.equal(tested.lines.rune,6);
  assert.equal(tested.lines.explicit,6);
  assert.equal(tested.inactiveBonded.length,3);
  assert.equal(tested.output.FireResist,actual.market.baseline.FireResist-20);
  // The pinned PoB2 knows the base but does not model this one implicit.
  // Keep the partial calculation visible, without promoting an unsupported swap.
  const issues=core.inspect({...mixed,base:tested.baseName},tested,actual.market);
  assert.deepEqual(tested.unsupported.map(x=>x.toLowerCase()),['50% increased broken stance magnitude']);
  assert.equal(issues.length,1);
  assert.match(issues[0],/broken stance magnitude/i);
  const [partial]=core.rank([{item:{...mixed,base:tested.baseName},c:tested,market:actual.market}],'damage');
  assert.equal(partial.impact,null);
  assert.equal(partial.value,null);
  // A copied weapon and the equivalent card must yield the same simulation.
  assert.equal(native.baseName,game.base,native.error);
  assert.deepEqual(native.lines,tested.lines);
  assert.deepEqual(native.inactiveBonded,tested.inactiveBonded);
  assert.deepEqual(native.unsupported.map(x=>x.toLowerCase()),tested.unsupported.map(x=>x.toLowerCase()));
  assert.equal(core.inspect(game,native,actual.market).length,1);
  for(const metric of ['CombinedDPS','SkillLevel','FireResist','ColdResist','LightningResist']){
    assert.ok(Number.isFinite(native.output[metric]),metric);
    assert.ok(Math.abs(native.output[metric]-tested.output[metric])<1e-6,metric);
  }
  console.log('Native clipboard weapon matched the Trade card, including rune effects and the unsupported implicit');
  const weapons=await run({...options,market:{slot:'Weapon 1',audit:true,models:[
    {name:'Pillar of the Caged God',baseType:'Long Quarterstaff'},
    {name:'Pillar of the Caged God',baseType:'Runeforged Long Quarterstaff'},
    {name:'Pillar of the Caged God',baseType:'Runemastered Long Quarterstaff'},
    {name:'The Sentry',baseType:'Gothic Quarterstaff'}
  ]}});
  console.log("Native weapon models", JSON.stringify(weapons.market.candidates.map(x=>x.error||x.baseName)));
  assert.deepEqual(weapons.market.candidates.map(x=>x.baseName),['Long Quarterstaff','Runeforged Long Quarterstaff','Runemastered Long Quarterstaff','Gothic Quarterstaff']);
  assert.ok(weapons.market.candidates.every(x=>x.output));
  assert.equal(r.market.weaponSet,1);
  assert.deepEqual(first.issues,[]);
  assert.deepEqual(first.unsupported,[]);
  assert.equal(first.lines.implicit,1);
  assert.equal(first.lines.explicit,2);
  assert.equal(r.skillSelection.weaponSet,1);
  assert.ok(r.skillSelection.flags.attack);
  console.log('Native ring comparison', JSON.stringify({before:r.market.baseline.CombinedDPS,after:first.output.CombinedDPS,issues:first.issues,counts:first.lines}));
  for(const statSet of [2,3]){
    const selection={active:1,statSet};
    const sim=await run({...options,selection,market:{slot,audit:true,items:[ring]}});
    const check=await run({...options,selection,scenario:{equipment:[{slot,item:ring}]}});
    const fast=sim.market.candidates[0].output.CombinedDPS, replaced=check.scenario.after.CombinedDPS;
    console.log("Native stat set",statSet,fast,replaced);
    assert.ok(fast>0 && Math.abs(fast-replaced)<=1e-6*Math.max(1,replaced));
  }
  console.log('ExileLab market native passed',JSON.stringify({skill:r.skill,before:r.market.baseline.CombinedDPS,after:first.output.CombinedDPS,full:full.scenario.after.CombinedDPS,unique:u.name,weapon:w.name,elapsedMs:Date.now()-t}));
}
if(require.main===module){
  process.env.EXILE_SYNTHETIC_TEST='1';
  main().catch(e=>{console.error(e);process.exitCode=1});
}
module.exports={xml,ring,staff};
