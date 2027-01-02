import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const root=new URL('../',import.meta.url)
const read=p=>readFileSync(new URL(p,root),'utf8')
test('public analyses remain readable without PDF or Word downloads',()=>{
 const html=read('index.html')
 const src=html.match(/<script\s+type="module"[^>]+src="([^"]+)"/)?.[1]
 assert.ok(src)
 const entry=src.split('/').at(-1)
 const bundle=read(src)
 assert.doesNotMatch(html,/reports\/direct/)
 assert.doesNotMatch(bundle,/Извези PDF|Word \(\.docx\)/)
 assert.doesNotMatch(bundle,/Објава за Facebook|Копирај текст/)
 assert.match(bundle,/Анализи на квалитетот на воздухот/)
 const map=bundle.match(/leaflet-src-[\w-]+\.js/)?.[0]
 assert.ok(map)
 assert.ok(read('assets/'+map).includes('from"./'+entry+'"'))
})
