/* Clipboard input is local and opt-in. Keep PoB2 text intact, including native flags,
 * implicit/rune sections and modifiers the short translated-card dictionary lacks. */
/* global readMarketCapture */
const ExileClipboard=(()=>{
  'use strict';
  const limit=8;
  const rarity=/^(?:Rarity|Raridade)\s*:/i;
  const heading=/^(?:Item Class|Classe (?:do|de) item)\s*:/i;
  const rule=/^-{6,}$/;
  const key=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function split(text){
    if(typeof text!=='string'||!text.trim())throw Error('Copie um equipamento no Trade antes de colar.');
    if(text.length>limit*17000)throw Error('Copie até oito equipamentos de cada vez.');
    const groups=[];
    let lines=[];
    for(const line of text.replace(/[\u200b\ufeff]/g,'').replace(/\u00a0/g,' ').split(/\r\n?|\n/).map(x=>x.trim()).filter(Boolean)){
      const separator=line==='=== EXILELAB ===';
      if(separator||heading.test(line)||rarity.test(line)&&!(lines.length===1&&heading.test(lines[0]))){
        if(lines.length)groups.push(lines);
        lines=[];
      }
      if(!separator)lines.push(rule.test(line)?'--------':line);
    }
    if(lines.length)groups.push(lines);
    if(!groups.length)throw Error('A área de transferência está vazia.');
    if(groups.length>limit)throw Error('Cole até oito itens por vez.');
    return groups;
  }
  function read(lines,catalog){
    if(lines.join('\n').length>16000||lines.some(x=>/[\x00-\x08\x0b-\x1f<>]/.test(x)))
      throw Error('Use o texto original de um item de até 16 mil caracteres.');
    if(lines.length===1&&/^https?:/i.test(lines[0]))throw Error('Você copiou a pesquisa. Use “Copiar item” no anúncio da peça.');
    if(lines.some(x=>/^(?:unidentified|n[aã]o identificad[oa])$/i.test(x)))
      throw Error('A peça precisa estar identificada para comparar os atributos.');
    let labelPrice='';
    const clean=[];
    for(const line of lines){
      const price=line.match(/^(?:(?:note|nota):\s*)?(?:~(?:b\/o|price)\s+|(?:price|preço):\s*)(\d+(?:[.,]\d+)?(?:\/\d+)?)\s+([\p{L} -]{1,45})$/iu);
      if(price){labelPrice=price[1].replace('.',',')+' '+price[2];continue}
      if(/^https?:\/\/(?:(?:br|www)\.)?pathofexile\.com\/trade2\//i.test(line))continue;
      if(/^https?:\/\//i.test(line))throw Error('Copie apenas a peça, sem endereços externos.');
      clean.push(line);
    }
    if(heading.test(clean[0]))clean.shift();
    while(clean.length&&rule.test(clean.at(-1)))clean.pop();
    if(rarity.test(clean[0])&&rule.test(clean[1]))clean.splice(1,1);
    if(!clean.length)throw Error('Copie a peça inteira, incluindo a raridade e os atributos.');
    const native=clean[0].match(/^Rarity:\s*(normal|magic|rare|unique|relic)$/i);
    let parsed;
    const separated=clean.includes('--------'),pob=clean.some(x=>/^Implicits: \d+$/.test(x));
    if(native&&(separated||pob)){
      clean[0]='Rarity: '+native[1].toUpperCase();
      const id=/^(rare|unique|relic)$/i.test(native[1])?2:1;
      const ilvl=clean.findIndex(x=>/^Item Level:\s*\d+$/i.test(x));
      if(!clean[id]||rule.test(clean[id])||(!pob&&ilvl<0)||clean.filter(x=>/^Item Level:/i.test(x)).length>1)
        throw Error('Falta a base ou o nível do item. Copie o texto completo da extensão.');
      if(!/^normal$/i.test(native[1])&&!clean.slice(pob?id+1:ilvl+1).some(x=>
        !rule.test(x)&&!/^((?:\w[ \w]*):|Corrupted$|Mirrored$|Sanctified$|\{ (?:Prefix|Suffix) Modifier)/i.test(x)))
        throw Error('Faltam os modificadores. Copie o item inteiro na extensão.');
      parsed={raw:clean.join('\n'),warnings:[]};
    }else{
      // Short cards in supported languages must pass the stricter reconstruction.
      if(!clean.some(x=>/^(?:item level|nivel do item)\s*:/.test(key(x))))
        throw Error('Use “Copiar item” na extensão e cole o texto completo em inglês, com a linha Rarity.');
      const card=clean.filter(x=>!rule.test(x)).map(x=>x.replace(/\s+\((?:rune|runa|implicit|implícito|augmented|aumentado)\)$/i,''));
      parsed=readMarketCapture(card.join('\n'));
      parsed.warnings=['Texto do anúncio convertido. Confira os valores e as runas antes da compra.',
        ...parsed.warnings.filter(s=>!/^(?:Estimativa do print|Importação de anúncio sem)/.test(s))];
    }
    const [tier,name,baseLine]=parsed.raw.split('\n');
    let base=/^Rarity: (?:rare|unique|relic)$/i.test(tier)?baseLine:name;
    if(!Object.hasOwn(catalog.bases,base)&&/^Rarity: magic$/i.test(tier))
      base=Object.keys(catalog.bases).filter(x=>(' '+name+' ').includes(' '+x+' ')).sort((a,b)=>b.length-a.length)[0];
    const kind=Object.hasOwn(catalog.bases,base)&&catalog.bases[base];
    if(!base||!kind||kind==='ambiguous')throw Error('Base desconhecida ou ambígua. Copie o item em inglês no formato do PoB2.');
    // The client calls Warstaves "Quarterstaff". In the weapon property header
    // PoB2 otherwise counts that class caption as an extra unsupported affix.
    // Leave every line in the modifier sections untouched.
    if(native&&separated&&kind==='Warstaff'){
      const caption=clean.indexOf('--------')+1;
      if(caption<clean.findIndex(x=>/^Item Level:/i.test(x))&&/^Quartersta(?:ff|ves)$/i.test(clean[caption])){
        clean.splice(caption,1);
        parsed.raw=clean.join('\n');
      }
    }
    return {...parsed,name,base,kind,labelPrice:labelPrice||parsed.price||'',price:undefined,copied:true};
  }
  function add(items,text,catalog){
    const notes=[],added=[];
    let priceUpdated=false;
    for(const [i,lines] of split(text).entries()){
      try{
        const item=read(lines,catalog);
        const old=items.find(x=>x.raw===item.raw);
        if(old){
          if(item.labelPrice&&item.labelPrice!==old.labelPrice){
            old.labelPrice=item.labelPrice;priceUpdated=true;notes.push('Preço atualizado para '+old.name+'.');
          }else notes.push(old.name+' já está na lista.');
          continue;
        }
        if(items.length>=limit)throw Error('Lista cheia. Remova um item para incluir outro.');
        items.push(item);
        added.push(item);
      }catch(e){notes.push('Item '+(i+1)+' · '+e.message)}
    }
    return {notes,added,priceUpdated};
  }
  return {add,limit};
})();
if(typeof module==='object')module.exports=ExileClipboard;
