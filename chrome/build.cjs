const fs=require('fs'),path=require('path');
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const page=read('index.html');
const decode=page.split('\n').filter(s=>s.startsWith('const children=')||s.startsWith('async function decode(')).join('\n');
if(!decode.includes('function parseXML(')||!decode.includes('function decode('))throw Error('PoB parser changed');
const shared=[decode,page.slice(page.indexOf('function shopNormalize('),page.indexOf('function shopOfferFromText(')),read('market-core.js'),read('market-capture.js'),read('market-clipboard.js')].join('\n;\n');
fs.writeFileSync(path.join(__dirname,'shared.js'),shared);
