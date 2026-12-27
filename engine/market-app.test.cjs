'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const create=require('../market-app');
const url='https://www.pathofexile.com/trade2/search/poe2/Test%20League/H4sI_A-b==';
const home='https://example.invalid/?lab_app=android';
const encode=x=>Buffer.from(x).toString('base64url');
function phone(href=home,userAgent='Mozilla/5.0 (Linux; Android 16)'){
  const values=new Map();
  const win={btoa,atob,navigator:{userAgent},location:new URL(href),sessionStorage:{
    getItem:key=>values.get(key),setItem:(key,val)=>values.set(key,val)
  },history:{replaceState(_state,_title,next){win.location=new URL(next,win.location)}}};
  return {app:create(win),win,values};
}
test('Android only, explicit app entry and browser fallback',()=>{
  const {app}=phone();
  const deep=app.intent(url);
  assert.equal(deep,'intent://trade/open/'+encode(url)+'#Intent;scheme=exilelab;package=app.exilelab.market;S.browser_fallback_url='+encodeURIComponent(url)+';end');
  assert.equal(phone('https://example.invalid/').app.intent(url),null);
  assert.equal(phone(home,'Desktop').app.intent(url),null);
});
test('untrusted links cannot become app links or shared searches',()=>{
  for(const bad of ['javascript:alert(1)','http://www.pathofexile.com',url+'?x=1',url+'#leak',url.replace('www.','x@www.'),
    url.replace('.com/','.com.example/'),url.replace('.com/','.com:443/'),url.replace('poe2','poe1'),
    url.replace('%20','%2F'),url.replace('%20','%0a'),url.replace('trade2','account'),url+';end',url+'/more',url+'a'.repeat(4800)]){
    const {app,win}=phone(home+'#el-search='+encode(bad));
    assert.equal(app.shared,null);
    assert.equal(win.location.href,home);
    assert.equal(app.intent(bad),null);
  }
});
test('the shared URL is removed from browser history and kept out of form storage',()=>{
  const {app,win,values}=phone(home+'#el-search='+encode(url));
  assert.equal(win.location.href,home);assert.deepEqual(app.shared,{url,league:'Test League'});
  const fields={mkCap:{value:'1,25'},mkGoal:{value:'defence'},mkMode:{value:'file'},mkGroup:{value:'6'}};
  const get=id=>fields[id]||{value:''};
  app.remember('hash1',get);
  const [,stored]=[...values][0];assert.ok(!stored.includes('pathofexile')&&!stored.includes('xml'));
  fields.mkCap.value='';
  assert.equal(app.restore('hash2',get,()=>{}),false);assert.equal(fields.mkCap.value,'');
  assert.equal(app.restore('hash1',get,()=>{}),true);assert.equal(fields.mkCap.value,'1,25');
  assert.equal(fields.mkMode.value,'guided');
  values.set([...values.keys()][0],JSON.stringify({...JSON.parse(stored),time:1}));
  assert.equal(app.restore('hash1',get,()=>{}),false);
});
