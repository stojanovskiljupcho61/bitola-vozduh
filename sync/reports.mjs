/* Render the same reports as the public analysis view, from the published archive only.
   The temporary entry clone exposes the app's pure analysis functions, never mounts React,
   and disables browser-only preload. No private forecasts, network calls or local sensor data. */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {pathToFileURL} from 'node:url';
const root=process.cwd(),out=path.join(root,'reports'),tmp=await fs.mkdtemp(path.join(os.tmpdir(),'bitola-report-'));
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const names=['daily','weekly','monthly'];
try{
await fs.mkdir(out,{recursive:true});
const html=await fs.readFile('index.html','utf8');
const entry=html.match(/<script\s+type="module"[^>]+src="\.\/assets\/([^"?]+\.js)"/)?.[1];
if(!entry)throw Error('Could not locate canonical application entry');
const source=await fs.readFile('assets/'+entry,'utf8');
const exp=source.match(/export-[\w-]+\.js/)?.[0];
const original=await fs.readFile('assets/'+exp,'utf8');
const mount='(0,y.createRoot)(document.getElementById(`root`)).render((0,Q.jsx)(tR,{}));';
if(!source.includes(mount)||!source.includes('function qe(')||!source.includes('function ze(')||!original.includes('export{R as download};'))throw Error('Report bundle changed: review generator before publishing');
await fs.cp(path.join(root,'assets'),tmp,{recursive:true});
await fs.writeFile(path.join(tmp,'package.json'),'{"type":"module"}');
await fs.writeFile(path.join(tmp,entry),source.replace(mount,'SL=(fn)=>fn();export{qe as analyse,ze as period};'));
await fs.writeFile(path.join(tmp,exp),original.replace('putOnlyUsedFonts:!0','putOnlyUsedFonts:!0,compress:!0').replace('export{R as download};','export{R as download,L as generate};'));
globalThis.document={createElement:()=>({relList:{supports:()=>true}}),baseURI:pathToFileURL(root+'/').href,querySelector:()=>null};
const app=await import(pathToFileURL(path.join(tmp,entry))),renderer=await import(pathToFileURL(path.join(tmp,exp)));
const fetchOriginal=globalThis.fetch;
globalThis.fetch=async (url,opts)=>String(url).startsWith('file:')?new Response(await fs.readFile(url)):String(url).startsWith('blob:')?fetchOriginal(url,opts):Promise.reject(Error('Network disabled in report generation'));
const files=(await fs.readdir('archive')).filter(x=>/^20\d\d-\d\d\.json$/.test(x));
const all={};for(const f of files)Object.assign(all,JSON.parse(await fs.readFile('archive/'+f,'utf8')));
const manifestPath=path.join(out,'manifest.json');
let previous={};try{previous=JSON.parse(await fs.readFile(manifestPath,'utf8')).files||{}}catch{}
const manifest={version:1,files:{...previous}};
const selected=process.argv.slice(2);
const dates=Object.keys(all).filter(x=>/^20\d\d-\d\d-\d\d$/.test(x)&&(!selected.length||selected.includes(x))).sort().reverse();
const generatorVersion=sha(source+original+'compressed-v1');
let count=0;
for(const day of dates){
 const data=all[day];if(!data?.d?.some(Number.isFinite)&&!data?.h?.some(row=>row.some(Number.isFinite)))continue;
 manifest.files[day]??={};
 const folder=path.join(out,day);await fs.mkdir(folder,{recursive:true});
 for(let mode=0;mode<3;mode++){
 const days=app.period(day,mode),id=names[mode],input=sha(generatorVersion+JSON.stringify(days.map(x=>[x,all[x]||null])));
 const links=['pdf','docx'].map(t=>path.join(folder,id+'.'+t));
 if(previous[day]?.[id]?.input===input&&(await Promise.all(links.map(x=>fs.stat(x).then(s=>s.size>100).catch(()=>false)))).every(Boolean))continue;
 const a=app.analyse(all,days);
 for(const type of ['pdf','docx']){
 const r=await renderer.generate(a,type,mode);
 const bytes=Buffer.from(await(await fetch(r.url)).arrayBuffer());URL.revokeObjectURL(r.url);
 if(type==='pdf'&&!bytes.subarray(0,5).equals(Buffer.from('%PDF-'))||type==='docx'&&!bytes.subarray(0,2).equals(Buffer.from('PK')))throw Error('Invalid '+type);
 await fs.writeFile(path.join(folder,id+'.'+type),bytes);
 }
 manifest.files[day][id]={input,updatedAt:new Date().toISOString(),range:a.range};
 count++;
 }
}
await fs.writeFile(manifestPath,JSON.stringify(manifest)+'\n');console.log('Generated '+count+' report pairs; '+Object.keys(manifest.files).length+' dates on file');
}finally{await fs.rm(tmp,{recursive:true,force:true})}
