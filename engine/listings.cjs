'use strict';
const {economy,fail,readJSON,seconds}=require('./economy.cjs');
const {normalizeFeed}=require(require('node:fs').existsSync(__dirname+'/market-core.js')?'./market-core.js':'../market-core.js');
const slots=/^(Weapon [12]( Swap| Set 3)?|Body Armour|Gloves|Boots|Helmet|Belt|Ring [123]|Amulet|Charm [123]|Flask [12]|Jewel \d{1,8})$/;
function filters(body){
  if(!body||typeof body.league!=='string'||!/^[\p{L}\p{N} .()'_-]{1,80}$/u.test(body.league)||
    typeof body.slot!=='string'||!slots.test(body.slot)||typeof body.category!=='string'||
    !/^(?:armour|weapon|accessory|flask|jewel)(?:\.[a-z]{1,24})?$/.test(body.category)||
    !['divine','chaos','exalted'].includes(body.currency)||body.treeVersion!=='1_0'||
    !Number.isInteger(body.maxLevel)||body.maxLevel<1||body.maxLevel>100||
    !(body.cap===null||Number.isFinite(body.cap)&&body.cap>0&&body.cap<1e9)||
    !Array.isArray(body.weights)||body.weights.length>16)throw fail(400,'Filtros inválidos.');
  const {slot,category,league,maxLevel,currency,cap,treeVersion}=body;
  const weights=body.weights.map(m=>{
    if(typeof m?.id!=='string'||!/^explicit\.stat_\d{1,12}$/.test(m.id)||!Number.isFinite(m.weight)||m.weight<=0||m.weight>10000)
      throw fail(400,'Peso inválido.');
    return {id:m.id,weight:m.weight};
  });
  return {schema:'exilelab/query/1',realm:'poe2',slot,category,league,maxLevel,currency,cap,treeVersion,weights,limit:40};
}
function provider(env=process.env,fetcher=fetch,clock=Date.now){
  const host=env.EXILE_LISTINGS_ORIGIN;
  const active=!!(env.EXILE_LISTINGS_GRANT?.trim()&&host&&/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(host)&&
    !/(?:\/\/|\.)(?:pathofexile\.com|poecdn\.com|poe\.ninja|exilecompanion\.com)$/i.test(host));
  const exchange=economy(fetcher,clock);
  let cooldown=0,last=-Infinity;
  const inflight=new Map();
  async function search(q){
    const r=await fetcher(host+'/v1/listings/search',{method:'POST',redirect:'error',signal:AbortSignal.timeout(7000),
      headers:{'Content-Type':'application/json','Accept':'application/json',
        ...(env.EXILE_LISTINGS_TOKEN?{Authorization:'Bearer '+env.EXILE_LISTINGS_TOKEN}:{})},
      body:JSON.stringify(q)});
    if(r.status===429||r.status===503){
      const wait=seconds(r.headers.get('retry-after'),clock());
      cooldown=clock()+1000*wait;
      throw fail(r.status,'A fonte de ofertas pediu uma pausa.',wait);
    }
    if(!r.ok)throw fail(502,'O provedor não retornou ofertas válidas.');
    const feed=await readJSON(r,1100000);
    let fx;
    if(Array.isArray(feed?.listings)&&feed.listings.some(x=>x?.price?.currency!==q.currency)){
      try{fx=await exchange(q.league)}catch{/* Other currencies fail per row. */}
    }
    try{
      const batch=normalizeFeed(feed,q,fx,host,clock());
      return {...batch,source:host,league:q.league,checkedAt:new Date(clock()).toISOString(),fx};
    }catch{throw fail(502,'Contrato ou versão da fonte incompatível.')}
  }
  async function request(body){
    if(!active)throw fail(503,'Nenhum provedor de anúncios autorizado foi conectado.');
    const q=filters(body),key=JSON.stringify(q);
    if(inflight.has(key))return inflight.get(key);
    const delay=Math.max(cooldown,last+2000)-clock();
    if(delay>0||inflight.size>=2)throw fail(429,'Aguarde para pesquisar de novo.',Math.max(2,Math.ceil(delay/1000)));
    last=clock();
    const p=search(q);inflight.set(key,p);
    try{return await p}finally{inflight.delete(key)}
  }
  return {active,request};
}
const source=provider();
async function handler(req,res){
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','private, no-store');
  try{
    if(req.method==='GET')return res.end(JSON.stringify({active:source.active}));
    if(req.method!=='POST')throw fail(405,'Método inválido.');
    if(req.headers.origin && new URL(req.headers.origin).host!==req.headers.host)throw fail(403,'Origem inválida.');
    if(!/^application\/json\b/i.test(req.headers['content-type']||''))throw fail(415,'Use JSON.');
    let body=req.body;
    if(body===undefined) {
      const buf=[];let size=0;
      for await(const c of req){size+=c.length;if(size>6000)throw fail(413,'Pedido grande demais.');buf.push(c)}
      body=Buffer.concat(buf).toString('utf8');
    }
    if(Buffer.byteLength(JSON.stringify(body))>8000)throw fail(413,'Pedido grande demais.');
    if(typeof body==='string'){try{body=JSON.parse(body)}catch{throw fail(400,'JSON inválido.')}}
    res.end(JSON.stringify(await source.request(body)));
  }catch(e){
    res.statusCode=e.status||502;
    if(e.retry)res.setHeader('Retry-After',String(e.retry));
    res.end(JSON.stringify({error:e.status?e.message:'Fonte de ofertas indisponível.'}));
  }
}
module.exports=Object.assign(handler,{provider,filters});
