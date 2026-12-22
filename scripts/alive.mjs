#!/usr/bin/env node
/**
 * 轻量直播源可用性探测脚本（零依赖，Node 18+）
 *
 * 读取输出目录（默认 ./m3u）下的所有 *.m3u 订阅，逐条探测直播地址：
 *   - 2xx / 3xx（含 302 跳转）且不是 HTML 错误页 => 可用
 *   - 401 / 403 / 407 / 451 => blocked（被防盗链/区域限制，无法确认可用，不计入 alive）
 *   - 其他状态码 / 超时 / 网络错误 / 2xx HTML 页 => 不可用
 *   - rtp/udp/rtmp/srt 等非 http(s) 协议、内网/回环地址 => 跳过（云端无法探测）
 *
 * 输出：
 *   <dir>/<name>_alive.m3u       —— 每个源过滤后的 M3U（保留 EXTINF / EXTVLCOPT 行）
 *   <dir>/txt/<name>_alive.txt   —— 对应 TXT 格式（与项目 m3u2txt 一致）
 *   <dir>/alive.m3u, txt/alive.txt —— 所有源可用频道合并去重（按国内源优先排序）
 *   <dir>/alive_stats.json       —— 统计明细
 *
 * 用法：
 *   node scripts/alive.mjs [--dir m3u] [--out <dir>] [--concurrency 96]
 *                          [--host-concurrency 8] [--timeout 6000]
 *                          [--retries 1] [--only a,b] [--no-merge] [--silent]
 */

import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, "..")

const DEFAULT_UA =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"

// 合并 alive.m3u 时的文件优先级（国内/移动友好源在前，其余按字母序）
const MERGE_PRIORITY = [
    "fmml_itv",
    "y_g",
    "fmml_index",
    "fmml_ipv6",
    "o_s_cn",
    "o_s_cn_112114",
    "o_s_cn_cctv",
    "o_s_cn_cgtn",
    "o_cn",
    "o_all",
    "q_bj_iptv_unicom",
    "q_bj_iptv_mobile",
    "q_bj_iptv_unicom_m",
    "q_bj_iptv_mobile_m",
    "ycl_iptv",
    "j_iptv",
    "j_home",
]

/* ------------------------------ 参数解析 ------------------------------ */

const argv = process.argv.slice(2)
const arg = (name, def) => {
    const i = argv.indexOf(`--${name}`)
    if (i === -1) return def
    const v = argv[i + 1]
    if (v === undefined || v.startsWith("--")) return true
    return v
}

const DIR = path.resolve(ROOT, String(arg("dir", "m3u")))
const OUT = path.resolve(ROOT, String(arg("out", DIR)))
const CONCURRENCY = Math.max(1, parseInt(arg("concurrency", "96"), 10) || 96)
const TIMEOUT = Math.max(500, parseInt(arg("timeout", "6000"), 10) || 6000)
const RETRIES = Math.max(0, parseInt(arg("retries", "1"), 10) || 0)
const HOST_CONCURRENCY = Math.max(
    1,
    parseInt(arg("host-concurrency", "8"), 10) || 8
) // 单主机最大并发，避免同一 CDN 被瞬间打满
const ONLY = String(arg("only", ""))
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
const NO_MERGE = argv.includes("--no-merge")
const SILENT = argv.includes("--silent")

const log = (...a) => {
    if (!SILENT) console.log(...a)
}

/* ------------------------------ 工具函数 ------------------------------ */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const isPrivateHost = (host) => {
    host = host.replace(/^\[|\]$/g, "").toLowerCase()
    if (!host) return true
    if (host === "localhost" || host === "::1" || host === "0.0.0.0") return true
    if (host.endsWith(".local") || host.endsWith(".lan") || host.endsWith(".internal")) return true
    if (host.includes(":")) {
        // IPv6：回环 / 链路本地 / ULA
        return host.startsWith("fe80:") || host.startsWith("fc") || host.startsWith("fd")
    }
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
    if (m) {
        const a = Number(m[1])
        const b = Number(m[2])
        if (a === 10 || a === 127 || a === 0) return true
        if (a === 192 && b === 168) return true
        if (a === 172 && b >= 16 && b <= 31) return true
        if (a === 169 && b === 254) return true
        if (a === 100 && b >= 64 && b <= 127) return true // CGNAT
    }
    return false
}

