/* global shopNormalize, shopMobileMod, shopMobileItem, SHOP_MOBILE_BASES */
// Each print has its own boundaries. Never stitch two different offers into a weapon.
function marketCaptureBatch(text){
  if(typeof text!=='string'||!text.trim())throw Error('O texto do anúncio está vazio.');
  const cards=text.split(/\r?\n=== EXILELAB ===\r?\n/);
  if(cards.length>3||text.length>6000)throw Error('Selecione até três prints por comparação.');
  return cards;
}
function captureRow(original){
  const s=shopNormalize(original)
    .replace(/[‐‑–—−]/g,'-').replace(/\s*:\s*/g,': ').replace(/\s+%/g,'%')
    .replace(/^[|¦]+\s*|\s*[|¦]+$/g,'').replace(/\.$/,'').trim()
    .replace(/^(?:[ps$][0-9sa]\s+)?\+\s*p\d\s+|^[ps$]\s*[0-9sa]\s+/,'')
    .replace(/^\+\s+(\d)/,'+$1').replace(/\bclassi\s*fica[cg]ao\b/g,'classificacao')
    .replace(/\bto\s+dos os elementos\b/g,'todos os elementos')
    .replace(/\bfii?sii?cc?o\b/g,'fisico').replace(/ignigao$/,'ignicao')
    .replace('habilidades de combate corpo','habilidades corpo')
    .replace(/^(\d+)% de aumento no dano fisico$/,'aumento de $1% no dano fisico')
    .replace(/^drena ([\d.,]+)% do dano fisico como (mana|vida)$/,'sanguessugas representam $1% do dano fisico em $2');
  // Spurious spaces, dropped colons and missing accents in the property labels.
  const field=s.match(/^([a-z ]+?)\s*:?\s*(\+?\d.*)$/);
  if(!field)return s;
  const label=({danosfisicos:'danos fisicos',danofisico:'dano fisico',physicaldamage:'physical damage',
    danoderelampago:'dano de relampago',danoderaio:'dano de raio',lightningdamage:'lightning damage',
    chancedeacertocritico:'chance de acerto critico',criticalhitchance:'critical hit chance',
    ataquesporsegundo:'ataques por segundo',attackspersecond:'attacks per second',
    niveldoitem:'nivel do item',itemlevel:'item level',qualidade:'qualidade',quality:'quality',
    requisitosnivel:'requisitos: nivel',solicitarnivel:'solicitar: nivel',requireslevel:'requires: level'
  })[field[1].replace(/\s/g,'')];
  if(!label)return s;
  return label+(label.includes(':')?' ':': ')+field[2].replace(/(\d)\s*([.,])\s*(?=\d)/g,'$1$2');
}
function captureBase(lines){
  const keys=Object.keys(SHOP_MOBILE_BASES);
  const compact=s=>shopNormalize(s).replace(/[^a-z]/g,'');
  // Look only above the stats. Extra OCR characters around the gilded frame
  // are common; a second possible base must still go to manual review.
  for(let i=1;i<Math.min(lines.length,12);i++){
    if(/^(?:danos? fisicos?|physical damage|nivel do item|item level):/.test(captureRow(lines[i])))break;
    const label=compact(lines[i]);
    const matches=keys.filter(k=>label.includes(compact(k)));
    if(matches.length===1)return {bi:i,key:matches[0]};
    if(matches.length>1)break;
  }
  throw Error('Não identifiquei a base. Confira a linha abaixo do nome do item.');
}
function captureQuality(body,base,physical,speed,total,warnings){
  if(body.some(x=>/^(quality|qualidade):/.test(x)))return;
  let q=0;
  if(physical&&speed>0&&total>0&&(base.aps||base.name==='Dreaming Quarterstaff')){
    // Trade can report DPS at 20% quality while showing the unscaled physical range.
    // Use a value only if it is the sole integer reproducing the displayed DPS.
    let elemental=0;
    for(const line of body.slice(2)){
      let x;try{x=shopMobileMod(line)}catch{continue}
      const m=x.match(/^adds (\d+) to (\d+) (fire|cold|lightning|chaos) damage$/i);
      if(m)elemental+=Number(m[1])+Number(m[2]);
    }
    const [lo,hi]=physical.split('-').map(Number);
    const possible=Array.from({length:21},(_,i)=>i).filter(v=>
      Math.abs((Math.floor(lo*(100+v)/100)+Math.floor(hi*(100+v)/100)+elemental)*speed/2-total)<.03);
    if(possible.length===1)q=possible[0];
  }
  warnings.push(q?'Qualidade estimada pelo DPS da arma em '+q+'%. Confirme a qualidade real no Trade.':
    'Qualidade ilegível ou ausente. Cenário conservador com 0%.');
  body.push('Quality: +'+q+'%');
}
function checkCaptureWeapon(base,data,physical,speed,elementRanges){
  if(!base.aps)return;
  const lines=[...data.explicit,...data.rune];
  const sum=rx=>lines.reduce((n,s)=>n+Number(s.match(rx)?.[1]||0),0);
  const flat=type=>lines.reduce((pair,s)=>{
    const m=s.match(/^Adds (\d+) to (\d+) (\w+) Damage$/i);
    if(m&&m[3].toLowerCase()===type){pair[0]+=+m[1];pair[1]+=+m[2]}
    return pair;
  },[0,0]);
  for(const [type,range] of Object.entries(elementRanges)){
    if(flat(type).join('-')!==range)throw Error('O dano elemental do cabeçalho diverge dos afixos. Confira '+range+'.');
  }
  const inc=sum(/^(\d+)% increased Attack Speed$/i);
  if(Math.abs(speed-base.aps*(1+inc/100))>.006)
    throw Error('A velocidade não confere com a base. Confira ataques por segundo e o bônus de velocidade.');
  const crit=Number(data.props.find(x=>x.startsWith('Critical Hit Chance:')).split(': ')[1].replace('%',''));
  if(Math.abs(crit-base.crit*(1+sum(/^([\d.]+)% increased Critical Hit Chance$/i)/100))>.01)
    throw Error('Confira a chance de crítico e o bônus de dano crítico.');
  const add=flat('physical'),roll=sum(/^(\d+)% increased Physical Damage$/i);
  const shown=physical.split('-').map(Number);
  const consistent=[0,data.quality].some(q=>base.basePhysical.every((n,i)=>
    Math.abs(Math.round((n+add[i])*(100+roll)/100*(100+q)/100)-shown[i])<=1));
  if(!consistent)throw Error('O dano físico diverge da base e dos afixos. Confira o intervalo '+physical+'.');
}
function captureSockets(data){
  const {rune,beastRunes}=data;
  let names=[];
  if(beastRunes)names=beastRunes;
  else if(rune.length){
    const iron=rune[0].match(/^(\d+)% increased Physical Damage$/i);
    const m=rune[0].match(/^Adds (\d+) to (\d+) (Fire|Lightning) Damage$/i);
    const fire=m?.[3].toLowerCase()==='fire';
    const n=iron?Number(iron[1])/20:Number(m?.[1])/(fire?13:1);
    const bond=iron?iron[1]+'% increased effect of fully broken armour':
      n*30+'% increased '+(fire?'ignite magnitude':'magnitude of shock you inflict');
    if(!Number.isInteger(n)||n<1||n>4||rune.length!==2||(!iron&&Number(m[2])!==n*(fire?16:30))||
       shopNormalize(rune[1])!=='bonded: '+bond)throw Error('Confira as runas e a linha de efeito vinculado.');
    names=Array(n).fill(iron?'Perfect Iron Rune':'Greater '+(fire?'Desert':'Storm')+' Rune');
  }
  if(data.sockets&&data.sockets.slice(9).replace(/[^S]/g,'').length!==names.length)
    throw Error('Os encaixes não conferem com as runas identificadas.');
  return names.length?['Sockets: '+names.map(()=>'S').join(' '),...names.map(x=>'Rune: '+x)]:[];
}
function readMarketCapture(text){
  const fail=msg=>{throw Error(msg)};
  if(!text||text.length>6000||/[\x00-\x08\x0b-\x1f<>]/.test(text.replace(/\r/g,'')))fail('Texto inválido.');
  const lines=text.split(/\r?\n/).map(x=>x.trim().replace(/\s+/g,' ')).filter(Boolean);
  const norm=shopNormalize,rows=lines.map(captureRow);
  if(rows.filter(x=>/^(nivel do item|item level):/.test(x)).length!==1)fail('Nível do item ausente ou repetido. Use uma peça por imagem.');
  const warnings=['Estimativa do print. Confira afixos, encaixes e preço no Trade.'];
  if(/^Rarity: (?:RARE|UNIQUE|MAGIC|NORMAL)$/i.test(lines[0])&&lines.some(x=>/^Implicits: \d+$/.test(x)))
    return {raw:lines.join('\n'),warnings};
  if(/^Rarity: /i.test(lines[0])&&lines.includes('--------'))return {raw:lines.join('\n'),warnings};
  const {bi,key}=captureBase(lines),base=SHOP_MOBILE_BASES[key];
  const name=lines[bi-1].replace(/^\(?[A-Za-z],\s+|\s+[a-z]:.*$/g,'').replace(/^[^A-Za-zÀ-ÿ]*|[^A-Za-zÀ-ÿ]*$/g,'').slice(0,80);
  if(!name)fail('Confira o nome acima da base.');
  const body=[name,key],ranges={};
  let price='',physical,speed,ice=0,trigger=false;
  const total=Number(norm(text).match(/\bdps\s*:?\s*([\d.,]+)/)?.[1]?.replace(',','.'));
  for(let i=bi+1;i<rows.length;i++){
    let s=rows[i];
    if(!s||/^[ps$][0-9sa]$/.test(s))continue;
    // Broken frame ornaments can form a row between the base and class label.
    if(i===bi+1&&/^(bastao|cajado|quarterstaff)$/.test(rows[i+1])&&!/\d/.test(s)&&/[|=—-]/.test(s))continue;
    if(/^(?:dps\b|taxa:|fee:)/.test(s))break;
    if(/^(?:preco desejado|preco de venda|asking price):?/.test(s)){
      const amount=rows[i+1]?.match(/^([\d.,]+)\s*(?:x|×).*?(divino|divine|exalted|exaltado|caos|chaos)s?$/);
      if(amount)price=amount[1]+' '+amount[2];
      break;
    }
    const m=s.match(/^[~-]?\s*(?:b\s*\/\s*[o0]|price|preco:)\s*(\d+(?:[.,]\d+)?)\s+(.+)/);
    if(m){
      if(/^(divino|divine|exalted|exaltado|caos|chaos)s?$/.test(m[2]))price=m[1]+' '+m[2];
      break;
    }
    const grant=s.match(/^concede fragmentos de gelo de nivel de habilidade (\d+)$/);
    if(grant&&!ice){ice=Number(grant[1]);continue}
    if(s==='acione fragmentos de gelo ao atingir um inimigo congelado'&&!trigger){trigger=true;continue}
    // Coloured totals describe the weapon. They are never extra flat damage.
    const el=s.match(/^(?:danos? (?:de )?(relampago|raio|eletrico|fogo|gelo|frio|caos)|(lightning|fire|cold|chaos) damage):\s*(\d+)\s*-\s*(\d+)$/);
    if(el){
      const kind=el[2]||({relampago:'lightning',eletrico:'lightning',raio:'lightning',frio:'cold',gelo:'cold',fogo:'fire',caos:'chaos'})[el[1]];
      if(ranges[kind])fail('Há dois totais de dano do mesmo tipo.');
      ranges[kind]=el[3]+'-'+el[4];continue;
    }
    if(/^(?:dano elemental|elemental damage):/.test(s)){
      warnings.push('Dano elemental calculado pelos afixos e pela base, sem somar o total exibido.');
      continue;
    }
    if(/^(danos? fisicos?|physical damage):/.test(s))physical=s.split(': ')[1].replace(/\s/g,'');
    if(/^(ataques por segundo|attacks per second):/.test(s))speed=Number(s.split(': ')[1].replace(',','.'));
    // Rejoin wrapped modifiers only when the combined line has a known translation.
    if(rows[i+1]&&/[a-z]$/.test(s)){
      const combined=(s+' '+rows[i+1]).replace('habilidades de combate corpo','habilidades corpo');
      try{shopMobileMod(combined);s=combined;i++}catch{/* Validate separately below. */}
    }
    body.push(s);
  }
  captureQuality(body,base,physical,speed,total,warnings);
  if(!!ice!==trigger||ice>40)fail('Fragmentos de Gelo incompletos.');
  if(ice){
    body.unshift('Rarity: Rare');
    warnings.unshift('Fragmentos de Gelo de nível '+ice+' só disparam ao atingir inimigos congelados. O dano extra fica fora da comparação.');
  }
  const parsed=shopMobileItem(body),d=parsed.data;
  const {explicit,implicit,rune}=d;
  if(ice&&explicit.length!==5)fail('Afixos do bastão incompletos.');
  if(!explicit.length)fail('Afixos incompletos.');
  if(d.level<1||d.level>100||d.quality>30||d.props.length!==3||new Set(d.props.map(x=>x.split(':')[0])).size!==3)
    fail('Confira nível, qualidade e propriedades repetidas na leitura.');
  checkCaptureWeapon(base,d,physical,speed,ranges);
  const sockets=captureSockets(d);
  if(d.beastRunes)warnings.push('Runas identificadas pelos pares de efeitos. O PoB2 verifica se os efeitos vinculados estão ativos.');
  const raw=['Rarity: '+d.rarity.toUpperCase(),name,base.name,'Item Level: '+d.level,
    'Quality: '+d.quality,'LevelReq: '+d.req.match(/\d+/)[0],
    ...sockets,'Implicits: '+(rune.length+Number(!!implicit)),...rune.map(x=>'{enchant}{rune}'+x),
    ...(implicit?['{implicit}'+implicit]:[]),...explicit,...(d.corrupted?['Corrupted']:[]),
    ...(d.sanctified?['Sanctified']:[])].join('\n');
  // Audit the native reconstruction against the observed card before ranking.
  const expected=base.aps?{
    quality:d.quality,rarity:d.rarity.toUpperCase(),sockets:Math.max(0,sockets.length-1),
    corrupted:d.corrupted,mirrored:false,sanctified:d.sanctified,
    counts:{explicit:explicit.length,implicit:Number(!!implicit),rune:rune.length,enchant:0},
    requirements:Object.fromEntries([...d.req.matchAll(/(\d+) (Dex|Int|Str)/g)].map(m=>[m[2],+m[1]]))
  }:undefined;
  return {raw,ice,warnings:[...warnings,...parsed.warnings],price,expected,
    estimatedQuality:rows.some(x=>/^(quality|qualidade):/.test(x))?null:d.quality};
}
if(typeof module==='object')module.exports=readMarketCapture;
