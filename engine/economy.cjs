'use strict';
// Only documented economy overviews. No character lookup or trade access.
const base = 'https://poe.ninja/poe2/api/economy/';
const agent = 'ExileLab/0.1 (+https://github.com/athropus/ExileLab/issues)';
const types = ['UniqueWeapons','UniqueArmours','UniqueAccessories','UniqueFlasks','UniqueCharms','UniqueJewels'];
const codes = ['divine','exalted','chaos'];
const fail = (status,message,retry=0)=>Object.assign(new Error(message),{status,retry});
const positive = n=>Number.isFinite(n) && n>0;
function seconds(value,now) {
  if(!value)return 60;
  const n=/^\d+$/.test(value)?Number(value):Math.ceil((Date.parse(value)-now)/1000);
  return n>0 && Number.isFinite(n)?n:60;
}
async function readJSON(r,max=8000000) {
  if(!r.headers.get('content-type')?.includes('application/json') || !r.body || +r.headers.get('content-length')>max)
    throw fail(502,'Formato da fonte incompatível.');
  const chunks=[];let size=0;
  for await (const chunk of r.body) {
    size+=chunk.length;
    if(size>max)throw fail(502,'Resposta da fonte acima do limite.');
    chunks.push(chunk);
  }
  try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw fail(502,'JSON da fonte inválido.')}
}
function currency(id){
  return String(id?.id||id||'').toLowerCase().replace(/[- ]orb$/,'');
}
function quotes(doc){
  const primary=currency(doc?.core?.primary);
  if(!codes.includes(primary)||!Array.isArray(doc.lines))throw fail(502,'Referência de câmbio ausente ou incompatível.');
  const rates={[primary]:1};
  for(const line of doc.lines){
    const code=currency(line.id);
    if(code!==primary&&codes.includes(code)&&positive(line.primaryValue))rates[code]=line.primaryValue;
  }
  return {primary,rates};
}
function summarize(doc,primary){
  if(!Array.isArray(doc?.lines) || (doc.core?.primary && currency(doc.core.primary)!==primary))
    throw fail(502,'Catálogo de únicos incompatível com a moeda da liga.');
  return doc.lines.filter(x=>x && typeof x.name==='string'&&typeof x.baseType==='string'&&
    x.name.length<=120&&x.baseType.length<=120&&positive(x.primaryValue)).map(x=>({
      name:x.name,baseType:x.baseType,value:x.primaryValue,count:Number.isInteger(x.listingCount)?x.listingCount:null,
      level:Number.isInteger(x.levelRequired)?x.levelRequired:null,variant:String(x.variant||'').slice(0,90),corrupted:!!x.corrupted
    }));
}
function economy(fetcher=fetch,clock=Date.now){
  const cache=new Map(), pending=new Map();
  let blocked=0;
  async function request(key,reduce){
    const now=clock(),old=cache.get(key);
    if(old?.expires>now)return old;
    if(blocked>now)throw fail(429,'Aguarde o limite da fonte de preços.',Math.ceil((blocked-now)/1000));
    if(pending.has(key))return pending.get(key);
    if(pending.size>=3)throw fail(429,'Consultas de preço em andamento.',5);
    const p=(async()=>{
      const r=await fetcher(base+key,{redirect:'error',signal:AbortSignal.timeout(6500),
        headers:{'user-agent':agent,accept:'application/json',...(old?.etag?{'if-none-match':old.etag}:{})}});
      if(r.status===429||r.status===503){
        const wait=seconds(r.headers.get('retry-after'),clock());
        blocked=Math.max(blocked,clock()+1000*wait);
        throw fail(r.status,'O provedor de preços pediu uma pausa.',wait);
      }
      if(!r.ok&&!(r.status===304&&old))throw fail(502,'Preços indisponíveis para esta liga.');
      const value=r.status===304?old.value:reduce(await readJSON(r));
      const control=r.headers.get('cache-control')||old?.control||'';
      const ttl=Number(/(?:^|,\s*)max-age=(\d+)/i.exec(control)?.[1]??300);
      const stored={value,etag:r.headers.get('etag')||old?.etag,control,checkedAt:new Date(clock()).toISOString(),
        expires:clock()+1000*(/no-cache/i.test(control)?0:Math.max(0,ttl-Number(r.headers.get('age')||0)))};
      if(!/no-store|private/i.test(control)){
        if(cache.size>=60)cache.delete(cache.keys().next().value);
        cache.set(key,stored);
      }else cache.delete(key);
      return stored;
    })();
    pending.set(key,p);
    try{return await p}finally{pending.delete(key)}
  }
  return async(league,kind)=>{
    if(kind&&!types.includes(kind))throw fail(400,'Categoria inválida.');
    const leagues=await request('leagues',v=>{
      if(!Array.isArray(v)||!v.length)throw fail(502,'Ligas indisponíveis.');
      return v.map(l=>l.id).filter(id=>typeof id==='string'&&id.length<=80);
    });
    if(!league)return {leagues:leagues.value};
    if(!leagues.value.includes(league))throw fail(400,'Liga sem preços no poe.ninja.');
    const query='?league='+encodeURIComponent(league)+'&type=';
    const rate=await request('exchange/current/overview'+query+'Currency',quotes);
    const catalog=kind?await request('stash/current/item/overview'+query+kind,d=>summarize(d,rate.value.primary)):null;
    return {source:'poe.ninja',league,...rate.value,checkedAt:rate.checkedAt,kind,
      ...(catalog?{references:catalog.value,catalogAt:catalog.checkedAt}:{})};
  };
}
const query=economy();
async function handler(req,res){
  res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','no-store');
  try{
    if(req.method!=='GET')throw fail(405,'Use GET.');
    const q=new URL(req.url,'https://localhost').searchParams;
    const data=await query(q.get('league'),q.get('kind'));
    res.end(JSON.stringify(data));
  }catch(e){
    res.statusCode=e.status||502;
    if(e.retry)res.setHeader('Retry-After',String(e.retry));
    res.end(JSON.stringify({error:e.status?e.message:'Não foi possível consultar o poe.ninja agora.'}));
  }
}
module.exports=Object.assign(handler,{economy,quotes,summarize,seconds,readJSON,fail});
