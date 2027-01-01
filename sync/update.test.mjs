import test from 'node:test';
import assert from 'node:assert/strict';
import {collectMonth, mergeArchive, targetMonths, parseAirHour, MET, main} from './update.mjs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
const now=new Date('2027-01-01T02:17:00Z'); // 03:17 in Bitola
const response=data=>({ok:true,json:async()=>data});
const bad=()=>({ok:false,status:503});
const sleep=async()=>{};
const days=['2027-01-01T00:00','2027-01-01T01:00','2027-01-01T02:00','2027-01-01T03:00'];
const met=fields=>({hourly:{time:days,...Object.fromEntries(fields.map(k=>[k,k==='relative_humidity_2m'?[80,81,82,83]:k==='surface_pressure'?[1000,1001,1002,1003]:[1,2,3,4]]))}});
const rows=(station,params)=>[1,2,3,4].map(h=>({stationNameEN:station,date:'2027-01-01 0'+h+':00',pM10_Value:params.includes('PM10')?10+h:null,pM25_Value:params.includes('PM25')?5+h:null}));
test('timezone rollover, hour-end interpretation and month boundary',()=>{
 assert.deepEqual(targetMonths(now),['2026-12','2027-01']);
 assert.deepEqual(parseAirHour('2027-01-01 00:00'),{day:'2026-12-31',hour:23});
 assert.deepEqual(parseAirHour('2027-01-01 03:00:00'),{day:'2027-01-01',hour:2});
 assert.equal(parseAirHour('invalid'),null);
});
test('partial source failures retry independently, preserve cells, skip future and unfinished daily',async()=>{
 const calls=[];
 const old={'2027-01-01':{h:[[7,8,null,null],[null,null,null,null],[44,45,null,null]],d:[null,null,null,null],m:[[null,88,null,null,null,null,null,null]]}};
 const fetcher=async(url,opts)=>{
  if(url.includes('open-meteo')){const keys=new URL(url).searchParams.get('hourly').split(',');calls.push(keys);if(keys.length>1)return response(met(keys.filter(k=>k!=='relative_humidity_2m')));if(keys[0]==='relative_humidity_2m')return bad();return response(met(keys))}
  const req=JSON.parse(opts.body);calls.push(req);
  if(req.Aggregation==='24')throw Error('unfinished day must not be requested');
  if(req.StationIds.length>1)return response(rows('BITOLA 2',['PM10','PM25']));
  if(req.StationIds[0]==='38'&&req.Parameters[0]==='PM10')return response(rows('BITOLA 1',['PM10']));
  return bad();
 };
 const {archive,status}=await collectMonth('2027-01',old,{now,fetcher,sleep,attempts:3});
 assert.equal(archive['2027-01-01'].h[2][0],13);
 assert.equal(archive['2027-01-01'].h[2][1],45);
 assert.equal(archive['2027-01-01'].h[2][2],13);
 assert.equal(archive['2027-01-01'].h[3][0],null);
 assert.equal(archive['2027-01-01'].m[0][1],88);
 assert.equal(archive['2027-01-01'].m[2][2],4);
 assert.equal(status.series.find(x=>x.id==='h:1:PM25').latestStatus,'retained');
 assert.equal(status.series.find(x=>x.id==='m:relative_humidity_2m').latestStatus,'unavailable');
 assert.equal(status.series.find(x=>x.id==='d:1:PM10').latestStatus,'not_due');
 assert.equal(status.series.find(x=>x.id==='h:1:PM25').attempts,3);
 assert.equal(status.overall,'partial');
 assert.equal(calls.filter(x=>x.Aggregation==='24').length,0);
});
test('complete failure still emits a valid archive and per-series status',async()=>{
 const fetcher=async()=>{throw Error('network down')};
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'bitola-sync-'));
 try{
 const result=await main({dir,now,fetcher,sleep,attempts:2});
 assert.equal(result.overall,'partial');
 const status=JSON.parse(await fs.readFile(path.join(dir,'status-2027-01.json'),'utf8'));
 assert.equal(status.series.length,16);
 assert.ok(status.series.filter(x=>x.aggregation==='hourly').every(x=>x.latestStatus==='unavailable'));
 assert.ok(status.series.filter(x=>x.aggregation==='daily').every(x=>x.latestStatus==='not_due'));
 const a=JSON.parse(await fs.readFile(path.join(dir,'2027-01.json'),'utf8'));
 assert.deepEqual(a['2027-01-01'].h[0],[null,null,null,null]);
 }finally{await fs.rm(dir,{recursive:true,force:true})}
});
test('archive rejects invalid values and protects known measurements',()=>{
 const old={'2027-01-01':{h:[[10,5,6,7]],d:[20,1,2,3],m:[[2,50,0,999,2,180,50,3]]}};
 const v={'2027-01-01':{h:[[null,-1,12,0]],d:[null,null,null,null],m:[[null,150,-1,0,3,400,-1,0]]}};
 const r=mergeArchive(old,v)['2027-01-01'];
 assert.deepEqual(r.h[0],[10,5,12,0]);
 assert.deepEqual(r.d,[20,1,2,3]);
 assert.deepEqual(r.m[0],[2,50,0,999,3,180,50,0]);
});
test('daily values remain official, transient source failure recovers, historical day end is included',async()=>{
 const seen=[]; let count=0;
 const fetcher=async(url,opts)=>{
  if(url.includes('open-meteo'))return response({hourly:{time:[]}});
  const req=JSON.parse(opts.body);seen.push(req);
  if(req.Aggregation==='1')return response([]);
  if(req.StationIds.length>1)return bad();
  if(req.StationIds[0]==='38'&&req.Parameters[0]==='PM10'&&++count===1)return bad();
  return response([{stationNameEN:req.StationIds[0]==='38'?'BITOLA 1':'BITOLA 2',date:'2026-12-31',pM10_Value:req.Parameters.includes('PM10')?40:null,pM25_Value:req.Parameters.includes('PM25')?20:null},{stationNameEN:'BITOLA 1',date:'2027-01-01',pM10_Value:999,pM25_Value:999}]);
 };
 const {archive,status}=await collectMonth('2026-12',{}, {now,fetcher,sleep,attempts:3});
 assert.deepEqual(archive['2026-12-31'].d,[40,20,40,20]);
 assert.equal(archive['2027-01-01'],undefined);
 assert.equal(status.series.find(s=>s.id==='d:1:PM10').latestStatus,'fresh');
 assert.equal(status.series.find(s=>s.id==='d:1:PM10').attempts,3);
 assert.ok(seen.some(s=>s.Aggregation==='24'&&s.ToDate==='2027-01-01'));
});
