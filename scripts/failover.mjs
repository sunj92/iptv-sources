import http from 'node:http'
import { readFileSync } from 'node:fs'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'

// Only read curated files. No arbitrary upstream URLs are accepted from HTTP clients.
export function parse(text) {
    const channels = new Map()
    let meta
    for (const line of text.trim().split(/\r?\n/)) {
        if (line.startsWith('#EXTINF:')) meta = line
        if (!meta || !/^https?:\/\//.test(line)) continue
        const name = meta.slice(meta.lastIndexOf(',') + 1)
        const id=meta.includes('group-title="4K"') ? "4K:"+name : name
        if (!channels.has(id)) channels.set(id, {meta, name, urls:[]})
        const urls = channels.get(id).urls
        if (!urls.includes(line)) urls.push(line)
        meta = null
    }
    return [...channels.values()]
}

async function load(url, signal, limit) {
    const res = await fetch(url, {signal:AbortSignal.any([signal, AbortSignal.timeout(8500)]),cache:'no-store'})
    if (!res.ok) { await res.body?.cancel(); throw Error('HTTP ' + res.status) }
    const chunks = []
    let count = 0
    for await (const data of res.body) {
        if ((count += data.length) > limit) throw Error('oversized')
        chunks.push(data)
    }
    return {base:res.url, data:Buffer.concat(chunks)}
}

async function media(url, signal, depth=0) {
    const {data,base} = await load(url,signal,1024*1024)
    const text = data.toString().trim()
    if (!text.startsWith('#EXTM3U') || /#EXT-X-(KEY|MAP|BYTERANGE|ENDLIST)/.test(text)) throw Error('not clear live TS')
    const paths = text.split(/\r?\n/).filter(s=>s && !s.startsWith('#')).map(s=>new URL(s,base))
    if (!paths.length) throw Error('empty playlist')
    if (text.includes('#EXT-X-STREAM-INF') && depth<2) return media(paths[0],signal,depth+1)
    const seq = Number(text.match(/#EXT-X-MEDIA-SEQUENCE:(\d+)/)?.[1])
    const duration = Number(text.match(/#EXTINF:([\d.]+)/)?.[1])
    if (!Number.isSafeInteger(seq) || !(duration>0 && duration<=30)) throw Error('invalid playlist')
    return {seq, duration, paths}
}

export async function relay(urls, signal, write, notify=()=>{}) {
    let failures = 0
    for (let i=0; !signal.aborted && failures<urls.length; i=(i+1)%urls.length) {
        let next, updated=Date.now()
        try {
            while (!signal.aborted) {
                const {paths,seq,duration} = await media(urls[i],signal)
                next = Math.max(seq,next ?? seq+paths.length-1)
                if (next >= seq+paths.length) {
                    if (Date.now()-updated > Math.max(8000,duration*2200)) throw Error('sequence stalled')
                    await sleep(Math.min(2000,duration*400),null,{signal})
                    continue
                }
                while (next < seq+paths.length && !signal.aborted) {
                    const {data}=await load(paths[next-seq],signal,24*1024*1024)
                    if (data.length<188*3 || data[0]!==71 || data[188]!==71 || data[376]!==71) throw Error('invalid TS')
                    await write(data)
                    next++
                    updated=Date.now()
                    failures=0
                }
            }
        } catch (err) {
            if (signal.aborted) return
            failures++
            notify(i,err.message)
        }
    }
}

// Only reorder addresses already present in the trusted catalog.
export function currentUrls(channel, rankedPath) {
    if (rankedPath) {
        try {
            const item=parse(readFileSync(rankedPath,"utf8")).find(c=>c.name===channel.name && c.meta.includes('group-title="4K"')===!!channel.meta?.includes('group-title="4K"'))
            if (!item && channel.meta?.includes('group-title=')) return []
            if (item?.urls.length && item.urls.every(u=>channel.urls.includes(u))) return item.urls
        } catch (err) {
            if (err.code!=="ENOENT") console.warn("Cannot read priority list",err.message)
        }
    }
    return channel.urls
}

export function serve(channels, port=18767, rankedPath) {
    const server=http.createServer(async(req,res)=>{
        const port=server.address().port
        const root='http://127.0.0.1:'+port
        if (req.headers.host !== '127.0.0.1:'+port || !['GET','HEAD'].includes(req.method)) return res.writeHead(403).end()
        if (req.url==='/simple.m3u') {
            res.writeHead(200,{'Content-Type':'audio/x-mpegurl; charset=utf-8','Cache-Control':'no-store'})
            let visible
            if (rankedPath) {
                try { visible=new Set(parse(readFileSync(rankedPath,"utf8")).map(c=>c.meta)) }
                catch (err) { if(err.code!=="ENOENT") console.warn(err.message) }
            }
            const entries=channels.flatMap((c,i)=>visible && !visible.has(c.meta)?[]:[c.meta,root+'/'+i+'.ts'])
            return res.end(['#EXTM3U',...entries,''].join('\n'))
        }
        const ch=channels[req.url.match(/^\/(\d+)\.ts$/)?.[1]]
        if (!ch) return res.writeHead(404).end()
        res.setHeader('Content-Type','video/mp2t')
        if (req.method==='HEAD') return res.end()
        const control=new AbortController()
        res.on('close',()=>control.abort())
        res.on('error',()=>control.abort())
        await relay(currentUrls(ch,rankedPath),control.signal,async data=>{
            if (!res.write(data)) await once(res,'drain',{signal:control.signal})
        },(i,why)=>console.log(ch.name, '线路',i+1,why))
        if (!res.headersSent) res.writeHead(503)
        res.end()
    })
    return server.listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/simple.m3u',channels.length,'channels'))
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
    serve(parse(readFileSync(process.argv[2] || 'STV-multi.m3u','utf8')),18767,process.argv[3])
