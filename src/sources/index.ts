import { freetv_sources } from "./freetv_source"
export * from "./epg_pw"
export * from "./iptv_org"
export * from "./yang_m3u"
export * from "./yuechan_live"
export * from "./fanmingming_live"
export * from "./qwerttvv_bj_iptv"
export * from "./joevess_iptv"
export * from "./cymz6_lives"
export * from "./utils"

import {
    epg_pw_sources,
    iptv_org_sources,
    iptv_org_stream_sources,
    yang_m3u_sources,
    yuechan_live_sources,
    fanmingming_live_sources,
    qwerttvv_bj_iptv_sources,
    joevess_iptv_sources,
    cymz6_lives_sources
} from "."

export const sources = [
    ...freetv_sources,
    ...fanmingming_live_sources,
    ...yuechan_live_sources,
    // 2026-12-22 禁用：cymz6/AutoIPTV-Hotel 上游长期不可用（抽样 0/10 可达）
    // ...cymz6_lives_sources,
    ...yang_m3u_sources,
    ...joevess_iptv_sources,
    ...iptv_org_sources,
    ...iptv_org_stream_sources,
    // 2026-12-22 禁用：epg.pw 全部指向 stream1.freetv.fun（Cloudflare 522 源站无响应，抽样 0/10 可达）
    // ...epg_pw_sources,
    ...qwerttvv_bj_iptv_sources,
]
