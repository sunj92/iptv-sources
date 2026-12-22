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

<!-- matrix_here -->
## Channel

| channel | url | list | count | isRollback |
| ------- | --- | ---- | ----- | ---------- |
<!-- channels_here -->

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
<!-- epgs_here -->

See <https://sunj92.github.io/iptv-sources> to get more.

## LICENSE

GPL-3.0 &copy; Herbert He

本项目基于 GPL-3.0 协议开源。
