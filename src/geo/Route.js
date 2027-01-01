import { dist, closest } from './MapImporter.js'
// Shortest route along shared OSM nodes. Attach both endpoints to their own edge.
export class Route {
  constructor(map) {
    this.nodes = new Map()
    this.roads = map.roads.filter((r) => r.width >= 3 && r.t.highway !== 'track')
    const node = ([x, z]) => {
      const id = x.toFixed(2) + ',' + z.toFixed(2)
      if (!this.nodes.has(id)) this.nodes.set(id, { x, z, next: [] })
      return this.nodes.get(id)
    }
    for (const r of this.roads) {
      r.path = r.pts.map(node)
      for (let i = 1; i < r.path.length; i++) {
        const a = r.path[i - 1],
          b = r.path[i]
        a.next.push(b)
        b.next.push(a)
      }
    }
  }
  find(p, target) {
    if (!target) return []
    const a = closest(this.roads, p.x, p.z, (r) => r.main),
      b = closest(this.roads, target.x, target.z, (r) => r.main)
    if (!a || !b) return []
    if (a.r === b.r && a.i === b.i) return [p, a, b, target]
    const end = { x: b.x, z: b.z, next: [] }
    const starts = [a.r.path[a.i - 1], a.r.path[a.i]],
      goals = [b.r.path[b.i - 1], b.r.path[b.i]]
    const queue = new Set(starts),
      cost = new Map(starts.map((n) => [n, dist(a, n)])),
      prev = new Map()
    while (queue.size) {
      let u
      for (const n of queue) if (!u || cost.get(n) < cost.get(u)) u = n
      queue.delete(u)
      if (u === end) {
        const path = [target]
        while (u) {
          path.push(u)
          u = prev.get(u)
        }
        path.push(a, p)
        return path.reverse()
      }
      for (const v of goals.includes(u) ? [...u.next, end] : u.next) {
        const d = cost.get(u) + dist(u, v)
        if (d < (cost.get(v) ?? Infinity)) {
          cost.set(v, d)
          prev.set(v, u)
          queue.add(v)
        }
      }
    }
    return []
  }
}
