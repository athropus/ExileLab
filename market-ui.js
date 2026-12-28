/* global readMarketCapture, marketCaptureBatch, ExileMarket, shopRows, shopQuery, shopNew, shopOptions, shopWeightDefaults,
   shopEligible, SHOP_WEAPON_CATS, SHOP_CAT_NAMES, shopUrl, shopModal, itemName,
   parseXML, showModal, modal, state, selected, hashXML, CALC_COMMIT, SHOP_AFFIX_MAP, $, esc */
(()=>{
  'use strict';
  const M=ExileMarket,app=window.ExileAndroid;
  const categoryMap={'Body Armour':'armour.chest','One Hand Mace':'weapon.onemace','Two Hand Mace':'weapon.twomace',
    'One Hand Sword':'weapon.onesword','Two Hand Sword':'weapon.twosword','One Hand Axe':'weapon.oneaxe',
    'Two Hand Axe':'weapon.twoaxe',Charm:'flask',Jewel:'jewel'};
  const category=kind=>categoryMap[kind]||(!kind||kind==='ambiguous'?'':(
    ['Helmet','Boots','Gloves','Shield','Focus','Quiver'].includes(kind)?'armour.':
    ['Amulet','Belt','Ring'].includes(kind)?'accessory.':'weapon.')+kind.toLowerCase());
  const names={divine:'Div',exalted:'Ex',chaos:'Caos'};
  const goals=[['balanced','Equilíbrio'],['damage','Dano'],['defence','Defesa'],['mana','Mana e Spirit'],['value','Custo-benefício']];
  const labels={attack:'Ataque',lightning:'Raio',melee:'Corpo a corpo',cold:'Gelo',spell:'Magia',fire:'Fogo',
    chaos:'Caos',projectile:'Projétil',area:'Área',strike:'Golpe',minion:'Lacaio',bow:'Arco',physical:'Físico'};
  const fmt=n=>Number.isFinite(n)?n.toLocaleString('pt-BR',{maximumFractionDigits:2}):'—';
  const money=n=>Number.isFinite(n)?n.toLocaleString('pt-BR',{maximumSignificantDigits:5}):'—';
  const when=x=>new Date(x).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
  const metricLabels={CombinedDPS:'DPS combinado',TotalDPS:'DPS de acerto',AverageDamage:'Dano médio',SkillLevel:'Nível da habilidade',
    Speed:'Usos/s',CritChance:'Crítico (%)',CritMultiplier:'Multiplicador crítico',HitChance:'Acerto (%)',ShockChance:'Choque (%)',
    CurrentShock:'Choque aplicado',FreezeBuildupAvg:'Acúmulo de gelo',ElectrocuteBuildupAvg:'Acúmulo de eletrocussão',
    IgniteDPS:'DPS de incêndio',PoisonDPS:'DPS de veneno',EnergyShield:'Escudo de energia',Life:'Vida',TotalEHP:'Vida efetiva',
    Armour:'Armadura',Evasion:'Evasão',FireResist:'Fogo (%)',ColdResist:'Gelo (%)',LightningResist:'Raio (%)',ChaosResist:'Caos (%)',
    Mana:'Mana',ManaUnreserved:'Mana livre',ManaCost:'Mana por uso',ManaPerSecondCost:'Gasto de mana/s',ManaRegenRecovery:'Regen. de mana/s',
    ManaLeechRateTotal:'Dreno de mana/s',ManaOnHitRate:'Mana ao acertar/s',Spirit:'Spirit',SpiritUnreserved:'Spirit livre',
    Str:'Força',ReqStr:'Força exigida',Dex:'Destreza',ReqDex:'Destreza exigida',Int:'Inteligência',ReqInt:'Inteligência exigida',
    EffectiveMovementSpeedMod:'Velocidade de movimento'};
  const delta=(a,b,inverse=false,suffix='')=>{
    if(!Number.isFinite(a)||!Number.isFinite(b))return '—';
    const d=b-a;
    return '<span class="'+(d===0?'mk-same':(inverse?d<0:d>0)?'mk-up':'mk-down')+'">'+(d>0?'+':'')+fmt(d)+suffix+'</span>';
  };
  let consumed=false;
  function official(url,label){
    const intent=app?.intent(url);
    if(intent)return '<div class="mk-tab-links"><a data-mk-tab rel="noreferrer noopener" href="'+esc(intent)+'">'+esc(label)+' ↗</a>'+
      '<a data-mk-tab target="_blank" rel="noreferrer noopener" href="'+esc(url)+'">Abrir direto no navegador</a></div>';
    return '<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(label)+' ↗</a>';
  }
  async function request(url,signal,body){
    const res=await fetch(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(body?.xml?36000:22000)]),
      ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),redirect:'error'});
    const data=await res.json().catch(()=>null);
    if(!res.ok||!data){
      const wait=res.headers.get('retry-after');
      throw Error((data?.error||'Serviço sem resposta válida.')+(wait?' Aguarde '+wait+' s.':''));
    }
    return data;
  }
  function kindFor(slot,cat){
    if(slot.startsWith('Weapon'))return cat.startsWith('armour.')?'UniqueArmours':'UniqueWeapons';
    if(slot.startsWith('Charm'))return 'UniqueCharms';
    if(slot.startsWith('Flask'))return 'UniqueFlasks';
    if(slot.startsWith('Jewel'))return 'UniqueJewels';
    return cat.startsWith('accessory.')?'UniqueAccessories':'UniqueArmours';
  }
  function identify(raw,catalog){
    const lines=raw.trim().split(/\r?\n/),rare=/^Rarity: (?:rare|unique|relic)/i.test(lines[0]);
    let base=rare?lines[2]:lines[1];
    if(!rare&&!catalog.bases[base])base=Object.keys(catalog.bases).filter(k=>(' '+lines[1]+' ').includes(' '+k+' ')).sort((a,b)=>b.length-a.length)[0];
    return {name:lines[1],base,kind:catalog.bases[base],raw};
  }
  function matches(q,kind,base){
    if(kind==='Flask')return q.category==='flask.life'?/Life Flask$/.test(base):q.category==='flask.mana'&&/Mana Flask$/.test(base);
    return category(kind)===q.category;
  }
  function savedItems(b,catalog,q){
    const current=b.equipment.find(x=>x.slot===q.slot)?.text;
    const pool=[b,...['actual','experiment','goal'].map(k=>state[k]).filter(x=>x&&x!==state[selected])];
    const seen=new Set([current]);
    const items=[];
    for(const build of pool){
      for(const {text} of [...(build.equipment||[]),...(build.itemList||[])]){
        if(!text||seen.has(text)||text.length>16000||!/^Rarity: /i.test(text))continue;
        seen.add(text);
        const x=identify(text,catalog);
        if(matches(q,x.kind,x.base))items.push(x);
      }
    }
    return items;
  }
  function metricTable(a,o){
    return '<table><thead><tr><th>Métrica</th><th>Atual</th><th>Troca</th><th>Variação</th></tr></thead><tbody>'+
      Object.entries(metricLabels).filter(([k])=>Number.isFinite(a[k])||Number.isFinite(o[k])).map(([k,l])=>
        '<tr><td>'+l+'</td><td>'+fmt(a[k])+'</td><td>'+fmt(o[k])+'</td><td>'+delta(a[k],o[k],/^Req|^Mana.*Cost$/.test(k))+'</td></tr>').join('')+'</tbody></table>';
  }
  function card(row,i,q){
    const {item,c,issues,impact,value,market}=row,a=market.baseline,o=c.output;
    const p=item.cost>0?'≈ '+money(item.cost)+' '+names[q.currency]:'';
    const exact=item.price?money(Number(String(item.price.amount).replace(',','.')))+' '+names[item.price.currency]:'';
    const context=item.capture?'Print '+item.number+' · '+(item.labelPrice||'sem preço confirmado')+
      (item.estimatedQuality!=null?' · qualidade '+item.estimatedQuality+'% (estimada)':''):item.model?'Modelo PoB2 · '+(item.count==null?'preço agregado':fmt(item.count)+' observações'):
      item.price?'Observado em '+when(item.observedAt):'Equipamento salvo';
    return '<article class="mk-card'+(issues.length?' mk-review':'')+'"><div class="mk-head"><span class="mk-rank">'+
      (issues.length?'!':String(i+1).padStart(2,'0'))+'</span><div><b>'+esc(item.name)+'</b><small>'+esc(item.base)+'</small></div>'+
      '<div class="mk-price">'+(exact||p)+(exact&&item.price.currency!==q.currency?'<small>'+p+'</small>':'')+'</div></div>'+
      '<small>'+esc(context)+'</small>'+
      (item.capture&&c.inactiveBonded?.length?
        '<details><summary>Runas · efeitos vinculados inativos ('+c.inactiveBonded.length+')</summary>'+
        '<p>O PoB2 aplicou os efeitos normais das runas. Esta build não ativa os seguintes efeitos vinculados.</p>'+
        '<pre>'+esc(c.inactiveBonded.join('\n'))+'</pre></details>':'')+
      (item.ice?'<p>Somente a habilidade selecionada. Fragmentos de Gelo (nível '+item.ice+') contra inimigos congelados ficam fora do cálculo.</p>':'')+
      (issues.length?(item.capture?
        (o&&a.CombinedDPS>0&&o.CombinedDPS>0&&c.baseName===item.base?
          '<p><strong>'+(c.unsupported?.length?'DPS parcial':'DPS hipotético')+'</strong> · '+fmt(a.CombinedDPS)+' → '+fmt(o.CombinedDPS)+' '+delta(100,o.CombinedDPS/a.CombinedDPS*100,false,'%')+'</p>':'')+
        '<p class="mk-alert">Troca com pendências · '+esc(issues[0])+'</p>'+
        '<details><summary>Ver limitações da troca</summary>'+issues.map(esc).join(' · ')+'</details>':
        '<p class="mk-alert">Fora do ranking · '+issues.map(esc).join(' · ')+'</p>'):
        '<div class="mk-strip"><div>DPS combinado<b>'+delta(100,o.CombinedDPS/a.CombinedDPS*100,false,'%')+'</b></div>'+
        '<div>Escudo<b>'+delta(a.EnergyShield,o.EnergyShield)+'</b></div><div>Impacto<b>'+delta(0,impact)+'</b></div>'+
        (item.capture?'<div>Mana livre<b>'+delta(a.ManaUnreserved,o.ManaUnreserved)+'</b></div>':'<div>Pontos/'+names[q.currency]+'<b>'+fmt(value)+'</b></div>')+'</div>')+
      (item.capture&&o&&!issues.length?'<p><strong>'+(impact>0?'Melhora':impact<0?'Piora':'Sem mudança')+' no critério escolhido</strong> · DPS combinado de '+fmt(a.CombinedDPS)+' para '+fmt(o.CombinedDPS)+'</p>':'')+
      '<details><summary>Comparação com o equipado</summary>'+
      (o?metricTable(a,o):'')+'<h4>Equipado</h4><pre>'+esc(q.current||'Posição vazia')+'</pre>'+
      '<h4>'+(item.model?'Modelo teórico do PoB2':'Item avaliado')+'</h4><pre>'+esc(item.raw||c.model||'Sem modelo compatível')+'</pre></details>'+
      (item.url?official(item.url,item.linkLabel):'')+'</article>';
  }
  function equipmentRows(b,set){
    const slots=shopRows(b).filter(x=>!x[0].startsWith('Weapon')&&!x[0].startsWith('Jewel'));
    const suffix=['','', ' Swap',' Set 3'][set]||'';
    slots.unshift(['Weapon 1'+suffix,'Arma principal','','weapon'],['Weapon 2'+suffix,'Mão secundária','','weapon']);
    for(const x of b.equipment)if(/^Jewel \d+$/.test(x.slot)||x.slot==='Ring 3')slots.push([x.slot,x.slot,x.slot==='Ring 3'?'accessory.ring':'jewel',x.slot==='Ring 3'?'ring':'jewel']);
    return slots;
  }
  function leagueOf(b){
    return new DOMParser().parseFromString(b.originalXML,'application/xml').querySelector('PathOfBuilding2 > Import')?.getAttribute('lastLeague')||'';
  }
  let cache;
  async function open(slot,resume=false){
    const original=state[selected];
    if(!shopEligible(original))return shopModal(slot);
    $('mkAppTip')?.remove();
    const rootId='mkApp';
    showModal('Mercado','ExileLab  /  Equipamentos','<div id="mkApp"><p role="status">Lendo a configuração do PoB2…</p></div>');
    const root=$(rootId),life=new AbortController();
    const current=()=>root.isConnected&&state[selected]===original&&!life.signal.aborted;
    modal.addEventListener('close',()=>life.abort(),{once:true});
    try{
      const b=parseXML(original.originalXML);
      const [catalog,source]=await Promise.all([cache||request('/market-catalog.json',life.signal),
        request('/api/listings',life.signal).catch(()=>({active:false,offline:true}))]);
      if(!current())return;
      if(catalog.commit!==CALC_COMMIT)throw Error('O catálogo precisa da mesma versão do motor. Recarregue a página.');
      cache=catalog;
      const info=M.profile(b,catalog),slots=equipmentRows(b,info.set);
      if(!info.pick)throw Error('Não há habilidades ativas neste conjunto de armas.');
      const first=slots.find(x=>x[0]===slot)?.[0]||slots[0][0];
      const lg=leagueOf(b);
      const opts=shopOptions;
      const sourceName=source.active?'Anúncios conectados':source.offline?'Fonte de anúncios indisponível':'Sem provedor de anúncios';
      root.innerHTML='<form id="mkForm"><div class="mk-top"><div><span class="mk-mark">◆</span> '+esc(b.character.className)+' · nível '+esc(b.character.level)+'</div><small>'+sourceName+'</small></div>'+
        '<div class="mk-grid"><label>Equipamento<select id="mkSlot">'+opts(slots,first)+'</select></label>'+
        '<label>Fonte<select id="mkMode">'+opts([...(app?.item?[['capture','Prints do Trade']]:[]),...(source.active?[['feed','Anúncios autorizados']]:[]),['unique','Únicos · preços de referência'],['guided','Raros · busca guiada no Trade'],['saved','Itens das builds salvas'],['file','Lote de ofertas em JSON']],source.active?'feed':'unique')+'</select></label></div>'+
        '<section class="mk-equipped"><small>Equipado</small><b id="mkCurrent"></b><small id="mkBase"></small></section>'+
        (app?.enabled?'<div class="mk-phone"><small>Compartilhe até três prints com o ExileLab, uma peça por imagem. Compartilhar a página guarda só a pesquisa.</small>'+
          (app.shared?'<div id="mkReceived"><strong>Pesquisa recebida · '+esc(app.shared.league)+'</strong>'+
          '<small>O endereço abre a pesquisa original com os filtros dela. Nenhuma oferta foi importada.</small>'+
          official(app.shared.url,'Reabrir pesquisa recebida')+'</div>':'')+'</div>':'')+
        '<div class="mk-grid"><label id="mkCategoryLabel">Tipo de arma<select id="mkCategory"></select></label>'+
        '<label id="mkLeagueLabel">Liga<input id="mkLeague" maxlength="80" value="'+esc(lg)+'" placeholder="Liga do personagem"></label>'+
        '<label>Habilidade<select id="mkGroup">'+opts(info.live.map(x=>[x.id,x.name]),info.pick.id)+'</select></label>'+
        '<label id="mkSetLabel">Golpe calculado<select id="mkSet"></select></label></div>'+
        '<small id="mkMechanics"></small><div id="mkReason" class="mk-reason"></div>'+
        '<div class="mk-grid"><label id="mkCapLabel">Orçamento<div class="mk-amount"><input id="mkCap" inputmode="decimal" autocomplete="off" placeholder="Sem teto" aria-label="Orçamento máximo">'+
        '<select id="mkCurrency" aria-label="Moeda">'+opts(Object.entries(names),'divine')+'</select></div></label>'+
        '<label>Prioridade<select id="mkGoal">'+opts(goals,'balanced')+'</select></label></div>'+
        '<label id="mkFileLabel">Arquivo estruturado<input id="mkFile" type="file" accept="application/json,.json"></label>'+
        '<details id="mkCriteria"><summary>Critérios da busca</summary><div id="mkHints"></div>'+
        '<small>Os pesos orientam a busca. O ranking usa o DPS combinado do golpe escolhido, defesas, recursos e afecções no PoB2. Não soma golpes distintos nem garante a duração de buffs.</small></details>'+
        '<div class="mk-reason" id="mkExplain"></div><div class="mk-actions"><button type="submit" id="mkSearch">Pesquisar e simular</button>'+
        '<button type="button" id="mkStop" hidden>Cancelar</button><button type="button" id="mkAdvanced">Filtros manuais</button></div>'+
        '<div id="mkOfficial"></div><small>A simulação envia o XML ao motor do ExileLab. O provedor recebe apenas filtros de busca.</small></form>'+
        '<div id="mkStatus" role="status" aria-live="polite"></div><div id="mkResults"></div>'+
        '<small class="mk-foot">Projeto independente, sem vínculo ou endosso da Grinding Gear Games. Preços agregados por <a href="https://poe.ninja/poe2/economy" target="_blank" rel="noopener noreferrer">poe.ninja</a>.</small>';
      const val=id=>$(id).value;
      const drafts=app?.item?marketCaptureBatch(app.item):[];
      // Keep edits in this modal only. One unreadable print cannot cancel the others.
      function readDrafts(){
        return drafts.map((text,index)=>{
          try{
            const parsed=readMarketCapture(text),item=identify(parsed.raw,catalog);
            if(!category(item.kind))throw Error('Base ausente no catálogo do PoB2. Confira a segunda linha.');
            return {item:{...item,capture:true,number:index+1,ice:parsed.ice,labelPrice:parsed.price,
              expected:parsed.expected,estimatedQuality:parsed.estimatedQuality},warnings:parsed.warnings};
          }catch(e){return {error:e.message}}
        });
      }
      function reviewDrafts(cards){
        const box=$('mkReview');
        if(!box)return;
        box.replaceChildren();
        cards.forEach(({item,error},i)=>{
          const panel=document.createElement('details');
          panel.open=!!error;
          const summary=document.createElement('summary');
          summary.textContent=error?'Corrigir print '+(i+1):'Conferir print '+(i+1)+' · '+item.name;
          panel.append(summary);
          const edit=document.createElement('textarea');
          edit.value=drafts[i];edit.rows=8;edit.maxLength=6000;edit.spellcheck=false;
          edit.setAttribute('aria-label','Texto do print '+(i+1));
          if(error){
            const note=document.createElement('p');
            note.className='mk-alert';note.textContent=error;panel.append(note);
            if(/base|implícito/i.test(error)&&!/^Rarity:/i.test(drafts[i])){
              const select=document.createElement('select');
              select.setAttribute('aria-label','Corrigir base do print '+(i+1));
              for(const label of ['Selecione a base se a leitura errou','Bastão Sinistro','Bastão Aegis','Bastão de Ataque','Cajado dos Sonhos','Bastão Quebra-Crânios','Bastão de Bolting']){
                select.add(new Option(label,select.length?label:''));
              }
              select.onchange=()=>{
                if(!select.value)return;
                const lines=edit.value.split(/\r?\n/);
                const at=lines.findIndex((x,j)=>j>0&&/bast[aã]o .+|cajado .+|.+ quarterstaff/i.test(x));
                if(at>0)lines[at]=select.value;
                else lines.splice(1,/^(?:bast[aã]o|cajado|quarterstaff|danos? |physical damage|qualidade|quality)/i.test(lines[1])?0:1,select.value);
                edit.value=lines.join('\n');
              };
              panel.append(select);
            }
          }
          panel.append(edit);
          const button=document.createElement('button');
          button.type='button';button.textContent='Comparar de novo';
          button.onclick=()=>{
            if($('mkSearch').disabled)return;
            box.querySelectorAll('textarea').forEach((field,index)=>drafts[index]=field.value.trim());
            startCapture();
          };
          panel.append(button);box.append(panel);
        });
      }
      function startCapture(){
        $('mkMode').value='capture';
        controls();
        const cards=readDrafts(),first=cards.find(x=>x.item)?.item;
        reviewDrafts(cards);
        const cat=category(first?.kind);
        const row=cat&&(slots.find(t=>t[2]===cat)||slots.find(t=>t[0].startsWith(
          ['armour.shield','armour.focus','armour.quiver'].includes(cat)?'Weapon 2':'Weapon 1')));
        if(!row){
          $('mkStatus').textContent='Confira a leitura abaixo. Você pode corrigir aqui sem tirar outro print.';
        }else{
          $('mkSlot').value=row[0];controls(true);
          if(row[3]==='weapon')$('mkCategory').value=cat;
          controls();
          $('mkForm').requestSubmit();
        }
        $('mkStatus').scrollIntoView({block:'start'});
      }
      function selection(){
        const pos=val('mkSlot'),cfg=slots.find(x=>x[0]===pos);
        const eq=b.equipment.find(x=>x.slot===pos),chosen=info.live.find(x=>x.id===+val('mkGroup'));
        const cat=cfg[3]==='weapon'?val('mkCategory'):cfg[2];
        return {slot:pos,category:cat,chosen,mode:val('mkMode'),treeVersion:b.passives?.attributes?.treeVersion,
          maxLevel:+b.character.level,current:eq?.text,league:val('mkLeague').trim(),goal:val('mkGoal'),currency:val('mkCurrency')};
      }
      function weights(q){
        const d={slot:q.slot.replace(' Set 3','').replace('Ring 3','Ring 2'),category:q.category,goal:'balanced'};
        return M.hints(q.chosen,shopWeightDefaults(b,d),b.playerStats,q.goal);
      }
      let seq=0,ctl;
      function controls(resetSlot=false,resetSkill=false){
        const n=++seq;
        ctl?.abort();
        $('mkSearch').disabled=false;$('mkStop').hidden=true;
        $('mkStatus').textContent='';$('mkResults').replaceChildren();$('mkOfficial').replaceChildren();
        if(resetSlot){
          const row=slots.find(x=>x[0]===val('mkSlot')),i=b.equipment.find(x=>x.slot===row[0]);
          const item=i&&identify(i.text,catalog);
          $('mkCurrent').textContent=item?.name||'Posição vazia';
          $('mkBase').textContent=item?.base||'';
          $('mkCategoryLabel').hidden=row[3]!=='weapon';
          $('mkCategory').innerHTML='<option value="">Selecionar tipo</option>'+opts(SHOP_WEAPON_CATS.map(k=>[k,SHOP_CAT_NAMES[k]]),category(item?.kind));
        }
        const q=selection(),s=q.chosen;
        if(resetSkill){
          const sets=catalog.gems[s.gem.gemId]?.sets||[];
          $('mkSetLabel').hidden=!sets.length;
          $('mkSet').innerHTML=opts([['','Conforme o XML'],...sets.map((label,i)=>[i+1,label])],'');
        }
        const saved=['saved','capture'].includes(q.mode),guided=q.mode==='guided';
        if($('mkReview'))$('mkReview').hidden=q.mode!=='capture';
        $('mkSearch').textContent=q.mode==='capture'?'Comparar com o equipado':guided?'Preparar busca de raros':'Pesquisar e simular';
        $('mkFileLabel').hidden=q.mode!=='file';
        $('mkLeagueLabel').hidden=$('mkCapLabel').hidden=saved;
        $('mkGoal').querySelector('option[value=value]').disabled=saved||guided;
        if((saved||guided)&&q.goal==='value')q.goal=$('mkGoal').value='balanced';
        $('mkMechanics').textContent=['Grupo '+s.id,'Gema '+s.gem.level+' / '+s.gem.quality+'%',...s.tags.map(k=>labels[k]).filter(Boolean)].join(' · ');
        $('mkReason').textContent=(info.estimated?'O XML indica '+(info.declared?.name||'um grupo indisponível')+'. Sugestão pelas gemas ativas: '+info.pick.name+'. ':'')+
          (s.supports.length?'Suportes: '+s.supports.join(', ')+'.':'');
        $('mkExplain').textContent=({capture:'Confira a habilidade e o espaço equipado. A estimativa depende da leitura correta do print.',unique:'Cada preço é uma estimativa da liga. A simulação usa os valores padrão de um único no PoB2. Não há oferta ou vendedor confirmado.',
          guided:'O PoB2 estima o valor dos atributos para a sua build. Você abre a pesquisa pronta no site oficial. Os anúncios ficam no Trade, que pode exigir login para usar pesos.',
          saved:'Compara equipamentos compatíveis das versões salvas, sem cotação ou oferta.',
          file:'Arquivo de intercâmbio local, sem verificação do vendedor. O Lab não lê cookies nem coleta anúncios do site.',
          feed:'Ofertas recentes da fonte conectada. Confira disponibilidade e valores antes de negociar.'})[q.mode];
        $('mkHints').textContent=weights(q).map(x=>SHOP_AFFIX_MAP[x.id]?.pt||x.label).join(' · ')||'Filtro por tipo, nível e orçamento.';
        if(q.category&&q.league&&!saved){
          try{
            const cap=val('mkCap').trim()?M.amount(val('mkCap')):null;
            const d={...shopNew(b,q.slot),category:q.category,price:cap??'',league:q.league,currency:q.currency,maxLevel:q.maxLevel};
            shopUrl(q.league,shopQuery(d)).then(url=>{
              if(current()&&n===seq)$('mkOfficial').innerHTML=official(url,'Abrir Trade por tipo, nível e orçamento');
            }).catch(()=>{});
          }catch{/* Validation message on submit. */}
        }
      }
      $('mkForm').oninput=e=>controls(e.target.id==='mkSlot',e.target.id==='mkGroup');
      $('mkAdvanced').onclick=()=>{const q=selection();life.abort();shopModal(q.slot)};
      $('mkStop').onclick=()=>ctl?.abort();
      if(app?.enabled&&!source.active)$('mkMode').value='guided';
      controls(true,true);
      const buildHash=await hashXML(b.originalXML);
      if(!current())return;
      if(app?.enabled){
        if(resume&&!app.item&&app.restore(buildHash,$,controls))$('mkStatus').textContent='Filtros recuperados. Pesquise para atualizar os resultados.';
        root.addEventListener('click',e=>{
          if(e.target.closest('[data-mk-tab]'))app.remember(buildHash,$);
        },true);
      }
      $('mkForm').onsubmit=async e=>{
        e.preventDefault();
        if(!current()||$('mkSearch').disabled)return;
        const n=++seq,q=selection(),group=q.chosen.id;
        if(q.mode==='capture'&&$('mkSettings')){
          $('mkSettings').open=false;
          $('mkStatus').scrollIntoView({block:'start'});
        }
        ctl=new AbortController();
        const signal=AbortSignal.any([life.signal,ctl.signal]);
        const valid=()=>current()&&seq===n;
        const status=s=>{if(valid())$('mkStatus').textContent=s};
        const area=$('mkResults');
        area.replaceChildren();$('mkSearch').disabled=true;$('mkStop').hidden=false;
        const variant=+val('mkSet');
        const body={xml:b.originalXML,group,overrides:{},detail:'compact',
          ...(variant?{selection:{active:q.chosen.active,statSet:variant}}:{})};
        const verify=r=>{
          const expected=q.chosen.active===1?q.chosen.gem.skillId:null;
          if(r.schema!=='exilelab/calculation/1'||r.engine?.commit!==CALC_COMMIT||r.buildHash!==buildHash||
            r.mainGroup!==group||r.market?.slot!==q.slot||(variant&&r.skillSelection?.statSet!==variant)||
            r.skillSelection?.active!==q.chosen.active||r.skillSelection?.weaponSet!==info.set||(expected&&r.skillSelection?.id!==expected))
            throw Error('O cálculo não corresponde ao XML, ao conjunto de armas ou à habilidade selecionada.');
        };
        try{
          if(!q.category)throw Error('Selecione o tipo de arma.');
          if(q.treeVersion!=='1_0')throw Error('Esta prévia requer uma árvore PoB2 da versão 1_0.');
          if(!['saved','capture'].includes(q.mode)&&(!q.league||q.league.length>80))throw Error('Confira a liga antes de consultar preços.');
          q.cap=!['saved','capture'].includes(q.mode)&&val('mkCap').trim()?M.amount(val('mkCap')):null;
          const warn=[],rejected=[],pool=[];
          const url='/api/economy?league='+encodeURIComponent(q.league);
          let fx;
          if(q.mode==='capture'){
            const cards=readDrafts();
            for(const [i,card] of cards.entries()){
              const x=card.item;
              if(x&&!matches(q,x.kind,x.base))card.error='Selecione uma posição compatível com '+x.base+'.';
              if(card.error){rejected.push('Print '+(i+1)+' · '+card.error);continue}
              pool.push(x);
              const prefix=cards.length>1?'Print '+(i+1)+' · ':'';
              warn.push(...card.warnings.map(w=>prefix+w));
              if(/physical damage as mana/i.test(q.current||'')&&!/physical damage as mana/i.test(x.raw))
                warn.unshift(prefix+'Você perde a recuperação de mana por dano físico desta arma. Confira se consegue manter os ataques.');
            }
            reviewDrafts(cards);
            if(!pool.length)throw Error('Confira os prints abaixo ou ajuste o equipamento.');
          }else if(q.mode==='unique'){
            status('Consultando preços de referência da liga…');
            fx=await request(url+'&kind='+kindFor(q.slot,q.category),signal);
            if(fx.league!==q.league||!Array.isArray(fx.references))throw Error('Referências incompatíveis.');
            for(const x of fx.references){
              if(!matches(q,catalog.bases[x.baseType],x.baseType))continue;
              if(x.level>q.maxLevel||x.corrupted||x.variant){
                rejected.push(x.name+' · nível ou variante sem modelo seguro.');continue;
              }
              let cost;
              try{cost=M.converted({amount:x.value,currency:fx.primary},q.currency,fx,q.league)}
              catch(e){rejected.push(x.name+' · '+e.message);continue}
              if(q.cap&&cost>q.cap){rejected.push(x.name+' · preço de referência acima do teto.');continue}
              pool.push({name:x.name,base:x.baseType,model:true,cost,count:x.count});
            }
            pool.sort((a,b)=>(b.count||0)-(a.count||0)||a.cost-b.cost);
          }else if(q.mode==='saved'){
            pool.push(...savedItems(b,catalog,q));
          }else{
            let batch;
            if(q.mode==='file'){
              const file=$('mkFile').files[0];
              if(!file||file.size>1100000)throw Error('Escolha um arquivo de ofertas de até 1,1 MB.');
              const feed=JSON.parse(await file.text());
              if(M.needsRates(feed,q.currency)){
                try{fx=await request(url,signal)}catch{warn.push('Sem câmbio. Apenas preços na moeda selecionada são aceitos.')}
              }
              batch=M.normalizeFeed(feed,q,fx,null);
            }else{
              const {slot,category,league,maxLevel,currency,cap,treeVersion}=q;
              let hints=weights(q),measured=false;
              if(q.current&&hints.length){
                status('Medindo o efeito de cada modificador no PoB2…');
                const mods=shopWeightDefaults(b,{slot:slot.replace(' Set 3','').replace('Ring 3','Ring 2'),category,goal:'balanced'});
                const probes=hints.map(h=>mods.find(m=>m.id===h.id)).map(({id,line,value})=>({id,line,value}));
                const trial=await request('/api/calculate',signal,{...body,market:{slot,probes}});
                verify(trial);
                const calibrated=trial.market.probes.flatMap((p,i)=>{
                  if(!p.output||p.id!==probes[i]?.id)return [];
                  const benefit=M.score(trial.market.baseline,p.output,q.goal);
                  return benefit>0?[{id:p.id,weight:Math.min(10000,Math.max(.001,Math.round(benefit/probes[i].value*10000)/1000))}]:[];
                });
                if(calibrated.length){hints=calibrated;measured=true}
                else warn.push('Sem pesos positivos mensuráveis. Busca orientada pelas gemas e defesas.');
              }
              if(q.mode==='guided'){
                const query=shopQuery({...shopNew(b,slot),category,league,price:cap??'',currency,maxLevel,rarity:'rare',weighted:true,weights:hints});
                const link=await shopUrl(league,query);
                if(!valid()||signal.aborted)return status('Consulta cancelada.');
                status(measured?'Pesos calculados pelo PoB2 para '+q.chosen.name:
                  hints.length?'Pesos sugeridos pelas gemas e defesas.':'Pesquisa por categoria, nível e preço.');
                const list=hints.sort((a,b)=>b.weight-a.weight).map(x=>'<li>'+esc(SHOP_AFFIX_MAP[x.id]?.pt||x.id)+' · '+money(x.weight)+'</li>').join('');
                area.innerHTML='<article class="mk-card">'+official(link,'Abrir busca de raros no Trade')+
                  (list?'<small>Pesos por unidade de atributo. O efeito da combinação depende do item completo.</small><ol>'+list+'</ol>':'')+
                  '<small>Esta busca não importa ofertas. Se o Trade recusar os pesos, use a pesquisa simples acima.</small></article>';
                return;
              }
              status('Consultando o provedor de ofertas…');
              batch=await request('/api/listings',signal,{slot,category,league,maxLevel,currency,cap,treeVersion,
                weights:hints.map(({id,weight})=>({id,weight}))});
              if(batch.league!==league)throw Error('O provedor retornou outra liga.');
              fx=batch.fx;
              warn.push('Fonte '+batch.source+' · consulta em '+when(batch.checkedAt)+'.');
            }
            for(const entry of batch.accepted)pool.push(entry);
            for(const x of batch.rejected)rejected.push('Oferta '+x.index+' · '+x.error);
          }
          if(!valid())return;
          signal.throwIfAborted();
          if(fx)warn.push('poe.ninja · consulta em '+when(fx.catalogAt||fx.checkedAt)+'. Câmbio estimado em '+names[fx.primary]+': '+
            Object.entries(fx.rates).map(([k,v])=>'1 '+names[k]+' = '+money(v)).join(' · ')+'.');
          const notes=()=>warn.map(s=>'<p class="mk-note">'+esc(s)+'</p>').join('')+
            (rejected.length?'<details><summary>Descartados ('+rejected.length+')</summary>'+rejected.map(s=>'<p>'+esc(s)+'</p>').join('')+'</details>':'');
          if(!pool.length){
            status(q.mode==='saved'?'Nenhum outro item compatível nas versões salvas.':'Nenhum resultado elegível para esses filtros.');
            area.innerHTML=notes();return;
          }
          const rows=[];
          let baseline,caption='',at=0;
          const draw=()=>{
            const ranked=M.rank(rows,q.goal);
            const ok=ranked.filter(x=>!x.issues.length).length;
            const computed=ranked.filter(x=>x.c.output).length;
            const progress=drafts.length>1?computed+' de '+drafts.length+' peças simuladas':computed?'Comparação concluída':'Simulação indisponível';
            status(q.mode==='capture'?progress+(rejected.length?' · Corrija a leitura abaixo':'')+
              (ranked.length>ok?' · Confira as pendências':''):ok+' no ranking · '+(ranked.length-ok)+' para revisão · '+at+' de '+pool.length+' avaliados');
            area.innerHTML='<div class="mk-summary">'+esc(q.mode==='capture'?q.chosen.name+' · '+$('mkCurrent').textContent:caption)+'</div>'+(q.mode==='capture'?'':notes())+
              (q.mode==='unique'?'<small>Modelos teóricos ordenados por impacto. A seleção inicial prioriza as referências com mais observações.</small>':'')+
              ranked.map((x,i)=>card(x,i,q)).join('')+
              (q.mode==='capture'?'<details><summary>Notas da simulação</summary>'+esc(caption)+notes()+'</details>':'')+
              (at<pool.length?'<button id="mkMore" type="button">Simular mais '+Math.min(16,pool.length-at)+' itens</button>':'');
            if($('mkMore')){
              $('mkMore').disabled=$('mkSearch').disabled;
              $('mkMore').onclick=()=>simulate().catch(error);
            }
          };
          const simulate=async()=>{
            if(!valid()||signal.aborted)return;
            $('mkSearch').disabled=true;$('mkStop').hidden=false;
            if($('mkMore'))$('mkMore').disabled=true;
            const end=Math.min(pool.length,at+(q.mode==='unique'?16:40));
            try{
              while(at<end){
                const chunk=pool.slice(at,Math.min(at+8,end));
                if(q.mode==='unique'&&window.CompressionStream){
                  const query=shopQuery({...shopNew(b,q.slot),category:q.category,league:q.league,price:q.cap??'',
                    currency:q.currency,maxLevel:q.maxLevel,rarity:'unique'});
                  await Promise.all(chunk.map(async x=>{
                    try{
                      x.url=await shopUrl(q.league,{...query,name:x.name,type:x.base});
                      x.linkLabel='Pesquisar este único no Trade';
                    }catch{/* An optional search link must never block the simulation. */}
                  }));
                }
                status('PoB2 · simulando '+(at+1)+' a '+(at+chunk.length)+' de '+pool.length+'…');
                const market={slot:q.slot,audit:true,...(q.mode==='unique'?{models:chunk.map(x=>({name:x.name,baseType:x.base}))}:{items:chunk.map(x=>x.raw)})};
                const r=await request('/api/calculate',signal,{...body,market});
                if(!valid())return;
                verify(r);
                const m=r.market;
                if(m.effectId!==r.skillSelection.id||m.weaponSet!==info.set||m.candidates?.length!==chunk.length||
                  m.candidates.some((c,i)=>c.index!==i+1))throw Error('Resposta do motor incompleta ou fora de ordem.');
                if(baseline&&Object.keys({...baseline,...m.baseline}).some(k=>baseline[k]!==m.baseline[k]))throw Error('O cenário mudou entre os lotes.');
                if(!baseline){
                  baseline=m.baseline;
                  const variantName=r.availableSkills?.find(x=>x.id===r.skillSelection.id)?.statSets?.find(x=>x.index===r.skillSelection.statSet)?.label;
                  caption=[r.skill,variantName,'DPS combinado atual '+fmt(baseline.CombinedDPS),'PoB2 '+r.engine.version].filter(Boolean).join(' · ');
                  warn.push(...(r.configWarnings||[]),...(m.baseIssues||[]).map(x=>'Build original · '+x));
                }
                m.candidates.forEach((c,i)=>rows.push({item:chunk[i],c,market:m}));
                at+=chunk.length;
                draw();
              }
            }finally{if(valid()){
              $('mkSearch').disabled=false;$('mkStop').hidden=true;
              if($('mkMore'))$('mkMore').disabled=signal.aborted;
            }}
          };
          const error=e=>{if(valid()){
            status((rows.length?'Parcial. ':'')+(signal.aborted?'Consulta cancelada.':e.name==='TimeoutError'?'Tempo esgotado. Tente novamente.':e.message));
            if($('mkMore'))$('mkMore').disabled=signal.aborted;
          }};
          await simulate().catch(error);
        }catch(e){status(signal.aborted?'Consulta cancelada.':e.name==='TimeoutError'?'Tempo esgotado. Tente novamente.':e.message)}
        finally{if(valid()){$('mkSearch').disabled=false;$('mkStop').hidden=true}}
      };
      if(app?.item){
        const firstOpen=!consumed;
        consumed=true;
        const settings=document.createElement('details');
        settings.id='mkSettings';
        settings.innerHTML='<summary>Ajustar habilidade ou equipamento</summary>';
        $('mkResults').after(settings);
        settings.append($('mkForm'));
        const review=document.createElement('section');
        review.id='mkReview';
        settings.before(review);
        if(firstOpen)startCapture();
        else{
          settings.open=true;
          reviewDrafts(readDrafts());
          review.hidden=true;
        }
      }
    }catch(e){
      if(!current())return;
      root.innerHTML='<p>'+esc(e.message)+'</p><button id="mkFallback">Abrir filtros manuais</button>';
      $('mkFallback').onclick=()=>shopModal(slot);
    }
  }
  window.openExileMarket=open;
  if(app?.enabled)window.addEventListener('DOMContentLoaded',()=>{
    if(shopEligible(state[selected])&&!modal.open)open('Weapon 1',true);
    else if(!shopEligible(state[selected])){
      const tip=document.createElement('p');
      tip.id='mkAppTip';
      tip.className='mk-phone';
      tip.textContent=(app.item?'Item recebido. ':app.shared?'Pesquisa recebida de '+app.shared.league+'. ':'')+
        'Importe a build do PoB2 e toque em Pesquisar no mercado para começar.';
      document.querySelector('main').prepend(tip);
    }
  },{once:true});
})();
