const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),handler=require('./handler.cjs');
const root=path.join(__dirname,'..');
const routes={'/market-clipboard.js':'market-clipboard.js','/market-capture.js':'market-capture.js','/market-app.js':'market-app.js','/market-core.js':'market-core.js','/market-ui.js':'market-ui.js','/market.css':'market.css','/market-catalog.json':'.vercel/output/static/market-catalog.json','/auto-battle.js':'auto-battle.js','/auto-battle-model.js':'auto-battle-model.js','/':'index.html','/index.html':'index.html','/passives.js':'passives.js','/workspace.js':'workspace.js','/workspace.css':'workspace.css','/scenario.js':'scenario.js','/battle.js':'battle.js','/battle-model.js':'battle-model.js','/battle.css':'battle.css','/item-art.json':'item-art.json','/imperial-cathedral.webp':'imperial-cathedral.webp','/tree-data.json':'.vercel/output/static/tree-data.json','/pob-license.md':'.vercel/output/static/pob-license.md'};
http.createServer((req,res)=>{
 if(req.url.split('?')[0]==='/api/economy')return require('./economy.cjs')(req,res);
 if(req.url==='/api/listings')return require('./listings.cjs')(req,res);
 if(req.url==='/api/calculate')return handler(req,res);
 const file=routes[req.url.split('?')[0]];
 if(req.method==='GET'&&file&&fs.existsSync(path.join(root,file))){
  const ext=path.extname(file);
  res.setHeader('Content-Type',({'html':'text/html','js':'application/javascript','css':'text/css','json':'application/json','md':'text/plain','webp':'image/webp'})[ext.slice(1)]+'; charset=utf-8');
  return fs.createReadStream(path.join(root,file)).pipe(res);
 }
 res.statusCode=404;res.end('Not found');
}).listen(8765,'127.0.0.1',()=>console.log('ExileLab: http://127.0.0.1:8765'));
