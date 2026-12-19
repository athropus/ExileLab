const fs=require('node:fs'),path=require('node:path');
const {run}=require('./handler.cjs');
const input=process.argv[2],output=process.argv[3];
if(!input||!output){console.error('Uso: node engine/run-request.cjs pedido.json relatorio.json');process.exit(1)}
if(path.resolve(input)===path.resolve(output)){console.error('Use arquivos diferentes.');process.exit(1)}
(async()=>{let p=JSON.parse(fs.readFileSync(input,'utf8'));if(p.schema!=='exilelab/request/1')throw Error('Pedido inválido');let result=await run(p);let record={label:p.label||'Cálculo local',notes:p.notes||'',version:p.version||'Local',xml:p.xml,result};fs.writeFileSync(output,JSON.stringify({schema:'exilelab/report/1',record},null,2),{flag:'wx'});console.log('Relatório salvo:',output)})().catch(e=>{console.error(e.message);process.exitCode=1});
