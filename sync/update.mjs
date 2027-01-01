// Hourly air-quality archive. No credentials or third-party dependencies.
// The upstream timestamps are local wall-clock hour endings (MOEPP).
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

export const MET = ['temperature_2m','relative_humidity_2m','precipitation','surface_pressure','wind_speed_10m','wind_direction_10m','boundary_layer_height','temperature_120m'];
const PM = ['PM10','PM25'];
const stationNames = ['BITOLA 1','BITOLA 2'];
const DAY=86400000, HOUR=3600000;
const iso=t=>new Date(t).toISOString().slice(0,10);
export const localClock=(now=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Skopje',dateStyle:'short',timeStyle:'short'}).format(now);
const nextMonth=m=>iso(Date.UTC(+m.slice(0,4),+m.slice(5,7),1)).slice(0,7);
const previousMonth=m=>iso(Date.parse(m+'-01')-DAY).slice(0,7);
export function targetMonths(now=new Date()){
 const clock=localClock(now),month=clock.slice(0,7);
 return +clock.slice(8,10)<=3?[previousMonth(month),month]:[month];
}
const blank=()=>({h:Array.from({length:24},()=>Array(4).fill(null)),d:Array(4).fill(null),m:Array.from({length:24},()=>Array(8).fill(null))});
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const pmValid=v=>finite(v)&&v>=0;
const metValid=(key,v)=>finite(v)&&((key==='relative_humidity_2m')?v>=0&&v<=100:key==='wind_direction_10m'?v>=0&&v<=360:key==='surface_pressure'?v>0:['precipitation','wind_speed_10m','boundary_layer_height'].includes(key)?v>=0:true);
function dayRange(month,clock){
 const start=month+'-01',next=nextMonth(month)+'-01',end=iso(Math.min(Date.parse(next)-DAY,Date.parse(clock.slice(0,10))));
 return {start,next,end,dates:Array.from({length:Math.max(0,Math.round((Date.parse(end)-Date.parse(start))/DAY)+1)},(_,i)=>iso(Date.parse(start)+i*DAY))};
}
const mergeCells=(newer,older,n,valid=finite)=>Array.from({length:n},(_,i)=>valid(newer?.[i],i)?newer[i]:valid(older?.[i],i)?older[i]:null);
export function mergeArchive(old,next){
 const result={...old};
 for(const [date,row] of Object.entries(next)){
  const prior=result[date]||{};
  result[date]={h:Array.from({length:24},(_,i)=>mergeCells(row.h?.[i],prior.h?.[i],4,pmValid)),
   d:mergeCells(row.d,prior.d,4,pmValid),
   m:Array.from({length:24},(_,i)=>mergeCells(row.m?.[i],prior.m?.[i],8,(v,k)=>metValid(MET[k],v)))};
 }
 return Object.fromEntries(Object.entries(result).sort(([a],[b])=>a.localeCompare(b)));
}
export const parseAirHour=value=>{
 if(typeof value!=='string'||!/^\d{4}-\d\d-\d\d[ T]\d\d:\d\d(?::\d\d)?$/.test(value))return null;
 const t=Date.parse(value.replace(' ','T')+(value.length===16?':00':'')+'Z')-HOUR;
 if(!Number.isFinite(t))return null;
 return {day:iso(t),hour:new Date(t).getUTCHours()};
};
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function getJSON(fetcher,url,opts,timeout){
 const r=await fetcher(url,{...opts,signal:AbortSignal.timeout(timeout)});
 if(!r.ok)throw Error('HTTP '+r.status);
 return r.json();
}
function describeError(e){return String(e?.message||e).slice(0,200)}
function expectedTimes(dates,clock,daily){
 return dates.flatMap(day=>daily?(day<clock.slice(0,10)?[day]:[]):Array.from({length:24},(_,h)=>day+'T'+String(h).padStart(2,'0')+':00').filter(t=>t.slice(0,13)<clock.replace(' ','T').slice(0,13)));
}
function valueAt(data,field,i,t){const row=data[t.slice(0,10)];return field==='d'?row?.d?.[i]:row?.[field]?.[+t.slice(11,13)]?.[i]}
function setAt(data,field,i,t,v){const row=data[t.slice(0,10)];if(!row)return;if(field==='d')row.d[i]=v;else row[field][+t.slice(11,13)][i]=v}
const seriesDef=[
 ...['h','d'].flatMap(field=>stationNames.flatMap((station,s)=>PM.map((param,p)=>({field,i:s*2+p,station,stationId:String(38+s),param,id:field+':'+(s+1)+':'+param})))),
 ...MET.map((param,i)=>({field:'m',i,param,id:'m:'+param}))
];
function sourceName(s){return s.field==='m'?'Open-Meteo':'MOEPP'}
export async function collectMonth(month,old={},options={}){
 const {now=new Date(),fetcher=fetch,attempts=3,timeout=15000,sleep=pause,concurrency=4}=options;
 const clock=localClock(now),{start,next,end,dates}=dayRange(month,clock);
 const data=Object.fromEntries(dates.map(day=>[day,blank()]));
 const hourly=expectedTimes(dates,clock,false),daily=expectedTimes(dates,clock,true);
 const expected=s=>s.field==='d'?daily:hourly;
 const states=Object.fromEntries(seriesDef.map(s=>[s.id,{attempts:0,errors:[]}]));
 const gotLatest=s=>{const t=expected(s).at(-1);return !t||finite(valueAt(data,s.field,s.i,t))};
 const needsRetry=s=>{const times=expected(s);return times.length>0&&(!gotLatest(s)||times.slice(s.field==='d'?-2:-6).some(t=>!finite(valueAt(data,s.field,s.i,t))&&!finite(valueAt(old,s.field,s.i,t))))};
 function parseAir(rows,series){
  if(!Array.isArray(rows))throw Error('Invalid MOEPP response');
  for(const a of rows){
   const s=stationNames.indexOf(String(a.stationNameEN||'').trim().toUpperCase());if(s<0)continue;
   const field=series[0].field;
   let t;
   if(field==='h'){const h=parseAirHour(a.date);if(!h)continue;t=h.day+'T'+String(h.hour).padStart(2,'0')+':00';if(t.slice(0,13)>=clock.replace(' ','T').slice(0,13))continue;}
   else{t=typeof a.date==='string'?a.date.slice(0,10):'';if(t>=clock.slice(0,10))continue;}
   if(!data[t.slice(0,10)])continue;
   for(const def of series.filter(v=>v.i===s*2||v.i===s*2+1)){
    const v=def.param==='PM10'?a.pM10_Value:a.pM25_Value;
    if(pmValid(v))setAt(data,field,def.i,t,v);
   }
  }
 }
 function parseMet(result,series){
  const h=result?.hourly;
  if(!h||!Array.isArray(h.time))throw Error('Invalid Open-Meteo response');
  h.time.forEach((t,i)=>{
   if(typeof t!=='string'||!data[t.slice(0,10)]||t.slice(0,13)>=clock.replace(' ','T').slice(0,13))return;
   for(const s of series){const v=h[s.param]?.[s.param==='precipitation'?i+1:i];if(metValid(s.param,v))setAt(data,'m',s.i,t,v);}
  });
 }
 async function pull(series){
  for(const s of series)states[s.id].attempts++;
  try{
   if(series[0].field==='m'){
    const domain=Date.parse(start)<now.getTime()-90*DAY?'historical-forecast-api':'api';
    const query=new URLSearchParams({latitude:'41.033',longitude:'21.339',hourly:series.map(s=>s.param).join(','),wind_speed_unit:'ms',timezone:'Europe/Skopje',start_date:start,end_date:next<=clock.slice(0,10)?next:end});
    parseMet(await getJSON(fetcher,'https://'+domain+'.open-meteo.com/v1/forecast?'+query,{},timeout),series);
   }else{
    const agg=series[0].field==='h'?'1':'24';
    // An hourly record at 00:00 on the next day closes the previous day.
    const to=next<=clock.slice(0,10)?next:end;
    const params={RegionIds:['2'],StationIds:[...new Set(series.map(s=>s.stationId))],Parameters:[...new Set(series.map(s=>s.param))],FromDate:start,ToDate:to,Aggregation:agg};
    parseAir(await getJSON(fetcher,'https://air.moepp.gov.mk/api/data/measurements-filtered',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(params)},timeout),series);
   }
  }catch(e){for(const s of series)states[s.id].errors.push(describeError(e))}
 }
 // Bulk lookup first; retry only affected parameters individually, including
 // partial/empty successful HTTP responses. Each series keeps all good cells.
 const groups=['h','d','m'].map(field=>seriesDef.filter(s=>s.field===field&&expected(s).length));
 await Promise.all(groups.filter(g=>g.length).map(pull));
 const retry=seriesDef.filter(needsRetry);
 for(let round=1;round<attempts&&retry.some(needsRetry);round++){
  await sleep(Math.min(1000*2**(round-1),8000)+Math.floor(Math.random()*350));
  const pending=retry.filter(needsRetry);
  for(let i=0;i<pending.length;i+=concurrency)await Promise.all(pending.slice(i,i+concurrency).map(s=>pull([s])));
 }
 const archive=mergeArchive(old,data);
 const series=seriesDef.map(s=>{
  const times=expected(s),latest=times.at(-1)||null,fresh=times.filter(t=>finite(valueAt(data,s.field,s.i,t))),available=times.filter(t=>finite(valueAt(archive,s.field,s.i,t)));
  const latestStatus=!latest?'not_due':finite(valueAt(data,s.field,s.i,latest))?'fresh':finite(valueAt(archive,s.field,s.i,latest))?'retained':'unavailable';
  return {id:s.id,source:sourceName(s),parameter:s.param,station:s.station||null,aggregation:s.field==='d'?'daily':'hourly',latestExpected:latest,latestStatus,lastAvailable:available.at(-1)||null,expected:times.length,received:fresh.length,available:available.length,missing:times.length-available.length,notReceived:times.length-fresh.length,retained:available.length-fresh.length,attempts:states[s.id].attempts,errors:states[s.id].errors};
 });
 return {archive,status:{schema:1,month,checkedAt:now.toISOString(),localTime:clock,overall:series.some(s=>s.latestStatus==='unavailable'||s.latestStatus==='retained')?'partial':'ok',series}};
}
async function readJSON(file,fallback){try{return JSON.parse(await fs.readFile(file,'utf8'))}catch(e){if(e.code==='ENOENT')return fallback;throw e}}
async function writeJSON(file,data){const tmp=file+'.tmp';await fs.writeFile(tmp,JSON.stringify(data)+'\n');await fs.rename(tmp,file)}
export async function main({dir='archive',now=new Date(),...options}={}){
 await fs.mkdir(dir,{recursive:true});
 const months=targetMonths(now),summary={schema:1,checkedAt:now.toISOString(),localTime:localClock(now),months:{},overall:'ok'};
 for(const month of months){
  const file=path.join(dir,month+'.json'),statusFile=path.join(dir,'status-'+month+'.json');
  try{
   const old=await readJSON(file,{});
   if(!old||typeof old!=='object'||Array.isArray(old)||Object.entries(old).some(([k,v])=>!/^\d{4}-\d\d-\d\d$/.test(k)||!v||!Array.isArray(v.h)||!Array.isArray(v.d)||!Array.isArray(v.m)))throw Error('Existing archive schema invalid; original file preserved');
   const {archive,status}=await collectMonth(month,old,{now,...options});
   await writeJSON(file,archive);await writeJSON(statusFile,status);
   summary.months[month]={overall:status.overall,checkedAt:status.checkedAt,series:status.series.length,unavailable:status.series.filter(s=>s.latestStatus==='unavailable').length,retained:status.series.filter(s=>s.latestStatus==='retained').length};
   if(status.overall!=='ok')summary.overall='partial';
  }catch(e){summary.overall='partial';summary.months[month]={overall:'error',error:describeError(e),checkedAt:now.toISOString()};console.error(month,describeError(e))}
 }
 await writeJSON(path.join(dir,'sync-status.json'),summary);
 console.log(JSON.stringify(summary,null,2));
 return summary;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)await main();
