/* global shopNormalize, shopMobileMod, shopMobileItem, SHOP_MOBILE_BASES */
function readMarketCapture(text){
  const fail=msg=>{throw Error(msg+' Confira o print de uma única peça, do nome ao preço.')};
  if(!text||text.length>6000||/[\x00-\x08\x0b-\x1f<>]/.test(text.replace(/\r/g,'')))fail('Texto inválido.');
  const lines=text.split(/\r?\n/).map(x=>x.trim().replace(/\s+/g,' ')).filter(Boolean);
  const norm=shopNormalize;
  if(lines.filter(x=>/^(nivel do item|item level)\s*:/i.test(norm(x))).length!==1)fail('Nível do item ausente ou repetido.');
  const warnings=['Estimativa do print. Confira afixos, encaixes e preço no Trade.'];
  if(/^Rarity: (?:RARE|UNIQUE|MAGIC|NORMAL)$/i.test(lines[0])&&lines.some(x=>/^Implicits: \d+$/.test(x)))
    return {raw:lines.join('\n'),warnings};
  if(/^Rarity: /i.test(lines[0])&&lines.includes('--------'))return {raw:lines.join('\n'),warnings};
  let bi=-1,key;
  for(let i=1;i<lines.length;i++){
    const keys=Object.keys(SHOP_MOBILE_BASES).filter(k=>(' '+norm(lines[i]).replace(/[^a-z -]/g,' ')+' ').includes(' '+k+' '));
    if(keys.length===1){bi=i;key=keys[0];break}
  }
  if(!key)fail('Base sem identificação segura nesta prévia.');
  const name=lines[bi-1].replace(/^\(?[A-Za-z],\s+|\s+[a-z]:.*$/g,'').replace(/^[^A-Za-zÀ-ÿ]*|[^A-Za-zÀ-ÿ]*$/g,'').slice(0,80);
  const body=[name,key],base=SHOP_MOBILE_BASES[key];
  let price='',physical,speed,ice=0,trigger=false;
  for(const original of lines.slice(bi+1)){
    let s=norm(original).replace(/^(?:[ps$][0-9sa]\s+)?\+\s*p\d\s+|^[ps$][0-9sa]\s+/,'').replace(/\s*:\s*/g,': ').replace(/\s+%/g,'%')
      .replace('habilidades de combate corpo','habilidades corpo').replace(/ignigao$/,'ignicao').replace(/[–—]/g,'-');
    if(!s)continue;
    s=s.trim().replace(/\.$/,'').replace(/^(\d+)% de aumento no dano fisico$/,'aumento de $1% no dano fisico')
      .replace(/^drena ([\d.,]+)% do dano fisico como (mana|vida)$/,'sanguessugas representam $1% do dano fisico em $2')
      .replace(/^\+(\d+) para a classificacao de precisao$/,'+$1 to Accuracy Rating');
    const grant=s.match(/^concede fragmentos de gelo de nivel de habilidade (\d+)$/);
    if(grant&&!ice){ice=Number(grant[1]);continue}
    if(s==='acione fragmentos de gelo ao atingir um inimigo congelado'&&!trigger){trigger=true;continue}
    const m=s.match(/^[~-]?\s*(?:b\s*\/\s*o|price|preco:)\s*(\d+(?:[.,]\d+)?)\s+(.+)/);
    if(m){
      if(/^(divino|divine|exalted|exaltado|caos|chaos)s?$/.test(m[2]))price=m[1]+' '+m[2];
      break;
    }
    if(/^dps:/.test(s))break;
    if(/^(?:dano elemental|elemental damage):/.test(s)){
      warnings.push('Dano elemental calculado pelos afixos e pela base, sem somar o total exibido.');
      continue;
    }
    if(/^(danos? fisicos?|physical damage):/.test(s))physical=s.split(': ')[1].replace(/\s/g,'');
    if(/^(ataques por segundo|attacks per second):/.test(s))speed=Number(s.split(': ')[1].replace(',','.'));
    body.push(s);
  }
  if(!body.some(x=>/^(quality|qualidade):/.test(x))){
    const total=Number(norm(text).match(/\bdps\s*:\s*([\d.,]+)/)?.[1]?.replace(',','.'));
    const elements={};
    for(const line of body.slice(2)){
      let x;try{x=shopMobileMod(line)}catch{continue}
      const m=x.match(/^adds (\d+) to (\d+) (fire|cold|lightning|chaos) damage$/i);
      if(m)elements[m[3].toLowerCase()]=(elements[m[3].toLowerCase()]||0)+Number(m[1])+Number(m[2]);
    }
    let q=0;
    if(base.name==='Dreaming Quarterstaff'&&physical==='97-131'&&speed>0&&total>0){
      const sum=Object.values(elements).reduce((a,b)=>a+b,0);
      const possible=Array.from({length:21},(_,i)=>i).filter(v=>Math.abs((Math.floor(97*(100+v)/100)+Math.floor(131*(100+v)/100)+sum)*speed/2-total)<.03);
      if(possible.length===1)q=possible[0];
    }
    warnings.push(q?'Qualidade estimada pelo DPS da arma em '+q+'%.':'Qualidade ilegível ou ausente. Cenário conservador com 0%.');
    body.push('Quality: +'+q+'%');
  }
  if(!!ice!==trigger||ice>40)fail('Fragmentos de Gelo incompletos.');
  if(ice)body.unshift('Rarity: Rare');
  if(ice)warnings.unshift('Fragmentos de Gelo de nível '+ice+' só disparam ao atingir inimigos congelados. O dano extra fica fora da comparação.');
  const parsed=shopMobileItem(body);
  const blocks=parsed.normalized.split('\n--------\n'),header=blocks[0].split('\n');
  const find=rx=>blocks.find(x=>rx.test(x));
  const rune=find(/\(rune\)/)?.split('\n').map(x=>x.replace(' (rune)',''))||[];
  const implicit=find(/\(implicit\)/)?.replace(' (implicit)','');
  const explicit=blocks[blocks.indexOf(find(/^Item Level:/))+1+Number(!!rune.length)+Number(!!implicit)]?.split('\n');
  if(ice&&explicit?.length!==5)fail('Afixos do bastão incompletos.');
  if(!explicit?.length)fail('Afixos incompletos.');
  const sockets=[];
  const iron=rune[0]?.match(/^(\d+)% increased Physical Damage$/i);
  if(iron){
    const n=Number(iron[1])/20;
    if(!Number.isInteger(n)||n<1||n>4||rune.length!==2||norm(rune[1])!=='bonded: '+iron[1]+'% increased effect of fully broken armour')fail('Runas físicas ambíguas.');
    sockets.push('Sockets: '+Array(n).fill('S').join(' '),...Array(n).fill('Rune: Perfect Iron Rune'));
  }else if(rune.length){
    const m=rune[0].match(/^Adds (\d+) to (\d+) (Fire|Lightning) Damage$/i);
    const fire=m?.[3].toLowerCase()==='fire',n=Number(m?.[1])/(fire?13:1);
    if(!Number.isInteger(n)||n<1||n>4||Number(m[2])!==n*(fire?16:30)||rune.length!==2||
       norm(rune[1])!=='bonded: '+n*30+'% increased '+(fire?'ignite magnitude':'magnitude of shock you inflict'))
      fail('Runas ambíguas.');
    sockets.push('Sockets: '+Array(n).fill('S').join(' '),...Array(n).fill('Rune: Greater '+(fire?'Desert':'Storm')+' Rune'));
  }else if(find(/^Sockets:/))fail('Encaixes sem runas identificáveis.');
  const raw=[header[1].toUpperCase().replace('RARITY','Rarity'),name,base.name,find(/^Item Level:/),
    'Quality: '+find(/^Quality:/).match(/\d+/)[0],'LevelReq: '+find(/^Requires:/).match(/\d+/)[0],
    ...sockets,'Implicits: '+(rune.length+Number(!!implicit)),...rune.map(x=>'{enchant}{rune}'+x),
    ...(implicit?['{implicit}'+implicit]:[]),...explicit,...(blocks.includes('Corrupted')?['Corrupted']:[])].join('\n');
  return {raw,ice,warnings:[...warnings,...parsed.warnings],price};
}
if(typeof module==='object')module.exports=readMarketCapture;
