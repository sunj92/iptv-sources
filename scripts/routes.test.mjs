import {canonical} from "./regions.mjs"
import test from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {expandRoutes,groupRoutes} from "./routes.mjs"

test("group unique addresses in primary order", () => {
    const a = "台,http://a/live?q=1,2"
    const b = "台,https://b/live"
    const grouped = groupRoutes([a, b, a])
    assert.deepEqual(grouped, [a+"#https://b/live"])
    assert.deepEqual(expandRoutes(grouped).map(x=>x.route), [1,2])
})

test("simple formats agree on every name and route", () => {
    const lines = ext => readFileSync(new URL("../static/simple."+ext,import.meta.url),"utf8").trim().split(/\r?\n/)
    const m = canonical(lines("m3u").join("\n"))
    const flat = expandRoutes(lines("txt"))
    assert.equal(m.length, 1+2*flat.length)
    flat.forEach(({name,url},i)=>{
        assert.equal(m[2*i+1].split(",").at(-1),name)
        assert.equal(m[2*i+2],url)
    })
})
