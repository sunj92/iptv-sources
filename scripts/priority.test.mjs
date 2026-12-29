import test from "node:test"
import assert from "node:assert/strict"
import {rank} from "./priority.mjs"
import {expandRoutes} from "./routes.mjs"
import {currentUrls} from "./failover.mjs"
import {mkdtempSync,writeFileSync,rmSync} from "node:fs"
import {tmpdir} from "node:os"
import {join} from "node:path"

const rows=expandRoutes(["台,http://a#http://b"])
const m3u="#EXTM3U\n"+rows.map(x=>"#EXTINF:-1,台\n"+x.url+"\n").join("")
function check(a,b,prev) {
    return rank(m3u,rows,rows.map((r,i)=>({...r,ok:[a,b][i]<1,
        samples:[{height:1080}],downloadRatio:[a,b][i]})),prev?.state)
}
test("fail, quarantine, recover as backup, then compete for primary",()=>{
    let p=check(.1,.6)
    assert.equal(p.m3u,m3u)
    p=check(1,.6,p)
    assert.equal(p.txt,"台,http://b#http://a\n")
    p=check(1,.6,p)
    assert.equal(p.txt,"台,http://b\n")
    p=check(.01,.99,p)
    assert.equal(p.txt,"台,http://b#http://a\n")
    p=check(.01,.99,p)
    assert.equal(p.m3u,m3u)
})
test("prefer fast video, avoid small oscillations, keep offline channels",()=>{
    let p=check(.8,.2)
    assert.equal(p.txt,"台,http://b#http://a\n")
    p=check(.2,.21,p)
    assert.equal(p.txt,"台,http://b#http://a\n")
    assert.equal(check(1,1,p).txt,p.txt)
    assert.throws(()=>rank(m3u,rows,[]))
})
test("player reloads changes and ignores unknown addresses",t=>{
    const dir=mkdtempSync(join(tmpdir(),"stv-"))
    t.after(()=>rmSync(dir,{recursive:true}))
    const path=join(dir,"simple.m3u")
    const ch={name:"台",urls:rows.map(x=>x.url)}
    assert.deepEqual(currentUrls(ch,path),ch.urls)
    writeFileSync(path,check(.8,.2).m3u)
    assert.deepEqual(currentUrls(ch,path),["http://b","http://a"])
    writeFileSync(path,m3u.replace("http://a","http://other"))
    assert.deepEqual(currentUrls(ch,path),ch.urls)
})
import {once} from "node:events"
import http from "node:http"
import {serve} from "./failover.mjs"

test("next playback uses new priority without restarting the HTTP relay",async t=>{
    const dir=mkdtempSync(join(tmpdir(),"stv-http-"))
    t.after(()=>rmSync(dir,{recursive:true}))
    const ranked=join(dir,"simple.m3u")
    const listen=async server=>{
        server.listen(0,"127.0.0.1")
        await once(server,"listening")
        return server.address().port
    }
    const upstream=http.createServer((req,res)=>{
        if(req.url.endsWith(".ts")){
            const ts=Buffer.alloc(188*4,71)
            ts[1]=req.url==="/a.ts"?1:2
            return res.end(ts)
        }
        res.end("#EXTM3U\n#EXT-X-MEDIA-SEQUENCE:1\n#EXTINF:2,\n"+req.url+".ts\n")
    })
    const root="http://127.0.0.1:"+await listen(upstream)
    t.after(()=>{upstream.closeAllConnections();upstream.close()})
    const ch={name:"台",meta:"#EXTINF:-1,台",urls:[root+"/a",root+"/b"]}
    const proxy=serve([ch],0,ranked)
    await once(proxy,"listening")
    t.after(()=>{proxy.closeAllConnections();proxy.close()})
    const listing=await (await fetch("http://127.0.0.1:"+proxy.address().port+"/simple.m3u")).text()
    const url=listing.trim().split("\n").at(-1)
    async function first(){
        const res=await fetch(url,{signal:AbortSignal.timeout(4000)})
        const reader=res.body.getReader()
        const {value}=await reader.read()
        await reader.cancel()
        return value[1]
    }
    assert.equal(await first(),1)
    writeFileSync(ranked,ch.meta+"\n"+ch.urls[1]+"\n")
    assert.equal(await first(),2)
})
