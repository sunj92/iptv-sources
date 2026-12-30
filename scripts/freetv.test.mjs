import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { freeTV } from "../src/sources/freetv.mjs"
import { canonical, groupedTxt } from "./regions.mjs"
import { expandRoutes } from "./routes.mjs"

const read = suffix => readFileSync("static/simple"+suffix,"utf8").replaceAll("\r","")
const list = read(".m3u")
test("FreeTV selects known channels, deduplicates and sorts CCTV numerically",()=>{
    const raw = ["CCTV-11 戏曲","CCTV-5+ 体育赛事","测试","CCTV-5 体育","CCTV-1 综合","东方卫视4K"]
        .map((n,i)=>"#EXTINF:-1,"+n+"\nhttps://example.org/"+i).join("\n")
    const rows = freeTV(raw+"\n"+raw,list)
    assert.deepEqual(rows.filter(x=>x.startsWith("https")).map(x=>x.at(-1)),["4","3","1","0","5"])
    assert.match(rows.at(-2),/地方卫视",东方卫视$/)
})
test("simple inputs match failover and grouped views",()=>{
    const rows = expandRoutes(read(".txt").trim().split("\n"))
    const lines = canonical(list)
    assert.equal(lines.length,2*rows.length+1)
    assert.equal(new Set(rows.map(r=>r.url)).size,rows.length)
    rows.forEach(({name,url},i)=>{
        assert.equal(lines[2*i+2],url)
        assert.ok(lines[2*i+1].endsWith(","+name))
    })
    assert.equal(groupedTxt(list),read("-groups.txt"))
})
