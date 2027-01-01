import test from 'node:test';
import assert from 'node:assert/strict';
import {backupNeeded} from './backup.mjs';
const now=new Date('2027-01-01T18:47:00Z');
const summary={localTime:'2027-01-01 19:17',checkedAt:'2027-01-01T18:17:00Z'};
const good={checkedAt:summary.checkedAt,series:[{id:'h:1:PM10',latestStatus:'fresh'},{id:'h:1:PM25',latestStatus:'unavailable',available:0,errors:[]},{id:'d:1:PM10',latestStatus:'not_due'}]};
test('backup skips a recent primary cycle with chronic source absence, retries a missed or broken cycle',()=>{
 assert.equal(backupNeeded(summary,good,now),false);
 assert.equal(backupNeeded({...summary,localTime:'2027-01-01 18:17'},good,now),true);
 assert.equal(backupNeeded(summary,{...good,series:[{id:'h:1:PM10',latestStatus:'unavailable',errors:[]}]},now),true);
 assert.equal(backupNeeded(summary,{...good,series:[{id:'h:1:PM25',latestStatus:'unavailable',available:0,errors:['HTTP 503']}]},now),true);
});
