const lab='https://exilelab-git-feat-mercado-pob2-rcc6.vercel.app/';
chrome.storage.local.setAccessLevel({accessLevel:'TRUSTED_CONTEXTS'});
async function compare(item){
  const {build}=await chrome.storage.local.get('build');
  if(!build)throw Error('Abra a extensão e ative sua build do PoB2.');
  const tabs=await chrome.tabs.query({url:lab+'*'});
  for(const t of tabs){
    let result;
    try{result=await chrome.tabs.sendMessage(t.id,{type:'simulate',build,item},{frameId:0})}
    catch{continue}
    if(result)return result;
  }
  throw Error('Abra ou recarregue o Lab pelo ícone da extensão, faça login se solicitado e deixe a aba aberta.');
}
chrome.runtime.onMessage.addListener((m,s,reply)=>{
  if(!['mode','compare'].includes(m.type)||!s.tab||s.frameId!==0||!chrome.runtime.getManifest().content_scripts[0].matches.some(x=>s.url.startsWith(x.slice(0,-1))))return;
  if(m.type==='mode'){
    chrome.storage.local.get('build').then(({build})=>reply({ready:!!build,direct:build?.direct===true}));
    return true;
  }
  compare(m.item).then(reply,e=>reply({error:e.message}));return true;
});
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area!=='local'||!changes.build)return;
  chrome.tabs.query({}).then(tabs=>tabs.forEach(t=>chrome.tabs.sendMessage(t.id,{type:'reset'}).catch(()=>{})));
});
