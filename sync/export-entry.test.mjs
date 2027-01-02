import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const root = new URL('../',import.meta.url)
const read = p => readFileSync(new URL(p,root),'utf8')
test('entry and lazy export use the identical module URL; export must not remount the app',()=>{
 const html=read('index.html')
 const src=html.match(/<script\s+type="module"[^>]+src="([^"]+)"/)?.[1]
 assert.ok(src)
 assert.equal(src.includes('?'),false,'cache-busting query would instantiate a second copy of the application')
 const entry=src.split('/').at(-1)
 const exp=read(src).match(/export-[\w-]+\.js/)?.[0]
 assert.ok(exp)
 assert.ok(read('assets/'+exp).includes('from"./'+entry+'"'))
})