const cleanHeaderValue = (v) =>
    String(v || "")
        .trim()
        .replace(/^#EXTVLCOPT:[^=]+=/i, "")
        .trim()

// 解析 M3U 为条目列表：兼容 "EXTINF + URL" 以及 "EXTINF + EXTVLCOPT* + URL"
const parseM3U = (text) => {
    const lines = text.replace(/^\uFEFF/, "").replace(/\r/g, "").split("\n")
    let header = ""
    const entries = []
    let cur = null

    for (const raw of lines) {
        const line = raw.trim()
        if (!line) continue
        if (line.startsWith("#EXTM3U")) {
            if (!header) header = line
            continue
        }
        if (line.startsWith("#EXTINF")) {
            cur = { extinf: line, opts: [], url: "" }
            continue
        }
        if (line.startsWith("#EXTVLCOPT:")) {
            if (cur && !cur.url) cur.opts.push(line)
            continue
        }
        if (line.startsWith("#")) {
            // 其他注释/指令（如 #EXTGRP、#EXTVLCOPT 以外的标签）
            if (cur && !cur.url) cur.opts.push(line)
            continue
        }
        // URL 行
        if (!cur) cur = { extinf: "#EXTINF:-1,", opts: [], url: "" }
        if (!cur.url) {
            cur.url = line
            entries.push(cur)
            cur = null
        }
    }

    return { header: header || "#EXTM3U", entries: entries.filter((e) => !!e.url) }
}

// 从条目里提取请求头（EXTVLCOPT 行 + EXTINF 内联属性）
const getEntryHeaders = (entry) => {
    const out = { userAgent: "", referrer: "", origin: "" }
    for (const opt of entry.opts) {
        let m = /^#EXTVLCOPT:http-user-agent=(.*)$/i.exec(opt)
        if (m) out.userAgent = cleanHeaderValue(m[1])
        m = /^#EXTVLCOPT:http-referrer=(.*)$/i.exec(opt)
        if (m) out.referrer = cleanHeaderValue(m[1])
        m = /^#EXTVLCOPT:http-origin=(.*)$/i.exec(opt)
        if (m) out.origin = cleanHeaderValue(m[1])
    }
    const inlineUA = /(?:^|\s)http-user-agent="([^"]*)"/i.exec(entry.extinf)
    if (inlineUA && !out.userAgent) out.userAgent = cleanHeaderValue(inlineUA[1])
    const inlineRef = /(?:^|\s)http-referrer="([^"]*)"/i.exec(entry.extinf)
    if (inlineRef && !out.referrer) out.referrer = cleanHeaderValue(inlineRef[1])
    const inlineOrigin = /(?:^|\s)http-origin="([^"]*)"/i.exec(entry.extinf)
    if (inlineOrigin && !out.origin) out.origin = cleanHeaderValue(inlineOrigin[1])
    return out
}

// 与 src/utils/m3u2txt.ts 保持一致的 TXT 输出
const m3u2txt = (entries) => {
    const groups = new Map()
    const groupRe = /group-title="([^"]*)"/
    const nameRe = /\#EXTINF:-1([^,]*),(.*)/
    for (const e of entries) {
        const m = nameRe.exec(e.extinf)
        const head = m ? m[1].trim() : ""
        const name = m ? m[2].trim() : "Undefined"
        const g = groupRe.exec(head)
        const key = g ? g[1].trim() : "Undefined"
        const line = `${name.replace(/\s+/g, "_")},${e.url}\n`
        groups.set(key, (groups.get(key) || "") + line)
    }
    let txt = ""
    for (const [k, v] of groups) txt += `${k},#genre#\n${v}`
    return txt.trimEnd() + "\n"
}

const entryToM3U = (e) => [e.extinf, ...e.opts, e.url].join("\n")

/* ------------------------------ 单个探测 ------------------------------ */

