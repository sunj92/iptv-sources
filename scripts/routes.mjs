export function groupRoutes(rows) {
    const channels = new Map()
    for (const line of rows) {
        const i = line.indexOf(",")
        const name = line.slice(0, i)
        const url = line.slice(i + 1)
        if (i < 1 || !/^https?:\/\//.test(url)) throw Error("Invalid channel row")
        if (!channels.has(name)) channels.set(name, new Set())
        channels.get(name).add(url)
    }
    return Array.from(channels, ([name, urls]) => name + "," + [...urls].join("#"))
}

export function expandRoutes(rows) {
    return rows.flatMap(line => {
        const i = line.indexOf(",")
        if (i < 1) throw Error("Missing channel name or comma")
        return line.slice(i + 1).split(/#(?=https?:\/\/)/).map((url, index) => ({
            name: line.slice(0, i), url, route: index + 1
        }))
    })
}
