export function freeTV(raw, selected) {
    const names = new Map()
    for (const line of selected.split(/\r?\n/)) {
        const m = line.match(/^#EXTINF:.*group-title="([^"]+)".*,([^,]+)$/)
        if (m && m[1] !== "4K") names.set(m[2], m[1])
    }
    // Collect new routes, even for numbered CCTV channels missing from simple.
    const feeds = new Map(), seen = new Set()
    let name = ""
    for (const line of raw.trim().split(/\r?\n/).map(s => s.trim())) {
        if (line.startsWith("#EXTINF:")) {
            name = line.split(",").at(-1).trim().replace(/4K$/i, "")
            if (name === "浙江钱江都市") name = "钱江都市"
            continue
        }
        if (!line || line.startsWith("#")) continue
        const n = name
        name = ""
        const url = line.replace(/^http:\/\/shangyan-livod-cdn\.cmsrict\.com\//, "https://shangyan-livod-cdn.cmsrict.com/")
        if (!/^https?:\/\/[^\s#]+$/.test(url) || !URL.canParse(url) || seen.has(url)) continue
        if (n === "CCTV-16 奥林匹克") names.set(n, "央视")
        if (!names.has(n)) continue
        seen.add(url)
        if (!feeds.has(n)) feeds.set(n, [])
        feeds.get(n).push(url)
    }
    const number = n => /^CCTV-\d/.test(n) ? parseInt(n.slice(5)) + (n.includes("+") ? 0.5 : 0) : 99
    const out = ["#EXTM3U"]
    for (const [n,g] of [...names].sort(([a],[b]) => number(a)-number(b))) {
        for (const url of feeds.get(n) || []) {
            out.push('#EXTINF:-1 tvg-id="'+n+'" tvg-name="'+n+'" group-title="'+g+'",'+n, url)
        }
    }
    return out
}
