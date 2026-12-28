/* Small, dependency-free domain layer. The only damage calculator is PoB2. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports=factory();
  else root.ExileMarket=factory();
})(globalThis,function(){
  'use strict';
  const codes=['divine','exalted','chaos'];
  const finite=Number.isFinite;
  const attrs=['Str','Dex','Int'];
  const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
  // Large lab exports can contain hundreds of MB of historical diagnostics.
  // Read the first complete state.actual object only, with a bounded prefix.
  async function readBuildFile(file){
    if(file.size<=80e6)return {input:await file.text(),xmlOnly:false};
    const prefix=await file.slice(0,4000000).text();
    const match=/"state"\s*:\s*\{\s*"actual"\s*:\s*\{/.exec(prefix);
    if(match){
      let depth=1,quoted=false;
      for(let i=match.index+match[0].length;i<prefix.length;i++){
        const ch=prefix[i];
        if(quoted&&ch==='\\'){i++;continue}
        if(ch==='"'){quoted=!quoted;continue}
        if(quoted)continue;
        if(ch==='{')depth++;
        if(ch==='}'&&--depth===0){
          const j=JSON.parse(prefix.slice(0,i+1)+'}}'),a=j.state.actual;
          assert(j.schema==='exilelab/0.1'&&a?.source==='PoB2'&&typeof a.originalXML==='string'&&a.originalXML.length<=900000&&
            /^\s*(?:<\?xml[^>]*\?>\s*)?<PathOfBuilding2\b/.test(a.originalXML),'Backup incompatível.');
          return {input:a.originalXML,xmlOnly:true};
        }
      }
    }
    throw Error('Arquivo grande demais para restauração integral. Não encontrei a build atual no início do backup.');
  }
  function amount(v){
    assert(typeof v==='string'||typeof v==='number','Preço inválido.');
    const s=String(v??'').trim();
    assert(/^\d{1,9}(?:[,.]\d{1,6})?$/.test(s)&&Number(s.replace(',','.'))>0,'Preço inválido. Use um valor positivo sem separador de milhar.');
    return Number(s.replace(',','.'));
  }
  function converted(price,to,fx,league,now=Date.now()){
    const from=price.currency,n=amount(price.amount);
    assert(codes.includes(from)&&codes.includes(to),'Moeda sem suporte.');
    if(from===to)return n;
    const age=now-Date.parse(fx?.checkedAt);
    assert(fx?.league===league&&age>=-60000&&age<=3600000,'Câmbio ausente, vencido ou de outra liga.');
    const a=fx.rates?.[from],b=fx.rates?.[to];
    assert([a,b].every(x=>finite(x)&&x>0),'Moeda sem cotação nesta liga.');
    const result=n*a/b;
    assert(finite(result)&&result>0,'Conversão inválida.');
    return result;
  }
  function needsRates(feed,to){
    return Array.isArray(feed?.listings)&&feed.listings.length<=40&&feed.listings.some(x=>
      codes.includes(x?.price?.currency)&&x.price.currency!==to);
  }
  function clean(v,max=130){
    assert(typeof v==='string'&&v.trim()&&v.length<=max&&!/[\x00-\x1f\x7f<>{}]/.test(v),'Campo ausente ou inválido.');
    return v.trim();
  }
  function integer(v,max,min=0){assert(Number.isInteger(v)&&v>=min&&v<=max,'Valor inteiro inválido.');return v}
  const groups=['rune','enchant','implicit','explicit'];
  function encodeItem(item){
    assert(['RARE','UNIQUE','NORMAL','MAGIC'].includes(item?.rarity),'Raridade inválida.');
    const name=clean(item.name),base=clean(item.baseType);
    const rare=['UNIQUE','RARE'].includes(item.rarity);
    assert(rare||name.includes(base),'Base não confere com o nome.');
    const lines=['Rarity: '+item.rarity,name];
    if(rare)lines.push(base);
    if(item.baseId){
      assert(/^Metadata\/Items\/[a-z0-9_/]+$/i.test(clean(item.baseId,250)),'ID de base inválido.');
      lines.push('Base Type Id: '+item.baseId);
    }
    const quality=integer(item.quality,100),level=integer(item.itemLevel,100,1);
    const req=item.requirements;
    integer(req?.level,100);
    for(const k of attrs)if(req[k]!=null)integer(req[k],5000);
    lines.push('Item Level: '+level,'Quality: '+quality,'LevelReq: '+req.level);
    const sockets=integer(item.sockets,12);
    assert(Array.isArray(item.augments)&&item.augments.length<=sockets,'Encaixes incompatíveis.');
    if(sockets)lines.push('Sockets: '+Array(sockets).fill('S').join(' '));
    for(const aug of item.augments)lines.push('Rune: '+clean(aug));
    assert(Array.isArray(item.mods)&&item.mods.length<=60&&item.complete===true,'Equipamento incompleto.');
    const by={rune:[],implicit:[],explicit:[],enchant:[]};
    for(const mod of item.mods){
      assert(groups.includes(mod?.kind)&&Array.isArray(mod.lines)&&mod.lines.length>=1&&mod.lines.length<=8,'Origem ou linhas de afixo inválidas.');
      for(const canonical of mod.lines){
        const line=clean(canonical,330);
        assert(!/^(?:Rarity|Item Level|Implicits|Requires?|Rune|Sockets|Quality|Base Type Id|LevelReq|Corrupted|Mirrored)\b[:\s]*$/i.test(line)&&
          !/^(?:Rarity|Item Level|Implicits|Rune|Sockets|Quality|Base Type Id|LevelReq):/i.test(line),'Metadado em linha de modificador.');
        assert(!/^Bonded:/i.test(line)||mod.kind==='rune','Efeito vinculado fora de um encaixe.');
        const tag=mod.kind==='rune'?'{enchant}{rune}':mod.kind==='explicit'?'':'{'+mod.kind+'}';
        by[mod.kind].push(tag+line);
      }
    }
    assert(!!by.rune.length===!!item.augments.length,'Aumento sem identificação ou efeito.');
    lines.push('Implicits: '+(by.rune.length+by.enchant.length+by.implicit.length));
    for(const group of groups)lines.push(...by[group]);
    for(const k of ['corrupted','mirrored']){
      assert(typeof item[k]==='boolean','Estado de corrupção ou espelho ausente.');
      if(item[k])lines.push(k==='corrupted'?'Corrupted':'Mirrored');
    }
    const raw=lines.join('\n');
    assert(raw.length<=16000,'Item acima do limite do motor.');
    return {raw,name,base,expected:{quality,sockets,rarity:item.rarity,corrupted:item.corrupted,mirrored:item.mirrored,
      requirements:Object.fromEntries(['level',...attrs].filter(k=>req[k]!=null).map(k=>[k,req[k]])),
      counts:Object.fromEntries(groups.map(k=>[k,by[k].length]))}};
  }
  function offerLink(raw,league,origin){
    const u=new URL(clean(raw,2048));
    assert(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&!u.search,'Endereço de oferta inválido.');
    if(['www.pathofexile.com','pathofexile.com','br.pathofexile.com'].includes(u.hostname)){
      const m=u.pathname.match(/^\/trade2\/search\/poe2\/([^/]+)\/[A-Za-z0-9_=-]+\/?$/);
      assert(m&&decodeURIComponent(m[1])===league,'O link não corresponde à liga.');
      return {url:u.href,linkLabel:'Abrir pesquisa original'};
    }
    assert(origin&&u.origin===origin&&/^\/offers\/[A-Za-z0-9_-]{1,120}$/.test(u.pathname),'Destino da oferta não autorizado.');
    return {url:u.href,linkLabel:'Abrir oferta original'};
  }
  function normalizeFeed(feed,q,fx,origin,now=Date.now()){
    assert(feed?.schema==='exilelab/listings/1'&&feed.realm==='poe2'&&feed.league===q.league&&feed.treeVersion===q.treeVersion,
      'Fonte, liga ou versão da árvore incompatível.');
    assert(Array.isArray(feed.listings)&&feed.listings.length<=40,'Lote ausente ou acima de 40 ofertas.');
    const seen=new Set(),accepted=[],rejected=[];
    for(const [i,row] of feed.listings.entries()){
      try{
        const id=clean(row.id);
        assert(!seen.has(id),'Anúncio repetido.');
        assert(row.slot===q.slot&&row.category===q.category,'Categoria ou posição diferente da pesquisa.');
        assert(typeof row.observedAt==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(row.observedAt),'Horário sem fuso ou inválido.');
        const age=now-Date.parse(row.observedAt);
        assert(age>=-60000&&age<=900000&&row.available===true,'Disponibilidade sem confirmação recente.');
        const cost=converted(row.price,q.currency,fx,q.league,now);
        assert(!q.cap||cost<=q.cap,'Acima do orçamento.');
        const entry=encodeItem(row.item);
        assert(entry.expected.requirements.level<=q.maxLevel,'Nível exigido acima da build.');
        const link=offerLink(row.url,q.league,origin);
        seen.add(id);
        accepted.push({...entry,...link,id,observedAt:row.observedAt,cost,price:{amount:row.price.amount,currency:row.price.currency}});
      }catch(e){rejected.push({index:i+1,error:e.message})}
    }
    return {accepted,rejected};
  }
  function profile(b,catalog){
    const set=Number(b.sets?.item?.weaponSet||1),main=Number(b.character?.mainSocketGroup);
    const live=b.skills.flatMap((s,i)=>{
      const a=s.attributes||{};
      if(a.enabled==='false'||a.removed==='true'||a['set'+set]==='false')return [];
      const gems=s.gems.filter(g=>g.enabled!=='false');
      const gem=gems.find(g=>!/(?:\/SupportGem|^Support)/.test(g.gemId||g.skillId||''));
      if(!gem)return [];
      const meta=catalog.gems?.[gem.gemId],tags=(meta?.tags||'').split(' ').filter(Boolean);
      const score=(a.includeInFullDPS==='true'?1000:0)+(tags.includes('strike')?60:0)+
        (tags.includes('attack')||tags.includes('spell')?20:0)+gems.length*4+(+gem.level||0)/10+(+gem.quality||0)/20-
        (a.source?120:0)-(tags.some(k=>['herald','persistent','buff','mark','totem','trigger','meta','reservation','remnant'].includes(k))?80:0);
      return [{id:i+1,name:gem.nameSpec,active:Number(a.mainActiveSkill)||1,gem,score,tags,weapon:meta?.weapon,source:a.source,full:a.includeInFullDPS==='true',supports:gems.filter(g=>g!==gem).map(g=>g.nameSpec)}];
    });
    const declared=live.find(x=>x.id===main);
    const best=[...live].sort((a,b)=>b.score-a.score)[0];
    const pick=declared&&declared.source!=='Default Attack'?declared:best;
    return {live,pick,declared,set,estimated:!!pick&&pick!==declared};
  }
  function hints(profile,mods,base,goal){
    const t=profile.tags,attack=t.includes('attack'),spell=t.includes('spell');
    return mods.map(m=>{
      let w=m.weight*m.value;
      if(/Attack|to Attacks|Accuracy|Physical Damage \(arma\)/i.test(m.label)&&spell&&!attack)w=0;
      if(/Melee/i.test(m.label)&&!t.includes('melee'))w=0;
      if(t.some(tag=>['fire','cold','lightning','chaos'].includes(tag)&&m.label.toLowerCase().includes(tag)))w*=1.5;
      if(attack&&/Attack Speed/.test(m.label))w*=1.5;
      if((+base.EnergyShield||0)>(+base.Life||0)&&/Energy Shield/.test(m.label))w*=2;
      if(goal==='damage'&&m.type==='dmg'||goal==='defence'&&['def','res'].includes(m.type)||goal==='mana'&&m.type==='mana')w*=2;
      return {id:m.id,label:m.label,weight:Math.round(w*100)/100};
    }).filter(m=>m.weight>0).sort((a,b)=>b.weight-a.weight).slice(0,12);
  }
  function projection(c,market){
    const p=c.projection;
    if(!p)return null;
    const missing=p.missing,names={Dex:'Destreza',Int:'Inteligência',Str:'Força'};
    const gaps=Object.keys(names).filter(k=>missing[k]>0).map(k=>'+'+missing[k]+' de '+names[k]);
    if(missing.level>0)gaps.push('nível '+p.level+(missing.level===1?' (falta 1 nível)':' (faltam '+missing.level+' níveis)'));
    const dps=p.output?.CombinedDPS,base=market.baseline.CombinedDPS;
    const fmt=n=>n.toLocaleString('pt-BR',{maximumFractionDigits:2});
    const pct=(dps/base-1)*100;
    return {gaps:'Para viabilizar a troca · '+gaps.join(' · '),dps:Number.isFinite(dps)&&base>0?
      (c.unsupported?.length?'DPS projetado parcial · ':'DPS projetado · ')+fmt(base)+' → '+fmt(dps)+' ('+(pct>0?'+':'')+fmt(pct)+'%)':'',
      note:(missing.Dex||missing.Str||missing.Int?'Atributos virtuais apenas nesta simulação. ':'')+(missing.level?'O nível libera o requisito sem conceder bônus ou passivas.':'')};
  }
  function inspect(item,c,market){
    const errors=[...(c.issues||[])],o=c.output,a=market.baseline;
    if(c.error||!o)return [c.error||'Sem resultado.'];
    if(c.unsupported?.length)errors.push('Modificadores sem suporte completo: '+c.unsupported.join(' · '));
    if(c.requirements?.level>market.level)errors.push('Nível exigido '+c.requirements.level+'.');
    if(!finite(o.CombinedDPS)||!(a.CombinedDPS>0)||o.CombinedDPS<=0)errors.push('DPS combinado indisponível ou nulo.');
    if(o.SpiritUnreserved<0||o.ManaUnreserved<0||o.ManaCost>o.ManaUnreserved)errors.push('Recurso insuficiente para reserva ou uso.');
    if(item.base&&item.base!==c.baseName)errors.push('O motor resolveu outra base.');
    if(item.expected){
      const e=item.expected;
      if(['quality','rarity','sockets','corrupted','mirrored'].some(k=>(c[k]??(k==='sockets'?0:null))!==e[k])||
        (e.sanctified!==undefined&&e.sanctified!==c.sanctified)||groups.some(k=>c.lines?.[k]!==e.counts[k]))errors.push('Propriedades ou contagem de modificadores divergiram no PoB2.');
      for(const k of attrs)if(e.requirements[k]>o[k])errors.push('Requisito declarado de '+k+' acima do disponível.');
    }
    return [...new Set(errors)];
  }
  const weights={balanced:[.49,.29,.13,.09],damage:[.81,.07,.06,.06],defence:[.12,.70,.13,.05],mana:[.18,.12,.65,.05],value:[.49,.29,.13,.09]};
  function score(a,o,goal){
    const delta=k=>finite(a[k])&&finite(o[k])?o[k]-a[k]:0;
    const pct=(k,floor=1)=>100*delta(k)/Math.max(floor,Math.abs(a[k]||0));
    const clamp=x=>Math.max(-100,Math.min(100,x));
    // Speed, crit, added levels and damage ailments already influence CombinedDPS.
    // Do not count these benefits again or mix in the weapon's tooltip DPS.
    const damage=pct('CombinedDPS');
    const res=['Fire','Cold','Lightning','Chaos'].reduce((sum,k)=>{
      const key=k+'Resist',cap=key+'Max';
      return sum+(!finite(a[key])||!finite(o[key])?0:Math.min(o[key],o[cap]??75)-Math.min(a[key],a[cap]??75));
    },0);
    const defence=.4*clamp(pct('EnergyShield',150))+.12*clamp(pct('Life',150))+.28*clamp(pct('TotalEHP',500))+.8*res;
    const mana=clamp(100*(delta('ManaRegenRecovery')+delta('ManaLeechRateTotal')+delta('ManaOnHitRate')-delta('ManaPerSecondCost'))/Math.max(10,a.ManaPerSecondCost||0));
    const sustain=.7*mana+.15*clamp(pct('Mana',100))+.15*clamp(pct('SpiritUnreserved',20));
    const utility=.45*delta('ShockChance')+.15*clamp(pct('FreezeBuildupAvg',10))+.15*clamp(pct('ElectrocuteBuildupAvg',10))+.25*clamp(pct('EffectiveMovementSpeedMod'));
    const parts=[damage,defence,sustain,utility];
    return parts.reduce((s,x,i)=>s+x*(weights[goal]||weights.balanced)[i],0);
  }
  function rank(rows,goal){
    return rows.map(row=>{
      const issues=inspect(row.item,row.c,row.market);
      const impact=issues.length?null:score(row.market.baseline,row.c.output,goal);
      const value=row.item.cost>0&&impact>0?impact/row.item.cost:null;
      return {...row,issues,impact,value};
    }).sort((a,b)=>Number(!!a.issues.length)-Number(!!b.issues.length)||
      (goal==='value'?(b.value||0)-(a.value||0):0)||(b.impact??-Infinity)-(a.impact??-Infinity)||(a.item.cost||0)-(b.item.cost||0));
  }
  return {projection,readBuildFile,amount,converted,needsRates,encodeItem,offerLink,normalizeFeed,profile,hints,inspect,score,rank};
});
