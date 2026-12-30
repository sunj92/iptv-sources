import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from "node:fs"
import { join } from "node:path"
import { createHash } from "node:crypto"
import {canonical,regional,groupedTxt} from "./regions.mjs"

const key = (name,url) => createHash("sha256").update(name+"\n"+url).digest("hex")

export function rank(text, rows, results, previous={}) {
    const lines=canonical(text)
    if (!rows.length || lines.length!==rows.length*2+1 || results.length!==rows.length)
        throw Error("Incomplete playlist or report")
    const channels=new Map(), state={}
    for (const [i,{name,url,route}] of rows.entries()) {
        const meta=lines[i*2+1], r=results[i]
        if (!meta.endsWith(","+name) || lines[i*2+2]!==url || r.name!==name || r.route!==route)
            throw Error("Route mismatch at "+i)
        const id=key(name,url), old=previous[id] || {}
        const failures=r.ok ? 0 : (old.failures||0)+1
        const recovering=r.ok && old.failures>0
        const height=Math.min(...r.samples.map(s=>s.height))
        const ratio=r.downloadRatio
        if (r.ok && (!Number.isFinite(height) || !Number.isFinite(ratio))) throw Error("Missing measurements")
        const quality=r.ok ? Math.min(2160,height)/36 + 40*(1-ratio) - (r.initialReason?10:0) : 0
        const score=old.score==null ? quality : 0.6*quality+0.4*old.score
        state[id]={name,failures,score,primary:false}
        const priority=r.ok ? (recovering?100:300)+score+(old.primary?5:0) : -failures
        if (!channels.has(name)) channels.set(name,[])
        channels.get(name).push({id,meta,url,priority,ok:r.ok,route,recovering,height,ratio})
    }
    const m=["#EXTM3U"], status=["频道,原线路,当前顺位,检测状态,连续失败次数,高度,下载耗时占比,域名"]
    for(const [name,items] of channels) {
        const live=items.some(x=>x.ok)
        // Keep the full channel available when all routes fail together.
        if (live) items.sort((a,b)=>b.priority-a.priority)
        else items.sort((a,b)=>Number(!!previous[b.id]?.primary)-Number(!!previous[a.id]?.primary))
        state[items[0].id].primary=true
        let order=0
        for(const x of items) {
            const hidden=live && state[x.id].failures>=2
            state[x.id].hidden=hidden
            const label=x.ok ? (x.recovering?"恢复":"通过") : (hidden?"暂停":"异常")
            status.push([name,x.route,hidden?"":++order,label,state[x.id].failures,
                Number.isFinite(x.height)?x.height:"",x.ratio?.toFixed(3)??"",new URL(x.url).hostname].join(","))
            if (!hidden) { m.push(x.meta,x.url) }
        }
    }
    return {state,csv:"\ufeff"+status.join("\r\n")+"\r\n",...regional(m.join("\n"),new Map(rows.map((r,i)=>[r.url,results[i]])))}
}

export function update(dir, base, rows, results) {
    mkdirSync(dir,{recursive:true})
    const read=f=>readFileSync(f,"utf8")
    const history=join(dir,"priority.json")
    const prev=existsSync(history)?JSON.parse(read(history)):{}
    const next=rank(read(base+".m3u"),rows,results,prev)
    if (!results.some(r=>r.ok)) return
    for (const [name,value] of [["status.csv",next.csv],["simple.txt",next.txt],["simple-groups.txt",groupedTxt(next.m3u)],["simple.m3u",next.m3u],["priority.json",JSON.stringify(next.state,null,2)]]) {
        const path=join(dir,name)
        writeFileSync(path+".tmp",value)
        renameSync(path+".tmp",path)
    }
}
