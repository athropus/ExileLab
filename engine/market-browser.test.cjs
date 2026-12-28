'use strict';
// UI with local native PoB2 and synthetic data. The browser cannot call any external website.
const {chromium}=require('playwright-core');
const binary=require('@sparticuz/chromium');
const {spawn}=require('node:child_process');
const assert=require('node:assert/strict');
const {xml}=require('./market-native.test.cjs');
const server='http://127.0.0.1:8765';
const league='Test League';
const synthetic=xml.replace('</PathOfBuilding2>','<Import lastLeague="Test League"/></PathOfBuilding2>');
async function test(){
  const child=spawn(process.execPath,[require.resolve('./local.cjs')],{stdio:['ignore','pipe','inherit'],env:{
    PATH:process.env.PATH,EXILE_ENGINE_ROOT:process.env.EXILE_ENGINE_ROOT}});
  let browser,p;
  try{
    await new Promise((ok,bad)=>{child.stdout.once('data',ok);child.once('error',bad);child.once('exit',()=>bad(Error('Test server exited')))});
    browser=await chromium.launch({args:binary.args,executablePath:await binary.executablePath(),headless:true});
    p=await browser.newPage({viewport:{width:360,height:800},hasTouch:true,isMobile:true,
      userAgent:'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'});
    p.setDefaultTimeout(15000);
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.log('Browser error',e.message)});
    await p.route('**/*',async route=>{
      const url=new URL(route.request().url());
      if(url.origin!==server)return route.abort();
      if(url.pathname==='/api/economy'){
        assert.equal(url.searchParams.get('kind'),'UniqueAccessories');
        assert.equal(url.searchParams.get('league'),league);
        return route.fulfill({json:{league,primary:'divine',rates:{divine:1},checkedAt:new Date().toISOString(),references:[
          {name:'Andvarius',baseType:'Gold Ring',count:10,value:1.4},
          {name:'Dream Fragments',baseType:'Sapphire Ring',count:12,value:2},
          {name:'Invalid test entry',baseType:'Gold Ring',value:1}
        ]}});
      }
      return route.continue();
    });
    await p.goto(server);
    assert.equal(await p.locator('#wTree').count(),0);
    await p.click('#wMarket');
    await p.click('#mkImport');
    await p.fill('#code',synthetic);
    for(const id of ['next','confirmImport','finish'])await p.click('#'+id);
    // Only the explicit paste event reads an item. Isolate the clipboard and never hit Trade.
    const paste=text=>p.locator('#mkPaste').evaluate((field,value)=>{
      const data=new DataTransfer();data.setData('text/plain',value);
      field.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}));
    },text);
    const copy=require('./market-copy.cjs');
    const widths=[320,360,390,768,1024,1366,1440];
    // Opt-in visual checks on this isolated fixture only, never on user pages.
    async function visual(label){
      if(!process.env.VERCEL_GIT_COMMIT_MESSAGE?.includes('[ui-check]')||process.env.VERCEL_ENV!=='preview')return;
      const jpeg=await p.screenshot({type:'jpeg',quality:55});
      jpeg.toString('base64').match(/.{1,1536}/g).forEach((part,i)=>console.log('test-ui:'+label+':'+i+':'+part));
    }
    async function fits(ids){
      const sizes=await p.evaluate(list=>list.flatMap(id=>{
        const el=document.getElementById(id);
        return el&&el.clientWidth>0&&el.scrollWidth-el.clientWidth<=1?[]:[[id,el?.clientWidth,el?.scrollWidth]];
      }),ids);
      assert.deepEqual(sizes,[],JSON.stringify({width:p.viewportSize().width,sizes}));
    }
    for(const width of widths){
      await p.setViewportSize({width,height:900});
      await fits(['tabs','content','wTree','iGearColumn']);
    }
    await visual('dashboard');
    await p.click('[data-tab="Laboratório"]');
    await visual('lab');
    await p.waitForSelector('#battleEntry');
    assert.ok(await p.isVisible('#autoBattleEntry')&&await p.isVisible('#phaseEntry'));
    assert.ok(!await p.isVisible('#scanHistory'));
    await p.click('.lab-primary summary');assert.ok(await p.isVisible('#scanHistory'));
    await p.click('[data-tab="Equipamentos"]');
    await p.click('[data-item="0"]');await p.click('#iItemTrade');
    await p.waitForSelector('#mkPaste');assert.equal(await p.inputValue('#mkMode'),'copy');
    assert.ok(await p.isDisabled('#mkSearch'));
    await paste('https://www.pathofexile.com/trade2/search/poe2/Test/123');
    assert.match(await p.innerText('#mkFeedback'),/Copiar item/);
    await paste(copy.ring);await paste(copy.ring);
    assert.equal(await p.inputValue('#mkSlot'),'Ring 1');
    assert.equal(await p.locator('#mkCopies [data-choose]').count(),1);
    assert.match(await p.innerText('#mkFeedback'),/já está/);
    await paste(copy.ring.replace('Dawn Band','Second Ring')+'\nRarity: Rare\nPartial');
    assert.equal(await p.locator('#mkCopies [data-choose]').count(),2);
    assert.match(await p.innerText('#mkFeedback'),/Item 2/);
    assert.match(await p.innerText('#mkCopies'),/1,5 divine/);
    for(const width of widths){
      await p.setViewportSize({width,height:850});
      await fits(['modal','mkApp','mkForm','mkCopies','mkBuild']);
    }
    await p.click('[data-choose="0"]'); // clear the inline rejection from the previous paste
    await visual('copy');
    await p.locator('#mkPaste').press('Control+Enter');
    await p.waitForSelector('#mkResults article:nth-of-type(2)',{timeout:42000});
    assert.match(await p.innerText('#mkStatus'),/2 itens comparados/);
    assert.match(await p.innerText('#mkResults'),/DPS combinado/);
    await visual('result');
    await p.click('#mkBack');await p.click('[data-remove="1"]');
    assert.equal(await p.locator('#mkResults article').count(),0);
    await paste(copy.staff);
    assert.equal(await p.inputValue('#mkCategory'),'weapon.warstaff');
    assert.equal(await p.inputValue('#mkSlot'),'Weapon 1');
    assert.match(await p.innerText('#mkMatch'),/1 de 2/);
    await p.click('#mkSearch');
    await p.waitForSelector('#mkResults .mk-review',{timeout:42000});
    assert.match(await p.innerText('#mkResults'),/fora do ranking|postura quebrada/i);
    await p.click('#mkBack');
    await p.click('[data-choose="0"]');await p.selectOption('#mkSlot','Ring 2');
    await paste(copy.ring.replace('Dawn Band','Second Ring'));
    assert.equal(await p.inputValue('#mkSlot'),'Ring 2');
    await p.selectOption('#mkGoal','damage');await p.selectOption('#mkSet','2');
    await p.keyboard.press('Escape');await p.waitForSelector('dialog',{state:'hidden'});
    await p.click('#wMarket');await p.waitForSelector('#mkPaste');
    assert.equal(await p.locator('#mkCopies [data-choose]').count(),3);
    assert.equal(await p.inputValue('#mkSlot'),'Ring 2');
    assert.equal(await p.inputValue('#mkGoal'),'damage');
    assert.equal(await p.inputValue('#mkSet'),'2');
    await p.selectOption('#mkGoal','balanced');
    await p.click('#mkClear');
    assert.ok(await p.isDisabled('#mkSearch'));
    await p.click('[data-source="guided"]');
    assert.equal(await p.inputValue('#mkMode'),'guided');
    await p.click('[data-source="copy"]');await p.selectOption('#mkMode','unique');
    console.log('Clipboard workflow passed: 7 widths, equipment lookup, duplicate, groups, native result, keyboard, remove and clear');
    await p.selectOption('#mkSlot','Ring 1');
    assert.equal(await p.inputValue('#mkGroup'),'1');
    assert.equal(await p.inputValue('#mkLeague'),league);
    assert.equal(await p.locator('#mkSet option').count(),4);
    await p.selectOption('#mkSet','3');
    await p.fill('#mkCap','1,5');
    await p.click('#mkSearch');
    await p.waitForSelector('#mkResults article',{timeout:42000});
    assert.equal(await p.locator('#mkResults article').count(),2);
    assert.equal(await p.locator('#mkResults .mk-review').count(),1);
    assert.match(await p.innerText('.mk-summary'),/Fourth Strike/);
    const href=await p.locator('article:not(.mk-review) a').first().getAttribute('href');
    assert.ok(href.startsWith('https://www.pathofexile.com/trade2/search/poe2/Test%20League/'));
    const query=JSON.parse(require('node:zlib').gunzipSync(Buffer.from(href.split('/').at(-1),'base64url')));
    assert.equal(query.name,'Andvarius');
    assert.equal(query.type,'Gold Ring');
    assert.equal(query.filters.trade_filters.filters.price.max,1.5);
    await p.locator('article:not(.mk-review) summary').first().click();
    assert.ok(await p.locator('#mkResults table tr').count()>10);
    for(const [width,height] of [[320,710],[360,800],[390,844],[768,1024],[1440,900]]){
      await p.setViewportSize({width,height});
      const size=await p.evaluate(()=>{
        const dims=['modal','mkApp','mkForm','mkResults'].map(id=>{
          const el=document.getElementById(id);return [id,el.clientWidth,el.scrollWidth];
        });
        return {w:innerWidth,dims,tap:document.querySelector('#mkSearch').offsetHeight};
      });
      console.log('Market layout',JSON.stringify(size));
      assert.equal(size.w,width);
      assert.ok(size.dims.every(([,client,scroll])=>client>0&&scroll-client<=1));
      assert.ok(size.tap>=44);
    }
    await p.selectOption('#mkMode','file');
    const offer={id:'synthetic',slot:'Ring 1',category:'accessory.ring',available:true,observedAt:new Date().toISOString(),
      price:{amount:'1,25',currency:'divine'},url:'https://www.pathofexile.com/trade2/search/poe2/Test%20League/test',
      item:{name:'Dawn Band',baseType:'Gold Ring',rarity:'RARE',itemLevel:80,quality:0,requirements:{level:30},sockets:0,
        augments:[],corrupted:false,mirrored:false,complete:true,mods:[{kind:'implicit',lines:['10% increased Rarity of Items found']},
          {kind:'explicit',lines:['Adds 9 to 23 Lightning Damage to Attacks','+30 to maximum Mana']}]}};
    const batch={schema:'exilelab/listings/1',realm:'poe2',league,treeVersion:'1_0',listings:[offer,null]};
    await p.setInputFiles('#mkFile',{name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(batch))});
    await p.click('#mkSearch');
    await p.waitForSelector('#mkResults article',{timeout:42000});
    assert.match(await p.innerText('#mkStatus'),/1 no ranking/);
    assert.match(await p.innerText('#mkResults'),/Descartados \(1\)/);
    assert.match(await p.innerText('#mkResults article'),/Abrir pesquisa original/);
    await p.selectOption('#mkSlot','Weapon 1');
    assert.equal(await p.inputValue('#mkCategory'),'weapon.warstaff');
    assert.equal(await p.locator('#mkResults article').count(),0);
    await p.selectOption('#mkMode','guided');
    await p.click('#mkSearch');
    await p.waitForSelector('#mkResults article a',{timeout:42000});
    assert.match(await p.innerText('#mkStatus'),/Pesos calculados pelo PoB2/);
    const guided=await p.locator('#mkResults article a').getAttribute('href');
    const rare=JSON.parse(require('node:zlib').gunzipSync(Buffer.from(guided.split('/').at(-1),'base64url')));
    assert.equal(rare.filters.type_filters.filters.category.option,'weapon.warstaff');
    assert.equal(rare.filters.type_filters.filters.rarity.option,'rare');
    assert.equal(rare.stats[0].type,'weight');
    assert.ok(rare.stats[0].filters.length>0&&rare.stats[0].filters.every(y=>y.value.weight>0));
    await p.fill('#mkCap','-2');
    await p.click('#mkSearch');
    assert.match(await p.innerText('#mkStatus'),/inválido/);
    await p.click('#mkAdvanced');
    assert.ok(await p.locator('#shopSlot').isVisible());
    const appUrl=server+'/?lab_app=android';
    await p.setViewportSize({width:320,height:710});
    await p.goto(appUrl+'#el-search='+Buffer.from(guided).toString('base64url'));
    await p.waitForSelector('#mkReceived');
    assert.equal(p.url(),appUrl);
    assert.equal(await p.inputValue('#mkMode'),'guided');
    const routes=p.locator('#mkReceived a');
    const deep=await routes.first().getAttribute('href');
    assert.ok(deep.startsWith('intent://trade/open/'+Buffer.from(guided).toString('base64url')+'#Intent;scheme=exilelab;package=app.exilelab.market;'));
    assert.ok(deep.endsWith('S.browser_fallback_url='+encodeURIComponent(guided)+';end'));
    assert.equal(await routes.last().getAttribute('href'),guided);
    assert.equal(await p.locator('iframe').count(),0);
    assert.ok(await p.locator('#mkApp').evaluate(el=>el.scrollWidth<=el.clientWidth));
    await p.selectOption('#mkSlot','Ring 1');
    await p.selectOption('#mkGoal','mana');
    await p.selectOption('#mkSet','3');
    await p.fill('#mkCap','3,75');
    // Exercise the real save listener, without delegating navigation to an external browser.
    await routes.first().evaluate(el=>el.addEventListener('click',e=>e.preventDefault(),{once:true}));
    await routes.first().click();
    await p.reload();
    await p.waitForSelector('#mkStatus:not(:empty)');
    assert.equal(await p.locator('#mkReceived').count(),0);
    assert.equal(await p.inputValue('#mkSlot'),'Ring 1');
    assert.equal(await p.inputValue('#mkCap'),'3,75');
    assert.equal(await p.inputValue('#mkGoal'),'mana');
    assert.equal(await p.inputValue('#mkSet'),'3');
    console.log('Android web handoff passed: intent, browser fallback, share, no frame, restored filters');
    const captured=`Rarity: RARE
Dawn Band
Gold Ring
Item Level: 80
Quality: 0
LevelReq: 30
Implicits: 1
{implicit}10% increased Rarity of Items found
Adds 9 to 23 Lightning Damage to Attacks
+30 to maximum Mana`;
    await p.goto(appUrl+'&capture=1#el-item='+Buffer.from(captured).toString('base64url'));
    await p.waitForSelector('#mkResults article',{timeout:42000});
    assert.equal(await p.inputValue('#mkSlot'),'Ring 1');
    assert.equal(await p.inputValue('#mkMode'),'capture');
    assert.equal(new URL(p.url()).hash,'');
    assert.match(await p.innerText('#mkResults'),/Dawn Band/);
    assert.match(await p.innerText('#mkResults'),/DPS combinado de/);
    const print=require('./market-print.cjs');
    await p.goto(appUrl+'&capture=2#el-item='+Buffer.from(print).toString('base64url'));
    await p.waitForSelector('#mkResults article',{timeout:42000});
    assert.equal(await p.inputValue('#mkSlot'),'Weapon 1');
    assert.match(await p.innerText('#mkResults'),/Teste Solar/);
    assert.match(await p.innerText('#mkResults'),/Tempest Flurry/);
    assert.match(await p.innerText('#mkResults'),/3 divino/);
    await p.click('#mkResults > details > summary');
    assert.match(await p.innerText('#mkResults'),/20%/);
    console.log('Shared print passed on mobile: rare staff, Portuguese modifiers, auto simulation, Tempest Flurry');
    await p.goto(appUrl+'&capture=3#el-item='+Buffer.from(require('./market-ice.cjs')).toString('base64url'));
    await p.waitForSelector('#mkResults article',{timeout:42000});
    assert.match(await p.innerText('#mkResults'),/Fragmentos de Gelo/);
    assert.match(await p.innerText('#mkResults'),/200 divino/);
    assert.equal(await p.isVisible('#mkForm'),false);
    await p.click('#mkSettings > summary');
    assert.ok(await p.isVisible('#mkForm'));
    console.log('Ice trigger and compact comparison passed');
    const staves=require('./market-staves.cjs');
    const batchURL=(n,items)=>appUrl+'&capture='+n+'#el-item='+Buffer.from(items.join('\n=== EXILELAB ===\n')).toString('base64url');
    await p.goto(batchURL(4,staves));
    await p.waitForSelector('#mkResults article:nth-of-type(3)',{timeout:42000});
    assert.equal(await p.inputValue('#mkSlot'),'Weapon 1');
    assert.match(await p.innerText('#mkStatus'),/3 de 3 peças simuladas/);
    assert.equal(await p.locator('#mkResults article table').count(),3);
    for(const base of ['Sinister','Aegis','Striking'])assert.match(await p.innerText('#mkResults'),new RegExp(base+' Quarterstaff'));
    assert.equal(await p.locator('#mkReview details[open]').count(),0);
    assert.equal(new URL(p.url()).hash,'');
    assert.ok(await p.locator('#mkApp').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    const diagnostics=await p.locator('#mkResults article').allTextContents();
    console.log('PT-BR 3/3 native simulations:',diagnostics.map(x=>x.slice(0,820)));
    assert.ok(diagnostics.every(x=>!x.includes('contagem de modificadores divergiram')));
    assert.match(diagnostics.find(x=>x.includes('Striking Quarterstaff')),/efeitos vinculados inativos \(2\)/);
    const broken=staves[1].replace('Bastão Aegis','Bastão desconhecido');
    await p.goto(batchURL(5,[staves[0],broken,staves[2]]));
    await p.waitForSelector('#mkResults article:nth-of-type(2)',{timeout:42000});
    assert.match(await p.innerText('#mkStatus'),/2 de 3 peças simuladas/);
    const fix=p.locator('#mkReview details[open]');
    assert.match(await fix.innerText(),/Corrigir print 2/);
    await fix.locator('select').selectOption('Bastão Aegis');
    await fix.locator('button').click();
    await p.waitForSelector('#mkResults article:nth-of-type(3)',{timeout:42000});
    assert.match(await p.innerText('#mkStatus'),/3 de 3 peças simuladas/);
    await p.goto(batchURL(6,[broken]));
    await p.waitForSelector('#mkReview textarea');
    assert.equal(await p.locator('#mkResults article').count(),0);
    assert.ok(await p.locator('#mkApp').evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    await p.fill('#mkReview textarea',staves[1]);
    await p.click('#mkReview button');
    await p.waitForSelector('#mkResults article table',{state:'attached',timeout:42000});
    assert.match(await p.innerText('#mkResults article'),/Aegis Quarterstaff/);
    console.log('Mobile recovery passed: 3 captures, isolated bad card and in-place corrections at 320 px');
    assert.deepEqual(errors,[]);
    console.log('ExileLab browser test passed · 5 screens · native calculation · fixture prices · rare JSON · weighted search');
  }catch(e){
    if(p)console.error('UI diagnostic',await p.locator('#modalBody').innerText({timeout:1000}).then(t=>t.slice(-750)).catch(()=>'-'));
    throw e;
  }finally{
    if(browser)await browser.close();
    child.kill();
  }
}
test().catch(e=>{console.error(e);process.exitCode=1});
