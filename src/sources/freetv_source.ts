import { readFileSync } from "node:fs"
import { collectM3uSource } from "../utils"
import { freeTV } from "./freetv.mjs"
import type { TSources } from "./utils"

export const freetv_sources: TSources = [{
    name: "FreeTV 视界通",
    f_name: "freetv",
    url: "https://freetv.us.ci/live.m3u",
    filter(raw, caller, collectFn) {
        const rows = freeTV(raw, readFileSync("static/simple.m3u", "utf8"))
        if (caller === "normal" && collectFn) {
            for (let i = 1; i < rows.length; i += 2)
                collectM3uSource(rows[i], rows[i+1], collectFn)
        }
        return [rows.join("\n"), (rows.length-1)/2]
    },
}]