const probe = async (url, headers, timeout, retries) => {
    const h = {
        "User-Agent": headers.userAgent || DEFAULT_UA,
        Accept: "*/*",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        // 拿到响应头即断开（cancel body），不下载媒体流
    }
    if (headers.referrer) h["Referer"] = headers.referrer
    if (headers.origin) h["Origin"] = headers.origin

    let lastErr = ""
    for (let attempt = 0; attempt <= retries; attempt++) {
        const ctrl = new AbortController()
        const timer = setTimeout(() => ctrl.abort(), timeout)
        try {
            const res = await fetch(url, {
                method: "GET",
                headers: h,
                redirect: "manual",
                signal: ctrl.signal,
            })
            const status = res.status
            const ct = (res.headers.get("content-type") || "").toLowerCase()
            // 不读取 body，直接丢弃连接
            try {
                await res.body?.cancel()
            } catch {}
            clearTimeout(timer)

            if (status >= 200 && status < 300) {
                // 2xx 但返回 HTML 页面：多半是错误页/停放页，不算可用
                if (ct.includes("text/html")) {
                    return { ok: false, cat: "html", status }
                }
                return { ok: true, cat: "alive", status }
            }
            if (status >= 300 && status < 400) {
                return { ok: true, cat: "alive", status }
            }
            if (status === 401 || status === 403 || status === 407 || status === 451) {
                return { ok: false, cat: "blocked", status }
            }
            // 其余状态码（404/410/5xx 等）不重试
            return { ok: false, cat: "dead", status }
        } catch (err) {
            clearTimeout(timer)
            const isTimeout =
                err?.name === "AbortError" || err?.name === "TimeoutError"
            lastErr = isTimeout
                ? "timeout"
                : err?.cause?.code || err?.code || err?.message || "error"
            // 超时通常意味着主机不可达，不再重试；只对连接重置等瞬时网络错误重试
            if (attempt < retries && !isTimeout) {
                await sleep(200)
                continue
            }
            break
        }
    }
    return { ok: false, cat: "dead", status: 0, error: lastErr }
}

/* ------------------------------ 主流程 ------------------------------ */

