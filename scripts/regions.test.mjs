import test from "node:test"
import assert from "node:assert/strict"
import {canonical,regional,groupedTxt} from "./regions.mjs"
import {parse} from "./failover.mjs"
import {rank} from "./priority.mjs"
import {expandRoutes} from "./routes.mjs"
const sample=(width,height)=>({width,height,frames:25})
const hd=sample(1920,1080), qhd=sample(2560,1440), uhd=sample(3840,2160)
const results=(a,b=a)=>({ok:true,samples:[a,b],downloadRatio:0.2})
const input=(name,g="地方频道")=>'#EXTM3U\n#EXTINF:-1 group-title="'+g+'",'+name+'\nhttp://a\n'
test("require measured resolution for out-of-region routes even if named 4K",()=>{
    for(const r of [undefined,results(hd),results(uhd,hd),{...results(uhd),ok:false}])
        assert.equal(regional(input("河北4K"),new Map([["http://a",r]])).txt,"")
    const a=regional(input("河北综合"),new Map([["http://a",results(qhd)]]))
    assert.match(a.m3u,/group-title="河北"/)
    assert.doesNotMatch(a.m3u,/group-title="4K"/)
})
test("satellites and preferred stations remain without UHD evidence",()=>{
    assert.match(regional(input("北京新闻"),new Map()).m3u,/group-title="北京"/)
    assert.match(regional(input("湖南卫视","地方卫视"),new Map()).m3u,/地方卫视/)
})
test("only UHD routes duplicated and probed once, including after resolution drops",()=>{
    const text=input("苏州综合")+input("苏州综合").split("\n").slice(1).join("\n").replace("http://a","http://b")
    const a=regional(text,new Map([["http://b",results(uhd)]]))
    assert.equal(canonical(a.m3u).length,5)
    assert.deepEqual(parse(a.m3u).map(x=>x.urls),[["http://a","http://b"],["http://b"]])
    assert.match(groupedTxt(a.m3u),/4K,#genre#\n苏州综合,http:\/\/b\n$/)
    const rows=expandRoutes(a.txt.trim().split("\n"))
    const reranked=rank(a.m3u,rows,rows.map(x=>({...x,...results(hd)})))
    assert.doesNotMatch(reranked.m3u,/group-title="4K"/)
})
