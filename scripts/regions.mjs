import {groupRoutes} from "./routes.mjs"

const regions = [
    ["北京", /^(北京|BRTV|BTV)/i],
    ["上海", /^(上海|第一财经|五星体育|东方影视|纪实人文)/],
    ["浙江", /^(浙江|钱江都市|经济生活|民生休闲|之江纪录|杭州|湖州|嘉兴|金华|温州|舟山|龙游|嵊州|宁波|绍兴|衢州|丽水|台州)/],
    ["江苏", /^(江苏|南京|扬州|苏州|无锡|徐州|常州|镇江|南通|盐城|淮安|宿迁|泰州|连云港)/],
    ["广东", /^(广东|广州|深圳|梅州|汕尾|佛山|东莞|中山|珠海|汕头|惠州|潮州|江门|湛江|肇庆|揭阳|阳江|清远|茂名|韶关|河源|云浮)/],
    ["河北", /^(河北|石家庄)/], ["吉林", /^(吉林|四平|松原|白山|辽源|长春)/],
    ["福建", /^(福建|宁德|晋江|福州|德化)/], ["广西", /^(广西|南宁|凌云)/],
    ["青海", /^(青海|格尔木)/], ["宁夏", /^宁夏/], ["安徽", /^(安徽|广德|歙县)/],
    ["江西", /^(江西|南康|瑞金|玉山|信丰)/], ["四川", /^(四川|大竹)/], ["山西", /^(山西|汾西)/]
]
const main=regions.slice(0,5).map(([name])=>name)
const group=meta=>meta.match(/group-title="([^"]+)"/)?.[1]
const tag=(meta,g)=>meta.replace(/group-title="[^"]+"/,'group-title="'+g+'"')

export function resolution(result) {
    if (!result?.ok || result.samples.length<2) return 0
    const meets=(w,h)=>result.samples.every(s=>s.frames>=10 && s.width>=w && s.height>=h)
    return meets(3840,2160)?4:meets(2560,1440)?2:0
}

// The 4K view references existing routes. It never creates extra probes.
export function canonical(text) {
    const lines=text.trim().split(/\r?\n/), out=[lines[0]]
    for(let i=1;i<lines.length;i+=2) {
        if(group(lines[i])!=="4K") out.push(lines[i],lines[i+1])
    }
    return out
}

export function regional(text, measurements) {
    const lines=canonical(text)
    const buckets=new Map(["央视","地方卫视",...main].map(g=>[g,[]]))
    const uhd=[]
    for(let i=1;i<lines.length;i+=2) {
        const meta=lines[i],url=lines[i+1],name=meta.slice(meta.lastIndexOf(",")+1)
        let g=group(meta)
        const level=resolution(measurements.get(url))
        if(g && !["央视","地方卫视","其他"].includes(g)) {
            const province=regions.find(([region,re])=>region===g || re.test(name))?.[0]
            g=province || (["地方频道","高清频道"].includes(g)?"其他地方":g)
            if(!main.includes(g) && !level) continue
        }
        if(!buckets.has(g)) buckets.set(g,[])
        buckets.get(g).push([tag(meta,g),url,name])
        if(level===4 && g) uhd.push([tag(meta,"4K"),url,name])
    }
    const pairs=[...buckets.values()].flat()
    const txt=groupRoutes(pairs.map(([,url,n])=>n+","+url))
    const m3u=["#EXTM3U",...[...pairs,...uhd].flatMap(([meta,url])=>[meta,url])]
    return {m3u:m3u.join("\n")+"\n",txt:txt.length?txt.join("\n")+"\n":""}
}
export function groupedTxt(text) {
    const lines=text.trim().split(/\r?\n/), byGroup=new Map()
    for(let i=1;i<lines.length;i+=2) {
        const g=group(lines[i]) || "其他"
        if(!byGroup.has(g)) byGroup.set(g,[])
        byGroup.get(g).push(lines[i].split(",").at(-1)+","+lines[i+1])
    }
    return [...byGroup].flatMap(([g,rows])=>[g+",#genre#",...groupRoutes(rows)]).join("\n")+"\n"
}
