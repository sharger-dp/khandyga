import { Triangles, groundMat, white } from './Geometry.js'
import { clamp, hypot } from '../geo/MapImporter.js'
// A shared cross section at each OSM vertex closes bends without moving centre lines.
export function roads(scene, map, terrain) {
  const layers = [new Triangles(), new Triangles(), new Triangles(), new Triangles(), new Triangles()]
  const y = (x, z) => terrain.height(x, z)
  for (const road of map.roads) {
    const p = road.pts,
      half = road.width / 2
    const normals = p.slice(1).map(([x, z], i) => {
      const dx = x - p[i][0],
        dz = z - p[i][1],
        l = hypot(dx, dz) || 1
      return [dz / l, -dx / l]
    })
    const n = p.map((_, i) => {
      if (!i || i === p.length - 1) return normals[i ? i - 1 : 0]
      const [x, z] = normals[i - 1],
        [u, v] = normals[i],
        f = Math.max(0.65, 1 + x * u + z * v)
      return [(x + u) / f, (z + v) / f]
    })
    let last,
      travel = 0
    road.generated = []
    road.edges = []
    for (let i = 1; i < p.length; i++) {
      const [x, z] = p[i - 1],
        dx = p[i][0] - x,
        dz = p[i][1] - z,
        len = hypot(dx, dz),
        count = Math.max(1, Math.ceil(len / 3.5))
      for (let j = i === 1 ? 0 : 1; j <= count; j++) {
        const t = j / count,
          a = x + t * dx,
          b = z + t * dz,
          u = n[i - 1][0] * (1 - t) + n[i][0] * t,
          v = n[i - 1][1] * (1 - t) + n[i][1] * t
        const at = (d, h) => [a + u * d, y(a + u * d, b + v * d) + h, b + v * d]
        const row = [
          at(-half, 0.056),
          at(half, 0.056),
          at(-half - 2, 0.08),
          at(half + 2, 0.08),
          at(-0.08, 0.075),
          at(0.08, 0.075),
        ]
        if (!j || j === count) {
          road.generated.push([(row[0][0] + row[1][0]) * 0.5, (row[0][2] + row[1][2]) * 0.5])
          road.edges.push(row.slice(0, 2).map((p) => [p[0], p[2]]))
        }
        if (last && len > 0.001 && Math.abs(a) < 1150 && b < 970 && b > -1200) {
          const d = travel + len / count
          const strip = (layer, l, r, color) =>
            layers[layer].quad(last[l], last[r], row[r], row[l], color, travel / 10, d / 10)
          strip(road.width >= 9 ? 2 : road.main ? 1 : 0, 0, 1, road.main ? 0xffffff : 0xe0e6ea)
          if (road.main) {
            strip(3, 2, 0, 0xb7c4d2)
            strip(3, 1, 3, 0xb7c4d2)
          }
          if (road.width >= 9 && travel % 9 < 3.7) strip(4, 4, 5, 0xf5ebca)
          travel = d
        }
        last = row
      }
    }
  }
  layers.forEach((l, i) => l.mesh(scene, groundMat(i < 3, i === 3 ? 1 : i === 4 ? 6 : i + 2)))
}
