'use strict';
const path = require('node:path');
const fs = require('node:fs');
const {spawn} = require('node:child_process');
const {createHash} = require('node:crypto');
const ENGINE = {name:'Path of Building Community PoE2',version:'0.27.0',commit:'fe64d19f40608af7595d4a737441c7651aa33e2f',source:'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/v0.27.0'};
const bools = new Set(['usePowerCharges','useFrenzyCharges','useEnduranceCharges','conditionEnemyFrozen','conditionEnemyShocked','conditionEnemyChilled','conditionEnemyFireExposure','conditionEnemyColdExposure','conditionEnemyLightningExposure','conditionEnemyCursed','conditionKilledRecently','conditionEnemyFullLife','conditionEnemyLowLife','conditionEnemyHeavyStunned','conditionEnemyElectrocuted']);
const counts = {multiplierRage:[0,100],enemyLevel:[1,85],overridePowerCharges:[1,20],overrideFrenzyCharges:[1,20],overrideEnduranceCharges:[1,20],conditionShockEffect:[1,100],conditionEnemyChilledEffect:[1,100],enemyDistance:[0,150],enemyColdResist:[0,100],enemyLightningResist:[0,100],enemyFireResist:[0,100],enemyChaosResist:[0,100]};
const ROOT = process.env.EXILE_ENGINE_ROOT || path.join(__dirname,'runtime');
const SRC = path.join(ROOT,'pob','src');
const LUA = process.env.EXILE_LUA || path.join(ROOT,'bin','luajit');
const CPATH = process.env.EXILE_CPATH || path.join(ROOT,'bin','?.so');
function valid(payload) {
  if (!payload || typeof payload !== 'object' || typeof payload.xml !== 'string' || payload.xml.length > 900000 || !/^\s*(?:<\?xml[^>]*\?>\s*)?<PathOfBuilding2(?:\s|>)/.test(payload.xml) || /<!DOCTYPE|<!ENTITY/i.test(payload.xml)) throw Error('XML PoB2 inválido ou acima do limite.');
  if (!Number.isInteger(payload.group) || payload.group < 1 || payload.group > 200) throw Error('Grupo de habilidade inválido.');
  const o = payload.overrides || {};
  if (typeof o !== 'object' || Array.isArray(o)) throw Error('Configuração inválida.');
  for(const [k,v] of Object.entries(o)) {
    if (v === null && (bools.has(k)||Object.hasOwn(counts,k)||(k==='enemyIsBoss'||k==='resistancePenalty'))) continue;
    if (bools.has(k) && typeof v==='boolean') continue;
    if (Object.hasOwn(counts,k) && Number.isFinite(v) && v>=counts[k][0] && v<=counts[k][1]) continue;
    if (k==='resistancePenalty' && [0,-10,-20,-30,-40,-50,-60].includes(v)) continue;
    if (k==='enemyIsBoss' && ['None','Boss','Pinnacle','Uber'].includes(v)) continue;
    // Do not accept arbitrary engine input keys from the browser.
    throw Error('Configuração não autorizada ou inválida: '+k);
  }
  if ((o.enemyIsBoss==='Pinnacle'||o.enemyIsBoss==='Uber') && o.enemyLevel!=null && o.enemyLevel<82) throw Error('Pinnacle/Uber requer nível 82–85.');
  const selection=payload.selection;
  if(selection!==undefined && (!selection || typeof selection!=='object' || Array.isArray(selection) || !Number.isInteger(selection.active) || Object.entries(selection).some(([k,v])=>!['active','part','statSet'].includes(k)||!Number.isInteger(v)||v<1||v>50))) throw Error('Detalhe da habilidade inválido.');
  const market=payload.market;
  if(market!==undefined){
    if(!market||typeof market!=='object'||Array.isArray(market)||typeof market.slot!=='string'||!/^(Weapon [12]( Swap| Set 3)?|Helmet|Body Armour|Gloves|Boots|Amulet|Ring [123]|Belt|Charm [123]|Flask [12]|Jewel [0-9]{1,8})$/.test(market.slot)) throw Error('Posição de equipamento inválida.');
    if(market.items!==undefined&&(!Array.isArray(market.items)||market.items.length<1||market.items.length>8||market.items.some(x=>typeof x!=='string'||x.length>16000||!/^\s*(?:Item Class:[^\n]*\r?\n)?Rarity:/im.test(x)||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(x)))) throw Error('Cole entre 1 e 8 itens no formato original em inglês (Ctrl+C).');
    if(market.probes!==undefined&&(!Array.isArray(market.probes)||market.probes.length<1||market.probes.length>16||market.probes.some(x=>!x||typeof x!=='object'||typeof x.id!=='string'||!/^explicit\.stat_[0-9]{1,12}$/.test(x.id)||typeof x.line!=='string'||x.line.length>150||/[\x00-\x1f<>]/.test(x.line)||!Number.isFinite(x.value)||x.value<=0||x.value>1000)))throw Error('Modificadores para calibrar inválidos.');
    if((market.items===undefined)===(market.probes===undefined))throw Error('Escolha comparação ou calibração de pesos.');
  }
  const detail=payload.detail??'full';
  if(!['compact','full'].includes(detail)) throw Error('Formato de relatório inválido.');
  const passive=payload.passive;
  if(passive!==undefined){
    if(market||selection||!passive||typeof passive!=='object'||Array.isArray(passive)||!['catalog','evaluate'].includes(passive.mode)||!Number.isInteger(passive.budget)||passive.budget<0||passive.budget>60)throw Error('Pedido de passivas inválido.');
    const allowed=new Set(['mode','budget','query','target','swaps','refunds','routeAttribute']);
    if(Object.keys(passive).some(k=>!allowed.has(k)))throw Error('Campo de passivas inválido.');
    const attrSet=new Set(['Strength','Dexterity','Intelligence']);
    const id=x=>Number.isInteger(x)&&x>0&&x<=2**31-1;
    if(passive.query!==undefined&&(typeof passive.query!=='string'||passive.query.length>100||/[\x00-\x1f]/.test(passive.query)))throw Error('Busca inválida.');
    if(passive.target!==undefined&&!id(passive.target))throw Error('Passiva inválida.');
    if(passive.routeAttribute!==undefined&&!attrSet.has(passive.routeAttribute))throw Error('Atributo de rota inválido.');
    if(passive.swaps!==undefined&&(!Array.isArray(passive.swaps)||passive.swaps.length>20||passive.swaps.some(x=>!x||typeof x!=='object'||Object.keys(x).some(k=>!['id','attribute'].includes(k))||!id(x.id)||!attrSet.has(x.attribute))||new Set(passive.swaps.map(x=>x.id)).size!==passive.swaps.length))throw Error('Trocas de atributos inválidas.');
    if(passive.refunds!==undefined&&(!Array.isArray(passive.refunds)||passive.refunds.length>12||passive.refunds.some(x=>!id(x))||new Set(passive.refunds).size!==passive.refunds.length))throw Error('Reembolsos inválidos.');
    if(passive.mode==='catalog'&&(passive.target!==undefined||passive.swaps!==undefined||passive.refunds!==undefined||passive.routeAttribute!==undefined))throw Error('Catálogo não altera a árvore.');
    if(passive.mode==='evaluate'&&!passive.target&&!passive.swaps?.length&&!passive.refunds?.length)throw Error('Selecione uma alteração.');
  }
  return {xml:payload.xml,group:payload.group,overrides:o,detail,...(passive?{passive}:{}),...(selection?{selection}:{}),...(market?{market:{slot:market.slot,...(market.items?{items:market.items}:{probes:market.probes})}}:{})};
}
function compactOutput(o){
  if(!o||typeof o!=='object')return o;
  const scalars=v=>Object.fromEntries(Object.entries(v||{}).filter(([,a])=>a===null||['number','boolean','string'].includes(typeof a)));
  const r=scalars(o);
  for(const k of ['MainHand','OffHand','Minion'])if(o[k]&&typeof o[k]==='object')r[k]=scalars(o[k]);
  return r;
}
function run(payload) {
  const req = valid(payload);
  return new Promise((resolve,reject)=>{
    const child = spawn(LUA,[path.join(__dirname,'calculate.lua')],{cwd:SRC,env:{PATH:process.env.PATH||'',CI:'1',LUA_PATH:'../runtime/lua/?.lua;../runtime/lua/?/init.lua;;',LUA_CPATH:CPATH+';;'},stdio:['pipe','pipe','pipe']});
    let stdout='', stderr='', done=false;
    const timer=setTimeout(()=>{child.kill('SIGKILL'); finish(Error('O motor excedeu o limite de 25 segundos.'));},25000);
    function finish(error,data){if(done)return;done=true;clearTimeout(timer);error?reject(error):resolve(data);}
    child.on('error',()=>finish(Error('Motor PoB2 indisponível neste servidor.')));
    child.stdin.on('error',()=>{});
    child.stdout.setEncoding('utf8');child.stderr.setEncoding('utf8');
    child.stdout.on('data',s=>{stdout+=s;if(stdout.length>12000000){child.kill('SIGKILL');finish(Error('Saída do motor excedeu o limite.'));}});
    child.stderr.on('data',s=>{if(stderr.length<2000)stderr+=s;});
    child.on('close',code=>{
      if(done)return;
      const marker='\nEXILELAB_RESULT\n';const at=stdout.lastIndexOf(marker);
      if(code!==0||at<0)return finish(Error('PoB2 não concluiu o cálculo. Verifique a versão e a habilidade selecionada.'));
      try{
        const data=JSON.parse(stdout.slice(at+marker.length));
        if(req.passive&&(!data.passive||data.passive.mode!==req.passive.mode))throw Error('Resposta de árvore inválida.');
        if(data.engineVersion!==ENGINE.version || !data.output || data.mainGroup!==req.group || (req.selection && (data.skillSelection?.active!==req.selection.active || (req.selection.part && data.skillSelection?.part!==req.selection.part) || (req.selection.statSet && data.skillSelection?.statSet!==req.selection.statSet))))throw Error('Resultado incompatível.');
        if(req.detail==='compact'){data.output=compactOutput(data.output);data.calcsOutput=compactOutput(data.calcsOutput);}
        finish(null,{detail:req.detail,schema:'exilelab/calculation/1',engine:ENGINE,calculatedAt:new Date().toISOString(),buildHash:createHash('sha256').update(req.xml).digest('hex'),requested:{group:req.group,overrides:req.overrides,...(req.passive?{passive:req.passive}:{}),...(req.selection?{selection:req.selection}:{}),...(req.market?{market:{slot:req.market.slot,count:(req.market.items||req.market.probes).length,mode:req.market.items?'compare':'weights'}}:{})},...data,limitations:['Configurações forçadas são hipóteses, não garantia de aplicação em combate.','Resultados de uma habilidade/grupo; eventos de mapa e padrões reais de chefes não são simulados.','Breakdown omite objetos internos/referências do motor; XML original e saídas numéricas são preservados.']});
      }catch(e){finish(Error('O motor devolveu um relatório inválido.'));}
    });
    child.stdin.end(JSON.stringify(req));
  });
}
async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Type','application/json; charset=utf-8');
  if(req.method==='GET')return res.end(JSON.stringify({engine:ENGINE,available:fs.existsSync(LUA)&&fs.existsSync(SRC)}));
  if(req.method!=='POST'){res.statusCode=405;return res.end(JSON.stringify({error:'Método inválido'}));}
  // Browser requests are same-origin only. No raw XML is logged or cached.
  const origin=req.headers.origin;
  if(origin){try{if(new URL(origin).host!==req.headers.host){res.statusCode=403;return res.end(JSON.stringify({error:'Origem inválida'}));}}catch{res.statusCode=403;return res.end('{}');}}
  try{
    let body=req.body;
    if(body===undefined){let chunks=[],bytes=0;for await(const c of req){bytes+=c.length;if(bytes>1000000){res.statusCode=413;return res.end(JSON.stringify({error:'Arquivo grande demais'}));}chunks.push(c);}body=Buffer.concat(chunks).toString('utf8');}
    if(typeof body==='string'){if(Buffer.byteLength(body)>1000000)throw Error('Arquivo grande demais');body=JSON.parse(body);}
    if(JSON.stringify(body).length>1000000)throw Error('Arquivo grande demais');
    valid(body);
    const result=await run(body);
    return res.end(JSON.stringify(result));
  }catch(e){res.statusCode=400;return res.end(JSON.stringify({error:e.message}));}
}
module.exports=handler;
module.exports.run=run;
module.exports.valid=valid;
module.exports.compactOutput=compactOutput;
