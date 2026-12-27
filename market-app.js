// The Android companion and this browser exchange a search URL or a reviewed item.
// The Lab never embeds Trade, fetches it in the background or reads its document.
(function(root,create){
  if(typeof module==='object'&&module.exports)module.exports=create;
  else root.ExileAndroid=create(root);
})(globalThis,function create(win){
  'use strict';
  const enabled=new URL(win.location.href).searchParams.get('lab_app')==='android'&&
    /Android/i.test(win.navigator.userAgent);
  const token=url=>win.btoa(url).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
  const key='exilelab.market.form.v1';
  function read(url){
    if(typeof url!=='string'||url.length>5000||/[\s\\\x00-\x1f\x7f]/.test(url))return null;
    const m=/^https:\/\/(?:(?:br|www)\.)?pathofexile\.com\/trade2\/search\/poe2\/([^/?#]{1,720})\/[a-zA-Z0-9_-]{1,4096}={0,2}\/?$/.exec(url);
    if(!m)return null;
    try{
      const league=decodeURIComponent(m[1]);
      if(!/^[\p{L}\p{N} .()'_-]{1,80}$/u.test(league)||!league.trim()||league==='.'||league==='..')return null;
      return {league,url:new URL(url).href};
    }catch{return null}
  }
  function intent(url){
    const search=enabled&&read(url);
    if(!search)return null;
    return 'intent://trade/open/'+token(search.url)+'#Intent;scheme=exilelab;package=app.exilelab.market;S.browser_fallback_url='+
      encodeURIComponent(search.url)+';end';
  }
  let shared=null,item=null;
  if(enabled&&win.location.hash.startsWith('#el-item=')){
    const value=win.location.hash.slice(9);
    win.history.replaceState(win.history.state,'',win.location.pathname+win.location.search);
    try{
      if(/^[A-Za-z0-9_-]{40,8000}$/.test(value)){
        const data=win.atob(value.replaceAll('-','+').replaceAll('_','/'));
        item=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(data,x=>x.charCodeAt(0)));
      }
    }catch{/* Malformed share */}
  }
  if(enabled&&win.location.hash.startsWith('#el-search=')){
    const value=win.location.hash.slice('#el-search='.length);
    win.history.replaceState(win.history.state,'',win.location.pathname+win.location.search);
    if(/^[A-Za-z0-9_-]{1,6800}$/.test(value)){
      try{shared=read(win.atob(value.replaceAll('-','+').replaceAll('_','/')))}catch{/* Invalid share. */}
    }
  }

  // Restore a draft only in the same browser tab, on the same XML and for 12h.
  // The URL that was shared and all calculation results stay out of this cache.
  const ids=['mkSlot','mkCategory','mkMode','mkGroup','mkSet','mkLeague','mkCurrency','mkCap','mkGoal'];
  function remember(hash,field){
    if(!enabled)return;
    const values=Object.fromEntries(ids.map(id=>[id,field(id).value]));
    if(values.mkMode==='file')values.mkMode='guided';
    try{win.sessionStorage.setItem(key,JSON.stringify({hash,time:Date.now(),values}))}catch{/* optional */}
  }
  function restore(hash,field,controls){
    if(!enabled)return false;
    try{
      const data=JSON.parse(win.sessionStorage.getItem(key));
      if(data?.hash!==hash||!(data.time<=Date.now()&&data.time>Date.now()-43200000))return false;
      function apply(id){
        const element=field(id),value=data.values[id];
        if(typeof value!=='string'||value.length>100)return;
        if(element.options&&![...element.options].some(x=>x.value===value))return;
        element.value=value;
      }
      for(const id of ids)if(id!=='mkCategory'&&id!=='mkSet')apply(id);
      controls(true,true);
      apply('mkCategory');apply('mkSet');controls();
      return true;
    }catch{return false}
  }
  return {enabled,read,intent,shared,item,remember,restore};
});