const main = async () => {
    if (!fs.existsSync(DIR)) {
        console.error(`[alive] 目录不存在: ${DIR}`)
        process.exit(1)
    }

    let files = fs
        .readdirSync(DIR)
        .filter((f) => f.endsWith(".m3u") && !f.endsWith("_alive.m3u"))
        .map((f) => f.replace(/\.m3u$/, ""))
        .filter((name) => name !== "alive")
        .filter((name) => (ONLY.length ? ONLY.includes(name) : true))
        .sort()

    const parsed = new Map()
    for (const name of files) {
        const text = fs.readFileSync(path.join(DIR, `${name}.m3u`), "utf-8")
        const p = parseM3U(text)
        if (p.entries.length === 0) {
            log(`[alive] skip ${name}: 0 entries`)
            continue
        }
        parsed.set(name, p)
    }

    // 全局任务表（同一 URL + 同一请求头只探测一次）
    const tasks = new Map() // key -> { url, headers }
    const stats = {} // name -> { total, url key list with cat }
    let totalEntries = 0
    let skippedEntries = 0

    for (const [name, p] of parsed) {
        const list = []
        for (const e of p.entries) {
            totalEntries++
            let u
            try {
                u = new URL(e.url)
            } catch {
                list.push({ cat: "skipped", reason: "invalid" })
                skippedEntries++
                continue
            }
            if (u.protocol !== "http:" && u.protocol !== "https:") {
                list.push({ cat: "skipped", reason: "scheme" })
                skippedEntries++
                continue
            }
            if (isPrivateHost(u.hostname)) {
                list.push({ cat: "skipped", reason: "private" })
                skippedEntries++
                continue
            }
            const hd = getEntryHeaders(e)
            const key = `${e.url}|${hd.userAgent}|${hd.referrer}|${hd.origin}`
            if (!tasks.has(key))
                tasks.set(key, {
                    url: e.url,
                    headers: hd,
                    host: u.hostname.toLowerCase(),
                })
            list.push({ cat: "pending", key })
        }
        stats[name] = list
    }

    const orderedTasks = [...tasks.entries()]
    log(
        `[alive] ${parsed.size} 个源 / ${totalEntries} 条频道 / ${orderedTasks.length} 个唯一地址待探测` +
            `（跳过 ${skippedEntries} 条：非 http 或内网地址）`
    )
    log(
        `[alive] 并发=${CONCURRENCY}(单主机≤${HOST_CONCURRENCY}) 超时=${TIMEOUT}ms 重试=${RETRIES}`
    )

    const started = Date.now()
    const results = new Map() // key -> { ok, cat, status, error? }
    let done = 0
    let aliveCount = 0
    const total = orderedTasks.length

    // 单主机并发信号量
    const hostActive = new Map()
    const hostWaiters = new Map()
    const acquireHost = async (host) => {
        while ((hostActive.get(host) || 0) >= HOST_CONCURRENCY) {
            await new Promise((resolve) => {
                const arr = hostWaiters.get(host) || []
                arr.push(resolve)
                hostWaiters.set(host, arr)
            })
        }
        hostActive.set(host, (hostActive.get(host) || 0) + 1)
    }
    const releaseHost = (host) => {
        hostActive.set(host, Math.max(0, (hostActive.get(host) || 1) - 1))
        const arr = hostWaiters.get(host)
        if (arr && arr.length) arr.shift()()
    }

    let nextIdx = 0
    const worker = async () => {
        while (true) {
            const i = nextIdx++
            if (i >= total) return
            const [key, t] = orderedTasks[i]
            await acquireHost(t.host)
            let r
            try {
                r = await probe(t.url, t.headers, TIMEOUT, RETRIES)
            } finally {
                releaseHost(t.host)
            }
            results.set(key, r)
            done++
            if (r.ok) aliveCount++
            if (done % 500 === 0 || done === total) {
                const sec = ((Date.now() - started) / 1000).toFixed(0)
                log(
                    `[alive] 进度 ${done}/${total} (${((done / total) * 100).toFixed(
                        1
                    )}%) 可用=${aliveCount} 用时=${sec}s`
                )
            }
        }
    }

    await Promise.all(
        Array.from({ length: Math.min(CONCURRENCY, total) }, () => worker())
    )

    // 二次复测：对非 o_all 源里“网络错误/超时”的失败地址再试一次，收敛偶发抖动
    const retryKeys = new Set()
    for (const [name, list] of Object.entries(stats)) {
        if (name === "o_all") continue
        for (const rec of list) {
            if (rec.cat !== "pending") continue
            const r = results.get(rec.key)
            if (r && !r.ok && r.cat === "dead" && r.status === 0)
                retryKeys.add(rec.key)
        }
    }
    let recovered = 0
    if (retryKeys.size > 0) {
        const retryTasks = [...retryKeys].map((k) => [k, tasks.get(k)])
        let ridx = 0
        const retryWorker = async () => {
            while (true) {
                const i = ridx++
                if (i >= retryTasks.length) return
                const [key, t] = retryTasks[i]
                await acquireHost(t.host)
                let r
                try {
                    r = await probe(t.url, t.headers, TIMEOUT, 0)
                } finally {
                    releaseHost(t.host)
                }
                if (r.ok) {
                    results.set(key, r)
                    recovered++
                }
            }
        }
        await Promise.all(
            Array.from({ length: Math.min(48, retryTasks.length) }, () =>
                retryWorker()
            )
        )
        log(
            `[alive] 二次复测 ${retryKeys.size} 个网络失败地址，恢复可用 ${recovered} 个`
        )
    }

    /* ---------------- 汇总与写出 ---------------- */

    const reportSources = {}
    let aliveEntriesTotal = 0
    const mergedEntries = []
    const mergedSeen = new Set()

    const mergeOrder = [
        ...MERGE_PRIORITY.filter((n) => parsed.has(n)),
        ...files.filter((n) => parsed.has(n) && !MERGE_PRIORITY.includes(n)),
    ]

    fs.mkdirSync(OUT, { recursive: true })
    const txtDir = path.join(OUT, "txt")
    fs.mkdirSync(txtDir, { recursive: true })

    for (const name of files) {
        const p = parsed.get(name)
        if (!p) continue
        const list = stats[name]
        const alive = []
        const s = {
            total: 0,
            alive: 0,
            blocked: 0,
            html: 0,
            dead: 0,
            skipped: 0,
            skipped_scheme: 0,
            skipped_private: 0,
            skipped_invalid: 0,
        }
        // 按原始条目顺序重建
        const entryKeys = list
        const deadDetail = {}
        for (let i = 0; i < p.entries.length; i++) {
            const e = p.entries[i]
            const rec = entryKeys[i]
            s.total++
            if (rec.cat === "skipped") {
                s.skipped++
                if (rec.reason === "scheme") s.skipped_scheme++
                else if (rec.reason === "private") s.skipped_private++
                else s.skipped_invalid++
                continue
            }
            const r = results.get(rec.key)
            if (!r) continue
            if (r.ok) {
                s.alive++
                alive.push(e)
            } else if (r.cat === "blocked") s.blocked++
            else if (r.cat === "html") s.html++
            else {
                s.dead++
                const code = r.status ? String(r.status) : r.error || "error"
                deadDetail[code] = (deadDetail[code] || 0) + 1
            }
        }
        if (Object.keys(deadDetail).length > 0) s.dead_detail = deadDetail
        aliveEntriesTotal += alive.length
        reportSources[name] = s

        const header = p.header.startsWith("#EXTM3U") ? p.header : "#EXTM3U"
        fs.writeFileSync(
            path.join(OUT, `${name}_alive.m3u`),
            `${[header, ...alive.map(entryToM3U)].join("\n")}\n`
        )
        fs.writeFileSync(
            path.join(txtDir, `${name}_alive.txt`),
            alive.length ? m3u2txt(alive) : ""
        )
    }

    // 全量合并（去重按 URL，优先级见 MERGE_PRIORITY）
    if (!NO_MERGE) {
        for (const name of mergeOrder) {
            const p = parsed.get(name)
            const list = stats[name]
            for (let i = 0; i < p.entries.length; i++) {
                const rec = list[i]
                if (rec.cat !== "pending") continue
                const r = results.get(rec.key)
                if (!r?.ok) continue
                const e = p.entries[i]
                if (mergedSeen.has(e.url)) continue
                mergedSeen.add(e.url)
                mergedEntries.push(e)
            }
        }
        fs.writeFileSync(
            path.join(OUT, "alive.m3u"),
            `${["#EXTM3U", ...mergedEntries.map(entryToM3U)].join("\n")}\n`
        )
        fs.writeFileSync(
            path.join(txtDir, "alive.txt"),
            mergedEntries.length ? m3u2txt(mergedEntries) : ""
        )
    }

    const elapsed = ((Date.now() - started) / 1000).toFixed(1)
    const allAlive = [...results.values()].filter((r) => r.ok).length
    const allBlocked = [...results.values()].filter((r) => r.cat === "blocked").length
    const summary = {
        generated_at: new Date().toISOString(),
        elapsed_s: Number(elapsed),
        concurrency: CONCURRENCY,
        timeout_ms: TIMEOUT,
        retries: RETRIES,
        files: Object.keys(reportSources).length,
        entries: totalEntries,
        unique_urls: total,
        unique_alive: allAlive,
        unique_blocked: allBlocked,
        unique_dead: total - allAlive - allBlocked,
        recovered_in_retry: recovered,
        alive_entries: aliveEntriesTotal,
        merged_alive: NO_MERGE ? null : mergedEntries.length,
        sources: reportSources,
    }
    fs.writeFileSync(
        path.join(OUT, "alive_stats.json"),
        JSON.stringify(summary, null, 2)
    )

    log("")
    log("[alive] ===== 各源结果 =====")
    for (const name of files) {
        const s = reportSources[name]
        if (!s) continue
        log(
            `[alive] ${name.padEnd(22)} total=${String(s.total).padStart(5)} alive=${String(
                s.alive
            ).padStart(5)} blocked=${String(s.blocked).padStart(4)} dead=${String(
                s.dead
            ).padStart(5)} html=${String(s.html).padStart(3)} skipped=${s.skipped}`
        )
    }
    log(
        `[alive] 完成，用时 ${elapsed}s；唯一地址可用 ${allAlive}/${total}，` +
            `合并 alive.m3u ${NO_MERGE ? "-" : mergedEntries.length} 条`
    )

    // 安全闸门：一个可用地址都没探测到，多半是运行环境网络异常，直接失败，避免覆盖旧产物
    if (allAlive === 0) {
        console.error("[alive] 没有任何可用地址，判定为探测环境异常，退出且不发布")
        process.exit(1)
    }

    // 显式退出：探测阶段的大量 keep-alive 连接会让 Node 进程继续驻留，导致 CI 步骤空等
    process.exit(0)
}

main().catch((e) => {
    console.error(e)
    process.exit(1)
})
