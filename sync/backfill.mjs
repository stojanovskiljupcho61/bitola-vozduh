// Bounded historical recovery, separate from current measurements and forecast.
import fs from 'node:fs/promises';
import {collectMonth,localClock} from './update.mjs';
const dir='archive',now=new Date(),current=localClock(now).slice(0,7);
const months=Array.from({length:36},(_,i)=>new Date(Date.UTC(+current.slice(0,4),+current.slice(5,7)-2-i,1)).toISOString().slice(0,7));
const read=async(f,d)=>{try{return JSON.parse(await fs.readFile(f,'utf8'))}catch(e){if(e.code==='ENOENT')return d;throw e}};
const write=async(f,d)=>{await fs.writeFile(f+'.tmp',JSON.stringify(d)+'\n');await fs.rename(f+'.tmp',f)};
const file=dir+'/history-status.json',state=await read(file,{months:{}});state.months??={};
// First cover every month, newest first; then revisit incomplete months oldest check first.
const ordered=months.filter(m=>!state.months[m]).concat(months.filter(m=>state.months[m]?.incomplete&&now-Date.parse(state.months[m].checkedAt)>7*86400000).sort((a,b)=>state.months[a].checkedAt.localeCompare(state.months[b].checkedAt)));
for(const month of ordered.slice(0,2)){const target=dir+'/'+month+'.json';try{const old=await read(target,{});if(Array.isArray(old)||typeof old!=='object'||!old)throw Error('Invalid archive');const {archive,status}=await collectMonth(month,old,{now,attempts:2,timeout:10000,concurrency:6});await write(target,archive);await write(dir+'/status-'+month+'.json',status);const series=status.series.filter(s=>s.id!=='h:1:PM25'&&s.id!=='d:1:PM25');state.months[month]={checkedAt:now.toISOString(),incomplete:series.some(s=>s.missing>0),series:series.map(s=>({id:s.id,available:s.available,expected:s.expected}))};}catch(e){state.months[month]={checkedAt:now.toISOString(),incomplete:true,error:String(e.message)};}await write(file,{...state,targetMonths:months,checkedAt:now.toISOString()});}
