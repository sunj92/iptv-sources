import { update } from "./priority.mjs"
import { expandRoutes } from "./routes.mjs"
import { readFileSync, writeFileSync } from "node:fs"
import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import { setTimeout as delay } from "node:timers/promises"

const ff = process.env.FFMPEG || "ffmpeg"
if (spawnSync(ff, ["-version"]).status !== 0) throw Error("Set FFMPEG to ffmpeg executable")
const rows = expandRoutes(readFileSync(process.argv[2] || "static/simple.txt", "utf8").trim().split(/\r?\n/)
)
const report = process.argv[3] || "quality.json"

async function get(url, limit) {
    const start = Date.now()
    const r = await fetch(url, { signal: AbortSignal.timeout(22000), cache: "no-store" })
    if (!r.ok) throw Error("HTTP " + r.status)
    const chunks = []
    let size = 0
    for await (const chunk of r.body) {
        if ((size += chunk.length) > limit) throw Error("size limit")
        chunks.push(chunk)
    }
    return { url: r.url, data: Buffer.concat(chunks), ms: Date.now() - start }
}
async function playlist(url, depth = 0) {
    const r = await get(url, 1024 * 1024)
    const s = r.data.toString().trim()
    if (!s.startsWith("#EXTM3U")) throw Error("not HLS")
    if (/#EXT-X-(KEY|MAP|BYTERANGE|ENDLIST)/.test(s)) throw Error("unsupported or non-live HLS")
    const paths = s.split(/\r?\n/).map(x => x.trim()).filter(x => x && !x.startsWith("#"))
    if (!paths.length) throw Error("empty")
    if (s.includes("#EXT-X-STREAM-INF") && depth < 2) return playlist(new URL(paths[0], r.url), depth + 1)
    const time = Number([...s.matchAll(/#EXTINF:([\d.]+)/g)].at(-1)?.[1])
    if (!(time > 0 && time <= 30)) throw Error("invalid segment duration")
    return { seq: Number(s.match(/#EXT-X-MEDIA-SEQUENCE:(\d+)/)?.[1] || 0) + paths.length - 1,
        url: new URL(paths.at(-1), r.url), time }
}
async function sample(p) {
    const r = await get(p.url, 20 * 1024 * 1024)
    const out = spawnSync(ff, ["-hide_banner","-nostdin","-xerror","-protocol_whitelist","pipe",
        "-threads","2","-f","mpegts","-i","pipe:0","-map","0:v:0","-an","-f","null","-"],
        {input:r.data,timeout:18000,windowsHide:true})
    const log = out.stderr?.toString() || ""
    const m = log.match(/Video: (\w+).*?\b(\d{3,4})x(\d{3,4})\b/)
    const frames = Number([...log.matchAll(/frame=\s*(\d+)/g)].at(-1)?.[1])
    if (out.status !== 0 || !m || !(frames >= 10)) throw Error("decode failed")
    return { seq:p.seq, hash:createHash("sha256").update(r.data).digest("hex"),
        codec:m[1], width:+m[2], height:+m[3],frames, ms:r.ms, seconds:p.time,
        kbps:Math.round(r.data.length * 8 / p.time / 1000) }
}
async function check({name, url, route}) {
    const result = {name,route,ok:false,samples:[]}
    try {
        if (!/^https?:\/\//.test(url)) throw Error("invalid row")
        const first = await playlist(url)
        result.samples.push(await sample(first))
        await delay(1100 * first.time + 500)
        const next = await playlist(url)
        if (next.seq <= first.seq) throw Error("sequence stalled")
        result.samples.push(await sample(next))
        if (result.samples[0].hash === result.samples[1].hash) throw Error("repeated segment")
        const ms = result.samples.reduce((n, x) => n + x.ms, 0)
        const duration = result.samples.reduce((n, x) => n + x.seconds * 1000, 0)
        result.downloadRatio = ms / duration
        if (ms >= duration) throw Error("download too slow")
        result.ok = true
    } catch(e) { result.reason = e.message.split("?")[0] }
    console.log(result.name, route, result.reason || result.samples[1].height)
    return result
}
if (!rows.length) throw Error("empty playlist")
const results = []
let cursor = 0
await Promise.all(Array.from({length:5},async()=>{
    while (cursor < rows.length) {
        const i = cursor++
        results[i] = await check(rows[i])
    }
}))
// Recheck failures with less competition for bandwidth.
const retry = results.flatMap((x,i) => x.ok ? [] : [i])
cursor = 0
await Promise.all(Array.from({length:1},async()=>{
    while (cursor < retry.length) {
        const i = retry[cursor++]
        const initialReason = results[i].reason
        results[i] = { ...await check(rows[i]), initialReason }
    }
}))
const offline = [...new Set(rows.map(x => x.name))].filter(name => !results.some(x => x.name === name && x.ok))
const summary = { total: rows.length, passed: results.filter(x=>x.ok).length, retried: retry.length, offline }
console.log(summary)
writeFileSync(report, JSON.stringify({checkedAt:new Date(),summary,results},null,2))
if (process.argv[4]) update(process.argv[4],process.argv[2].replace(/\.txt$/,""),rows,results)
if (!results.some(x=>x.ok)) process.exitCode = 1
