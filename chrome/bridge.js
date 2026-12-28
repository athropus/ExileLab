// Runs only in the isolated extension world on the configured Lab origin.
let catalog;
function summarize(item,market,skill,slot,who){
  const c=market.candidates[0],a=market.baseline,o=c.output;
  if(!o||c.baseName!==item.base)throw Error(c.error||'O motor não confirmou a peça.');
  const issues=ExileMarket.inspect(item,c,market);
  if(item.counts&&Object.entries(item.counts).some(([k,n])=>c.lines[k]!==n))
    issues.push('A contagem dos modificadores divergiu. Confira as runas e os afixos.');
  const warn=[],existing=[],seen=new Set();
  const attrs={Dex:'Destreza',Int:'Inteligência',Str:'Força'};
  const req=/^(.+) exige (\d+) (Dex|Int|Str) \(disponível (\d+)\)$/;
  for(const msg of issues){
    const m=msg.match(req);
    if(!m){(market.baseIssues.includes(msg)?existing:warn).push(msg);continue}
    const [,name,need,k,have]=m,missing=need-have;
    const was=market.baseIssues.map(x=>x.match(req)).find(t=>t&&t[1]===name&&t[3]===k);
    const prior=was?was[2]-was[4]:0;
    const line=name+' exige '+need+' de '+attrs[k]+'. '+have+' disponíveis. '+(missing===1?'Falta 1':'Faltam '+missing)+'.';
    (prior>=missing?existing:warn).push(line+(prior&&missing>prior?' Antes faltavam '+prior+'.':''));
    seen.add(k);
  }
  const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
  const changes=[];
  for(const [k,label] of Object.entries({...attrs,EnergyShield:'Escudo',ManaUnreserved:'Mana livre',CritChance:'Crítico',FireResist:'Fogo',ColdResist:'Gelo',LightningResist:'Raio',ChaosResist:'Caos',ManaLeechRateTotal:'Dreno de mana/s',SkillLevel:'Nível da habilidade'})){
    if(!Number.isFinite(a[k])||!Number.isFinite(o[k])||(a[k]===o[k]&&!seen.has(k)))continue;
    const d=o[k]-a[k],suffix=/Resist|CritChance/.test(k)?'%':'';
    changes.push([label,fmt(a[k])+suffix+' → '+fmt(o[k])+suffix+' ('+(d>0?'+':'')+fmt(d)+')',Math.sign(d)]);
  }
  const projection=ExileMarket.projection(c,market);
  const valid=a.CombinedDPS>0&&Number.isFinite(o.CombinedDPS);
  if(projection)warn.unshift(projection.gaps);
  const delta=valid?(o.CombinedDPS/a.CombinedDPS-1)*100:0;
  return {who,skill,slot,name:item.name,current:market.current||'posição vazia',warn,existing,changes,
    projection:projection?.dps,
    dps:valid?(projection?'Sem compensação · DPS ':issues.length?'DPS estimado ':'DPS ')+fmt(a.CombinedDPS)+' → '+fmt(o.CombinedDPS)+' ('+(delta>0?'+':'')+fmt(delta)+'%)':'DPS inconclusivo · confira as pendências',
    tone:valid?Math.sign(delta):0,notes:[...(projection?[projection.note]:[]),...(item.warnings||[]),...(c.inactiveBonded?.length?['Efeitos vinculados inativos · '+c.inactiveBonded.length]:[])]};
}
async function simulate(build,input){
  catalog??=await (await fetch('/market-catalog.json',{redirect:'error'})).json();
  const parsed=parseXML(build.xml),profile=ExileMarket.profile(parsed,catalog);
  const skill=profile.live.find(x=>x.id===build.group);
  if(!skill)throw Error('Ative uma habilidade válida na extensão.');
  const result=ExileClipboard.add([],input.text,catalog);
  if(result.notes.length||result.added.length!==1)throw Error('Confira o anúncio em inglês. '+(result.notes[0]||'Peça incompleta.'));
  const item=result.added[0];
  item.counts=input.counts;
  const kind=item.kind;
  let slot=['Helmet','Body Armour','Gloves','Boots','Amulet','Belt'].includes(kind)?kind:
    kind==='Ring'?'Ring '+build.ring:['Shield','Buckler','Focus','Quiver'].includes(kind)?'Weapon 2':'Weapon 1';
  if(['Flask','Charm','Jewel'].includes(kind))throw Error('Use o Mercado do Lab para esta posição.');
  if(slot.startsWith('Weapon'))slot+=['','',' Swap',' Set 3'][profile.set]||'';
  const body={xml:build.xml,group:skill.id,detail:'compact',overrides:{},market:{slot,audit:true,items:[item.raw]}};
  const r=await fetch('/api/calculate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(45000)});
  const data=await r.json();
  if(!r.ok)throw Error(data.error||'Falha no motor do Lab.');
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(build.xml));
  const hash=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
  if(data.buildHash!==hash||data.mainGroup!==skill.id||data.market?.slot!==slot||data.engine?.commit!==catalog.commit||
    data.skillSelection?.active!==skill.active||data.market.weaponSet!==profile.set||data.market.effectId!==data.skillSelection.id)
    throw Error('O cenário retornado não corresponde à build ativa.');
  const equipped=parsed.equipment.find(x=>x.slot===slot)?.text?.split(/\r?\n/);
  if(equipped&&!data.market.current)data.market.current=equipped[equipped.findIndex(x=>/^Rarity:/i.test(x))+1];
  const position=slot.startsWith('Weapon 1')?'Arma principal':slot.startsWith('Weapon 2')?'Mão secundária':
    slot.replace('Ring ','Anel ').replace('Body Armour','Peitoral').replace('Helmet','Capacete').replace('Boots','Botas').replace('Gloves','Luvas').replace('Belt','Cinto').replace('Amulet','Amuleto');
  return summarize(item,data.market,skill.name,position,build.who);
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  if(m.type!=='simulate'||s.id!==chrome.runtime.id)return;
  simulate(m.build,m.item).then(reply,e=>reply({error:e.message}));return true;
});
