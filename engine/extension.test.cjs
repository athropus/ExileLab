// Synthetic Trade DOM and Chrome message transport. Use the actual Lab engine.
module.exports=async function(browser,server,xml){
  const assert=require('node:assert/strict'),fs=require('fs');
  require('../chrome/build.cjs');
  const p=await browser.newPage();
  const code=require('zlib').deflateSync(xml).toString('base64url');
  await p.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!==server)return route.abort();
    if(u.pathname==='/extension-test')return route.fulfill({contentType:'text/html',body:fs.readFileSync('chrome/popup.html','utf8').replace(/<script.*?<\/script>/g,'')});
    return route.continue();
  });
  await p.goto(server+'/extension-test');
  await p.evaluate(()=>{
    const listeners=[];
    window.chrome={runtime:{id:'lab',onMessage:{addListener:f=>listeners.push(f)},sendMessage:m=>m.type==='mode'?Promise.resolve({ready:true,direct:window.saved.direct}):new Promise(resolve=>listeners[0]({type:'simulate',build:window.saved,item:m.item},{id:'lab'},resolve))},
      storage:{local:{get:async()=>({}),set:async x=>{window.saved=x.build}}}};
  });
  for(const name of ['shared','popup','bridge','trade'])await p.addScriptTag({path:'chrome/'+name+'.js'});
  await p.fill('#code',code);
  await p.waitForSelector('#choices',{timeout:5000});
  assert.equal(await p.isChecked('#direct'),false);
  await p.click('summary');await p.check('#direct');await p.click('#save',{timeout:4000});
  assert.match(await p.innerText('#status'),/Ativa/);
  await p.evaluate(()=>{
    document.body.innerHTML='<div class="row" data-id="test"><div class="middle"><div class="rarePopup"><div class="itemHeader"><div class="itemName"><span class="lc">Other Staff</span></div><div class="itemName typeLine"><span class="lc">Long Quarterstaff</span></div></div><div class="content"><div class="itemLevel">Item Level: 80</div><div class="explicitMod">Adds 5 to 15 Physical Damage</div></div></div></div></div>';
  });
  await p.getByRole('button',{name:/Comparar/}).click({timeout:4000});
  const panel=p.locator('section');
  await p.waitForFunction(()=>[...document.querySelectorAll('.middle>div')].some(n=>n.shadowRoot?.querySelector('section')?.innerText.includes('Simulando')===false&&n.shadowRoot.querySelector('section').innerText.length>0),null,{timeout:48000});
  const report=await panel.innerText();
  console.log('Extension requirement test',report.slice(0,440));
  assert.match(report,/Test Staff → Other Staff/);assert.match(report,/Tempest Flurry exige 46 de Destreza.*Faltam 35/);assert.match(report,/Falta/);assert.match(report,/DPS projetado · .+ → .+%/);assert.match(report,/Sem compensação · DPS/);
  await p.evaluate(()=>document.querySelector('.row').dataset.id='next');
  await p.getByRole('button',{name:/Comparar/}).waitFor({timeout:4000});
  assert.equal(await panel.innerText(),'');
  await p.evaluate(()=>window.saved.direct=false);
  await p.getByRole('button',{name:/Comparar/}).click();
  await p.getByRole('textbox',{name:'Texto do item'}).waitFor({timeout:4000});
  // This Chromium build shares one process. Close all contexts together in the caller.
};
