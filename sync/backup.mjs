// Secondary schedule only repairs a missed or incomplete primary cycle.
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {localClock} from './update.mjs';
export function backupNeeded(summary,status,now=new Date()){
 if(!summary||!status||summary.localTime?.slice(0,13)!==localClock(now).slice(0,13)||status.checkedAt!==summary.checkedAt||!Array.isArray(status.series))return true;
 return status.series.some(s=>{
  if(s.latestStatus==='not_due'||s.latestStatus==='fresh')return false;
  // This configured series has no reported values; primary still checks it every hour.
  if((s.id==='h:1:PM25'||s.id==='d:1:PM25')&&s.available===0&&!s.errors?.length)return false;
  return true;
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 let run=true;
 if(process.env.EVENT_NAME==='schedule'&&['10,20,30,40,50 * * * *','*/10 * * * *','20 * * * *','30 * * * *'].includes(process.env.EVENT_SCHEDULE)){
  try{
   const now=new Date(),summary=JSON.parse(await fs.readFile('archive/sync-status.json','utf8')),status=JSON.parse(await fs.readFile('archive/status-'+localClock(now).slice(0,7)+'.json','utf8'));
   run=backupNeeded(summary,status,now);
  }catch{}
 }
 console.log(run?'Collect current measurements':'Primary cycle already current');
 await fs.appendFile(process.env.GITHUB_OUTPUT,'run='+run+'\n');
}
