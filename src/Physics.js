import { contains, segment, cos, sin, hypot } from './geo/MapImporter.js'
export class Physics {
  constructor(terrain) {
    this.terrain = terrain
    this.grid = new Map()
    this.cars = []
  }
  key(x, z) {
    return Math.floor(x / 20) * 10000 + Math.floor(z / 20)
  }
  polygon(pts, height, kind = 'дом') {
    const xs = pts.map((p) => p[0]),
      zs = pts.map((p) => p[1])
    const o = {
      pts,
      height,
      kind,
      left: Math.min(...xs),
      right: Math.max(...xs),
      top: Math.min(...zs),
      bottom: Math.max(...zs),
    }
    for (let i = Math.floor((o.left - 4) / 20); i <= Math.floor((o.right + 4) / 20); i++)
      for (let j = Math.floor((o.top - 4) / 20); j <= Math.floor((o.bottom + 4) / 20); j++) {
        const key = i * 10000 + j
        if (!this.grid.has(key)) this.grid.set(key, [])
        this.grid.get(key).push(o)
      }
  }
  box(x, z, w, d, a, height, kind) {
    this.polygon(
      [
        [-1, -1],
        [-1, 1],
        [1, 1],
        [1, -1],
      ].map(([i, j]) => [
        x + i * w * 0.5 * cos(a) + j * d * 0.5 * sin(a),
        z - i * w * 0.5 * sin(a) + j * d * 0.5 * cos(a),
      ]),
      height,
      kind,
    )
  }
  hit(x, z, r = 0.36, ignore = null, altitude = 0, staticOnly = false) {
    if (this.terrain.blocked(x, z)) return 'граница'
    const objects = this.grid.get(this.key(x, z))
    if (objects)
      for (const o of objects) {
        if (x < o.left - r || x > o.right + r || z < o.top - r || z > o.bottom + r || altitude > o.height)
          continue
        const pts = o.pts
        if (contains(pts, x, z)) return o.kind
        for (let i = 0; i < pts.length; i++) {
          const [u, v] = segment(x, z, pts[i], pts[(i + 1) % pts.length])
          if ((x - u) ** 2 + (z - v) ** 2 < r * r) return o.kind
        }
      }
    if (!staticOnly)
      for (const c of this.cars) {
        if (c === ignore || Math.abs(c.x - x) > 6 || Math.abs(c.z - z) > 6) continue
        const dx = x - c.x,
          dz = z - c.z,
          s = sin(c.a),
          u = cos(c.a)
        if (Math.abs(dx * u - dz * s) < r + c.w * 0.49 && Math.abs(dx * s + dz * u) < r + c.l * 0.48)
          return c
      }
    return null
  }
  carHit(c, x, z, a) {
    const reach = c.l * 0.5 - c.w * 0.47
    for (let i = -1; i <= 1; i++) {
      const h = this.hit(x + i * reach * sin(a), z + i * reach * cos(a), c.w * 0.48, c)
      if (h) return h
    }
    return null
  }
  walk(p, dx, dz, altitude = 0) {
    if (!this.hit(p.x + dx, p.z, 0.33, null, altitude)) p.x += dx
    if (!this.hit(p.x, p.z + dz, 0.33, null, altitude)) p.z += dz
  }
}
