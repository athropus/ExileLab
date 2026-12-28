const el=id=>document.getElementById(id);
let draft,activeBuild;
async function read(){
  const code=el('code').value.trim();
  if(!code)return activeBuild;
  if(code.startsWith('{')||code.length>1000000)throw Error('Cole o código bruto do PoB2 ou XML.');
  const b=await decode(code);
  if(b.originalXML.length>900000||b.passives.attributes.treeVersion!=='1_0')throw Error('Use uma build PoB2 com árvore 1_0 e XML até 900 mil caracteres.');
  const p=ExileMarket.profile(b,{});
  if(!p.pick)throw Error('Nenhuma habilidade ativa neste conjunto.');
  return {xml:b.originalXML,who:b.character.className+' · nível '+b.character.level,group:p.pick.id,skills:p.live.map(x=>[x.id,x.name]),ring:1};
}
function display(b){
  draft=b;
  el('direct').checked=b?.direct===true;
  el('choices').hidden=!b;
  el('clear').hidden=!activeBuild;
  el('skill').replaceChildren(...(b?.skills||[]).map(([id,n])=>new Option(n+' · '+id,id)));
  el('skill').value=b?.group;el('ring').value=b?.ring;
  el('status').textContent=b?(b===activeBuild?'Ativa · ':'Prévia · ')+b.who:'Importe sua build para começar.';
}
let serial=0;
el('code').oninput=async()=>{
  const n=++serial;el('save').disabled=true;
  try{const b=await read();if(n===serial){display(b);el('save').disabled=!b}}
  catch{if(n===serial){display(null);el('status').textContent='Código inválido. Cole o código completo do PoB2, árvore 1_0.'}}
};
el('save').onclick=async()=>{
  if(!draft)return el('code').focus();
  const build={...draft,group:+el('skill').value,ring:+el('ring').value,direct:el('direct').checked};
  try{await chrome.storage.local.set({build});activeBuild=build;el('code').value='';display(build)}
  catch{el('status').textContent='Falha ao salvar a build.'}
};
el('clear').onclick=async()=>{++serial;await chrome.storage.local.remove('build');activeBuild=null;el('code').value='';display(null)};
chrome.storage.local.get('build').then(x=>{activeBuild=x.build;if(!serial)display(activeBuild)});
