import raw from './town.json' with { type: 'json' }
import changes from './adjustments.json' with { type: 'json' }
import { local, bounds } from './projection.js'
export const { hypot, cos, sin, atan2, abs, min, max, PI } = Math
export const clamp = (n, l, h) => max(l, min(n, h))
export const dist = (a, b) => hypot(a.x - b.x, a.z - b.z)
export function random(seed = 105) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}
export function contains(pts, x, z) {
  let hit = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i],
      b = pts[j]
    if (a[1] > z != b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) hit = !hit
  }
  return hit
}
export function segment(x, z, a, b) {
  const dx = b[0] - a[0],
    dz = b[1] - a[1],
    t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1)
  return [a[0] + t * dx, a[1] + t * dz]
}
export function closest(roads, x, z, filter = null) {
  let best = Infinity,
    hit
  for (const r of roads) {
    if (filter && !filter(r)) continue
    if (x + best < r.left || x - best > r.right || z + best < r.top || z - best > r.bottom) continue
    for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1],
        b = r.pts[i],
        p = segment(x, z, a, b),
        d = (p[0] - x) ** 2 + (p[1] - z) ** 2
      if (d < best * best) {
        best = Math.sqrt(d)
        hit = { x: p[0], z: p[1], angle: atan2(b[0] - a[0], b[1] - a[1]), r, d: best, i }
      }
    }
  }
  return hit
}
export function importMap(source = raw, edit = changes) {
  const roads = [],
    buildings = [],
    woods = [],
    water = [],
    poi = [],
    fields = []
  let bank
  for (const f of [...source.features, ...edit.extras]) {
    const { type, coordinates } = f.geometry,
      t = { ...f.properties, ...edit.properties[f.id] }
    if (t.skip) continue
    const geo =
      type === 'Point' ? [coordinates] : type === 'Polygon' ? coordinates[0].slice(0, -1) : coordinates
    const original = geo.map(local),
      off = edit.offsets[f.id] || [0, 0]
    const pts = original.map(([x, z]) => [x + off[0], z + off[1]])
    const xs = pts.map((p) => p[0]),
      zs = pts.map((p) => p[1])
    const o = {
      id: f.id,
      t,
      original,
      pts,
      generated: [],
      left: min(...xs),
      right: max(...xs),
      top: min(...zs),
      bottom: max(...zs),
    }
    o.x = (o.left + o.right) / 2
    o.z = (o.top + o.bottom) / 2
    if (type === 'Point') poi.push(o)
    else if (t.waterway === 'river') bank = pts
    else if (t.highway) {
      o.width =
        Number(t.width) ||
        { trunk: 10, tertiary: 8, residential: 7, unclassified: 6, service: 4, track: 3.5, footway: 1.55 }[
          t.highway
        ] ||
        4
      o.main = o.width >= 6
      roads.push(o)
    } else if (t.building) buildings.push(o)
    else if (t.natural === 'wood') woods.push(o)
    else if (t.natural === 'water') water.push(o)
    else if (t.leisure) fields.push(o)
  }
  return { roads, buildings, poi, woods, water, fields, bank, bounds, locations: edit.locations }
}
