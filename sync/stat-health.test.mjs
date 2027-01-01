import test from 'node:test';
import assert from 'node:assert/strict';
import {seriesState,cycleState} from '../stat/health.mjs';
const summary={checkedAt:'2027-01-01T17:45:00Z'};
test('missing source readings, pending averages and technical failures are distinct',()=>{
 assert.equal(seriesState({latestStatus:'unavailable',available:0,errors:[]})[0],'warn');
 assert.equal(seriesState({latestStatus:'unavailable',available:0,errors:['HTTP 503']})[0],'bad');
 assert.equal(seriesState({latestStatus:'not_due'})[0],'neutral');
 assert.equal(seriesState({latestStatus:'fresh',missing:3,errors:[]})[0],'warn');
 assert.equal(seriesState({latestStatus:'fresh',missing:0,errors:[]})[0],'good');
});
test('stalled hourly schedule is detected even when old values are valid',()=>{
 assert.equal(cycleState(summary,[],Date.parse('2027-01-01T18:45:00Z'))[0],'good');
 assert.equal(cycleState(summary,[],Date.parse('2027-01-01T19:20:00Z'))[0],'warn');
 assert.equal(cycleState(summary,[],Date.parse('2027-01-01T20:30:00Z'))[0],'bad');
 assert.equal(cycleState(summary,[{series:[{latestStatus:'unavailable',available:0,errors:['timeout']}]}],Date.parse('2027-01-01T18:45:00Z'))[0],'bad');
});
