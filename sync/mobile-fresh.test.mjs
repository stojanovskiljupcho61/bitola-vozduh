import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8')
const path=html.match(/src="(\.\/assets\/index[^"]+\.js)"/)[1]
const s=readFileSync(new URL('../'+path,import.meta.url),'utf8')
const code=s.slice(s.indexOf('UL=async(e,t)=>'),s.indexOf('function JL('))
const day={h:Array.from({length:24},()=>[null,null,null,null]),m:Array.from({length:24},()=>Array(8).fill(null))}
const fresh=structuredClone(day);fresh.h[5]=[21.36,null,18.35,18.07];fresh.m[5]=[3,75,0,940.1,.51,349,15,6.7]
const a={'2027-01-02':day},b={'2027-01-02':fresh}
function setup(raw,pages){const calls=[];const c=vm.createContext({HL:'https://raw.example/',AL:p=>'https://pages.example/'+p,AbortController,setTimeout,clearTimeout,fetch:async url=>{calls.push(url);return {ok:true,json:async()=>url.includes('raw.example')?raw:pages}}});vm.runInContext(code+';globalThis.load=WL;',c);return {load:c.load,calls}}
for(const [label,raw,pages] of [['raw stale',a,b],['Pages stale',b,a]]){
 test(label+' cannot hide available air or weather values',async()=>{const {load,calls}=setup(raw,pages);const r=await load('2027-01.json');assert.deepEqual(JSON.parse(JSON.stringify(r['2027-01-02'].h[5])),fresh.h[5]);assert.deepEqual(JSON.parse(JSON.stringify(r['2027-01-02'].m[5])),fresh.m[5]);await load('2027-01.json');assert.equal(calls.length,4);assert.equal(new Set(calls).size,4)})
}
test('newer metadata wins',async()=>{const {load}=setup({checkedAt:'2027-01-02T04:30:00Z'},{checkedAt:'2027-01-02T05:48:00Z'});assert.equal((await load('sync-status.json')).checkedAt,'2027-01-02T05:48:00Z')})
test('mobile refresh runs every two minutes and on resume',()=>{assert.match(s,/setInterval\(f,12e4\)/);assert.match(s,/addEventListener\("visibilitychange",f\)/);assert.match(s,/addEventListener\("focus",f\)/);assert.match(s,/addEventListener\("pageshow",f\)/)})
