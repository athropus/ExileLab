(()=>{
  const hosts=new WeakMap();
  const clean=n=>(n?.innerText||n?.textContent||'').replace(/\s+/g,' ').trim();
  function extract(row){
    const header=row.querySelector('.itemHeader'),box=row.querySelector('.itemPopupContainer .content,.itemBox .content,.content');
    if(!box||!header)throw Error('Aguarde o anúncio carregar.');
    const base=clean(header.querySelector('.typeLine .lc,.typeLine .l'))||clean(header.querySelector('.typeLine'));
    const name=clean(header.querySelector('.itemName:not(.typeLine) .lc'))||clean(header.querySelector('.itemName:not(.typeLine)'));
    const label=clean(box.querySelector('.itemLevel,[data-field="ilvl"]'));
    const level=label.match(/\d+/)?.[0];
    if(!level||!base)throw Error('Nível ou base ausente. Abra o anúncio completo em inglês.');
    const rarity=row.querySelector('.uniquePopup,.uniqueItem')?'Unique':row.querySelector('.magicPopup')?'Magic':row.querySelector('.normalPopup')?'Normal':'Rare';
    if(!name&&['Unique','Rare'].includes(rarity))throw Error('Nome ausente. Confira o anúncio.');
    const quality=clean(box.querySelector('[data-field="quality"],.quality')).match(/\d+/)?.[0]||'0';
    const mods={enchant:[],rune:[],implicit:[],explicit:[]};
    const sel='.runeMod,.implicitMod,.explicitMod,.craftedMod,.fracturedMod,.enchantMod,.desecratedMod,.mutatedMod,.sanctifiedMod';
    for(const node of box.querySelectorAll(sel)){
      if(node.parentElement.closest(sel))continue;
      const kind=node.matches('.runeMod')?'rune':node.matches('.implicitMod')?'implicit':node.matches('.enchantMod')?'enchant':'explicit';
      const value=clean(node.querySelector('.lc.s,.lc')||node).replace(/^[PS]\d+\s+/,'');
      if(!value)throw Error('Modificador ilegível.');
      mods[kind].push(value);
    }
    const flags=['Corrupted','Mirrored','Sanctified'].filter(x=>box.innerText.split('\n').some(l=>l.trim().toLowerCase()===x.toLowerCase()));
    if(/unidentified|não identificado/i.test(box.innerText))throw Error('Item não identificado.');
    if(/nível do item/i.test(label)||/bastão/i.test(base)){
      return {text:[name,base,box.innerText].join('\n')};
    }
    if(!mods.explicit.length||box.querySelector('.grantedSkill,.grantedSkillMod,.scourgeMod,.unveiledMod'))throw Error('Formato sem leitura segura. Confira esta peça no Mercado do Lab.');
    const lines=['Rarity: '+rarity,...(['Rare','Unique'].includes(rarity)?[name]:[]),base,'--------','Quality: +'+quality+'%'];
    const required=clean(box.querySelector('.requirements [data-field="lvl"]')).match(/\d+/)?.[0]||
      clean(box.querySelector('.requirements')).match(/\bLevel\s*:?\s*(\d+)/i)?.[1];
    if(required)lines.push('--------','Requires: Level '+required);
    const sockets=row.querySelectorAll('.sockets .socket').length;
    if(sockets)lines.push('--------','Sockets: '+Array(sockets).fill('S').join(' '));
    lines.push('--------','Item Level: '+level);
    const counts={};
    for(const [type,values] of Object.entries(mods)){
      counts[type]=values.length;
      if(values.length)lines.push('--------',...values.map(v=>type==='explicit'?v:v+' ('+type+')'));
    }
    if(flags.length)lines.push('--------',...flags);
    return {text:lines.join('\n'),counts};
  }
  function attach(header){
    const row=header.closest('.row,[data-id],.result')||header.closest('.itemBox');
    if(!row)return;
    const prev=hosts.get(row);
    const signature=row.dataset.id;
    if(prev?.host.isConnected&&prev.signature===signature&&prev.header===header)return;
    prev?.host.remove();
    const host=document.createElement('div');
    const root=host.attachShadow({mode:'open'});
    root.innerHTML='<style>:host{display:block;clear:both;margin:8px auto;width:100%;max-width:620px;text-align:left;font:14px/1.45 system-ui;color:#f4e8cf}button{background:linear-gradient(#efd095,#d3ab65);color:#21180e;border:1px solid #f1d79c;border-radius:4px;padding:9px 18px;cursor:pointer;font:bold 14px system-ui}button:disabled{opacity:.72}button:hover{filter:brightness(1.1)}section:not(:empty){background:#1b1e24;border:1px solid #977d51;border-top:2px solid #debc78;margin-top:6px;padding:12px;border-radius:4px;overflow-wrap:anywhere}div{padding:5px 0}b{font:18px Georgia;color:#f5da9e}small{display:block;color:#d6cebf}.bad,.warning{color:#ffb8a9}.warning{background:#392523;border-left:3px solid #dd826b;margin:5px 0;padding:7px}.good{color:#97e0ba}.stat{display:flex;justify-content:space-between;gap:10px;border-top:1px solid #45474c;font-variant-numeric:tabular-nums}strong{display:block;padding:8px 0}</style><button type="button">◆ Comparar</button><section role="status"></section>';
    const btn=root.querySelector('button'),out=root.querySelector('section');
    const put=(tag,text,cls='')=>{const el=document.createElement(tag);el.textContent=text;el.className=cls;out.append(el);return el};
    const color=d=>d<0?'bad':d>0?'good':'';
    async function start(e,pasted){

      e.preventDefault();e.stopPropagation();
      if(!e.isTrusted||btn.disabled)return;
      if(btn.dataset.open){out.replaceChildren();delete btn.dataset.open;btn.textContent='◆ Comparar';return}
      btn.disabled=true;out.replaceChildren();put('small','Simulando no PoB2…');
      try{
        const mode=await chrome.runtime.sendMessage({type:'mode'});
        if(!mode.ready)throw Error('Abra a extensão e ative a build.');
        if(!mode.direct&&!pasted){
          out.replaceChildren();
          put('small','Cole o texto do item em inglês ou no formato PoB2. A comparação começa ao colar.');
          const field=put('textarea','');
          field.placeholder='Ctrl + V · Texto completo da peça';
          field.setAttribute('aria-label','Texto do item');
          field.style.cssText='width:100%;box-sizing:border-box;background:#101216;color:#ffedcd;border:1px solid #a7895c;padding:10px;margin-top:6px';
          field.onpaste=ev=>{
            ev.preventDefault();ev.stopPropagation();
            const text=ev.clipboardData.getData('text/plain');
            if(text)start(ev,text);
          };
          field.focus();return;
        }
        const item=pasted?{text:pasted}:extract(row);
        const r=await chrome.runtime.sendMessage({type:'compare',item});
        if(r.error)throw Error(r.error);
        if(!host.isConnected)return;
        out.replaceChildren();put('b','ExileLab · '+r.skill);
        put('small',r.who+' · '+r.slot+' · '+r.current+' → '+r.name);
        if(r.projection)put('strong',r.projection);
        r.warn.forEach(t=>put('div',t,'warning'));
        r.existing.forEach(t=>put('div','Já na build · '+t,'warning'));
        put('strong',r.dps,color(r.tone));
        for(const [k,v,d] of r.changes){const line=put('div',k,'stat');const value=document.createElement('span');value.textContent=v;value.className=color(d);line.append(value)}
        r.notes.forEach(t=>put('small',t));
        btn.dataset.open='1';btn.textContent='Recolher comparação';
      }catch(err){out.replaceChildren();put('div',err.message,'warning')}
      finally{btn.disabled=false}
    };
    btn.onclick=e=>start(e);
    const target=row.querySelector('.middle')||header.parentElement;
    target.append(host);hosts.set(row,{host,signature,header});
  }
  let pending=false;
  function scan(){
    if(pending)return;
    pending=true;
    requestAnimationFrame(()=>{pending=false;document.querySelectorAll('.itemHeader').forEach(attach)});
  }
  new MutationObserver(records=>{
    for(const record of records){
      const el=record.target.nodeType===1?record.target:record.target.parentElement;
      const head=el?.closest('.itemHeader');
      if(head)hosts.get(head.closest('.row,[data-id],.result')||head.closest('.itemBox'))?.host.remove();
    }
    scan();
  }).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['data-id']});
  chrome.runtime.onMessage.addListener(m=>{
    if(m.type==='reset'){document.querySelectorAll('.itemHeader').forEach(h=>hosts.get(h.closest('.row,[data-id],.result')||h.closest('.itemBox'))?.host.remove());scan()}
  });
  scan();
})();
