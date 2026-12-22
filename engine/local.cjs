const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),handler=require('./handler.cjs');
http.createServer((req,res)=>{
 if(req.url==='/api/calculate')return handler(req,res);
 if(req.method==='GET'&&req.url==='/passives.js'){res.setHeader('Content-Type','application/javascript; charset=utf-8');return fs.createReadStream(path.join(__dirname,'..','passives.js')).pipe(res)}
 if(req.method==='GET'&&(req.url==='/'||req.url==='/index.html')){res.setHeader('Content-Type','text/html; charset=utf-8');return fs.createReadStream(path.join(__dirname,'..','index.html')).pipe(res)}
 res.statusCode=404;res.end('Not found');
}).listen(8765,'127.0.0.1',()=>console.log('ExileLab: http://127.0.0.1:8765'));
