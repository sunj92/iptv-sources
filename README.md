# iptv-sources

Autoupdate iptv sources

GitHub: [HerbertHe/iptv-sources](https://github.com/HerbertHe/iptv-sources)

Sources are from:

- [iptv.org](https://github.com/iptv-org/iptv)
- [YueChan/Live](https://github.com/YueChan/Live)
- [YanG-1989/m3u](https://github.com/YanG-1989/m3u)
- [fanmingming/live](https://github.com/fanmingming/live)
- [qwerttvv/Beijing-IPTV](https://github.com/qwerttvv/Beijing-IPTV)
- [joevess/IPTV](https://github.com/joevess/IPTV)

> 已禁用上游不可用源：`epg.pw`（freetv.fun 源站 522）、`cymz6/AutoIPTV-Hotel`，可随时在 `src/sources/index.ts` 恢复。

EPG Sources are from:

- [fanmingming/live](https://github.com/fanmingming/live)
- [112114.xyz](https://diyp1.112114.xyz)
- [epg.51zmt.top:8000](http://epg.51zmt.top:8000/)

## Matrix

You can also use the services provided by Mirror Sites Matrix! See <https://m3u.ibert.me> for more.

| HTTP Protocol | URL | Auto-update Frequence | Latest Updated | IDC | Provider |
| ------------- | --- | --------------------- | --- | --- | -------- |
| https | <https://iptv.b2og.com> | per 2h | Get Updated Failed: **Forbidden** | 腾讯云 | [GrandDuke1106](https://github.com/GrandDuke1106) |
| https | <https://iptv.helima.net> | per 2.5h | Get Updated Failed: **TypeError: fetch failed** | Oracle | [DobySAMA](https://github.com/DobySAMA) |
| https | <https://m3u.002397.xyz> | per 2h | Get Updated Failed: **<none>** | CloudFlare Tunnel | [Eternal-Future](https://github.com/Eternal-Future) |
| https | <https://iptv.002397.xyz> | per 2h | Get Updated Failed: **<none>** | Amazon | [Eternal-Future](https://github.com/Eternal-Future) |

## Channel

| channel | url | list | count | isRollback |
| ------- | --- | ---- | ----- | ---------- |
| FreeTV 视界通 | [freetv.m3u](/freetv.m3u) <br> [freetv.txt](/txt/freetv.txt) | [List for FreeTV 视界通](/list/freetv.list) | 190 | - |
| fanmingming/live ipv6 | [fmml_ipv6.m3u](/fmml_ipv6.m3u) <br> [fmml_ipv6.txt](/txt/fmml_ipv6.txt) | [List for fanmingming/live ipv6](/list/fmml_ipv6.list) | 82 | - |
| fanmingming/live itv | [fmml_itv.m3u](/fmml_itv.m3u) <br> [fmml_itv.txt](/txt/fmml_itv.txt) | [List for fanmingming/live itv](/list/fmml_itv.list) | 189 | - |
| fanmingming/live index | [fmml_index.m3u](/fmml_index.m3u) <br> [fmml_index.txt](/txt/fmml_index.txt) | [List for fanmingming/live index](/list/fmml_index.list) | 94 | - |
| YueChan-Live IPTV | [ycl_iptv.m3u](/ycl_iptv.m3u) <br> [ycl_iptv.txt](/txt/ycl_iptv.txt) | [List for YueChan-Live IPTV](/list/ycl_iptv.list) | 160 | - |
| YanG-1989 Gather | [y_g.m3u](/y_g.m3u) <br> [y_g.txt](/txt/y_g.txt) | [List for YanG-1989 Gather](/list/y_g.list) | 123 | - |
| joevess/IPTV home | [j_home.m3u](/j_home.m3u) <br> [j_home.txt](/txt/j_home.txt) | [List for joevess/IPTV home](/list/j_home.list) | 0 | - |
| joevess/IPTV iptv | [j_iptv.m3u](/j_iptv.m3u) <br> [j_iptv.txt](/txt/j_iptv.txt) | [List for joevess/IPTV iptv](/list/j_iptv.list) | 0 | - |
| iptv.org All | [o_all.m3u](/o_all.m3u) <br> [o_all.txt](/txt/o_all.txt) | [List for iptv.org All](/list/o_all.list) | 10145 | - |
| iptv.org China | [o_cn.m3u](/o_cn.m3u) <br> [o_cn.txt](/txt/o_cn.txt) | [List for iptv.org China](/list/o_cn.list) | 166 | - |
| iptv.org stream China | [o_s_cn.m3u](/o_s_cn.m3u) <br> [o_s_cn.txt](/txt/o_s_cn.txt) | [List for iptv.org stream China](/list/o_s_cn.list) | 362 | - |
| iptv.org stream China 112114 | [o_s_cn_112114.m3u](/o_s_cn_112114.m3u) <br> [o_s_cn_112114.txt](/txt/o_s_cn_112114.txt) | [List for iptv.org stream China 112114](/list/o_s_cn_112114.list) | 16 | - |
| iptv.org stream China CCTV | [o_s_cn_cctv.m3u](/o_s_cn_cctv.m3u) <br> [o_s_cn_cctv.txt](/txt/o_s_cn_cctv.txt) | [List for iptv.org stream China CCTV](/list/o_s_cn_cctv.list) | 14 | - |
| iptv.org stream China CGTN | [o_s_cn_cgtn.m3u](/o_s_cn_cgtn.m3u) <br> [o_s_cn_cgtn.txt](/txt/o_s_cn_cgtn.txt) | [List for iptv.org stream China CGTN](/list/o_s_cn_cgtn.list) | 12 | - |
| qwerttvv/Beijing-IPTV IPTV Unicom | [q_bj_iptv_unicom.m3u](/q_bj_iptv_unicom.m3u) <br> [q_bj_iptv_unicom.txt](/txt/q_bj_iptv_unicom.txt) | [List for qwerttvv/Beijing-IPTV IPTV Unicom](/list/q_bj_iptv_unicom.list) | 135 | - |
| qwerttvv/Beijing-IPTV IPTV Unicom Multicast | [q_bj_iptv_unicom_m.m3u](/q_bj_iptv_unicom_m.m3u) <br> [q_bj_iptv_unicom_m.txt](/txt/q_bj_iptv_unicom_m.txt) | [List for qwerttvv/Beijing-IPTV IPTV Unicom Multicast](/list/q_bj_iptv_unicom_m.list) | 135 | - |
| qwerttvv/Beijing-IPTV IPTV Mobile | [q_bj_iptv_mobile.m3u](/q_bj_iptv_mobile.m3u) <br> [q_bj_iptv_mobile.txt](/txt/q_bj_iptv_mobile.txt) | [List for qwerttvv/Beijing-IPTV IPTV Mobile](/list/q_bj_iptv_mobile.list) | 135 | - |
| qwerttvv/Beijing-IPTV IPTV Mobile Multicast | [q_bj_iptv_mobile_m.m3u](/q_bj_iptv_mobile_m.m3u) <br> [q_bj_iptv_mobile_m.txt](/txt/q_bj_iptv_mobile_m.txt) | [List for qwerttvv/Beijing-IPTV IPTV Mobile Multicast](/list/q_bj_iptv_mobile_m.list) | 135 | - |

## Alive Check

每次构建完成后，`scripts/alive.mjs` 会对各订阅内的直播地址做一次轻量连通性探测（HTTP 2xx/3xx 且非 HTML 错误页视为可用），生成按可用性过滤的订阅：

| alive list | m3u | txt |
| ---------- | --- | --- |
| 所有源可用频道合并去重（国内源优先） | [alive.m3u](/alive.m3u) | [alive.txt](/txt/alive.txt) |
| 各源可用列表 | 在源文件名后加 `_alive`，如 [fmml_itv_alive.m3u](/fmml_itv_alive.m3u)、[y_g_alive.m3u](/y_g_alive.m3u)、[o_s_cn_alive.m3u](/o_s_cn_alive.m3u) | 如 [fmml_itv_alive.txt](/txt/fmml_itv_alive.txt) |

统计明细见 [alive_stats.json](/alive_stats.json)。探测在 GitHub Actions Runner 上执行，`blocked`（401/403/451）与超时的地址不会进入 `_alive` 列表；如需在本机复核可在产物目录运行 `node scripts/alive.mjs --dir <m3u 目录>`。

## EPG

| epg | url | isRollback |
| --- | --- | ---------- |
| 112114.xyz | [112114_xyz.xml](/epg/112114_xyz.xml) | - |
| fanmingming/live | [fmml.xml](/epg/fmml.xml) | - |
| 51zmt.top | [51zmt.xml](/epg/51zmt.xml) | ✅ |
| 51zmt.top cc | [51zmt_cc.xml](/epg/51zmt_cc.xml) | ✅ |
| 51zmt.top difang | [51zmt_df.xml](/epg/51zmt_df.xml) | ✅ |

Updated at **Thu Dec 31 2026 22:59:03 GMT+0000 (Coordinated Universal Time)**

See <https://sunj92.github.io/iptv-sources> to get more.

## LICENSE

GPL-3.0 &copy; Herbert He

本项目基于 GPL-3.0 协议开源。
