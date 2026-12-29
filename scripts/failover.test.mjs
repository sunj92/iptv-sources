import {test} from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import {once} from 'node:events'
import {parse,relay} from './failover.mjs'

test('group identical names and preserve priority',()=>{
 const s='#EXTINF:-1,台一\n'
 assert.deepEqual(parse(s+'https://a\n'+s+'https://b\n'+s+'https://a')[0].urls,['https://a','https://b'])
})
test('dead primary and broken segment mid-stream both switch',async t=>{
 const server=http.createServer((req,res)=>{
   if(['/dead','/2.ts'].includes(req.url))return res.writeHead(503).end()
   if(req.url.endsWith('.ts')){const b=Buffer.alloc(188*4,71);b[1]=+req.url[1];return res.end(b)}
   const seq=req.url==='/secondary'?3:req.url==='/primary'?(sent.length?2:1):0
   res.end('#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:'+seq+'\n#EXTINF:2,\n/'+seq+'.ts\n')
 })
 const sent=[]
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 t.after(()=>server.close())
 const base='http://127.0.0.1:'+server.address().port
 const control=new AbortController(),fail=[]
 await relay(['/dead','/primary','/secondary'].map(p=>base+p),control.signal,b=>{
    sent.push(b[1]);if(sent.length===2)control.abort()
 },i=>fail.push(i))
 assert.deepEqual(fail,[0,1]);assert.deepEqual(sent,[1,3])
})
