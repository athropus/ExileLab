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
    p=await browser.newPage({viewport:{width:360,height:800},hasTouch:true,isMobile:true});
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
    await p.click('#newImport');
    await p.fill('#code',synthetic);
    for(const id of ['next','confirmImport','finish','wMarket'])await p.click('#'+id);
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
    await p.selectOption('#mkSlot','Weapon 1');
    assert.equal(await p.inputValue('#mkCategory'),'weapon.warstaff');
    assert.equal(await p.locator('#mkResults article').count(),0);
    await p.fill('#mkCap','-2');
    await p.click('#mkSearch');
    assert.match(await p.innerText('#mkStatus'),/inválido/);
    await p.click('#mkAdvanced');
    assert.ok(await p.locator('#shopSlot').isVisible());
    assert.deepEqual(errors,[]);
    console.log('ExileLab browser test passed · 5 screens · native calculation · fixture prices');
  }catch(e){
    if(p)console.error('UI diagnostic',await p.locator('#modalBody').innerText({timeout:1000}).then(t=>t.slice(-750)).catch(()=>'-'));
    throw e;
  }finally{
    if(browser)await browser.close();
    child.kill();
  }
}
test().catch(e=>{console.error(e);process.exitCode=1});
