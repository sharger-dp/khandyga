import * as T from 'three'
import { random, contains, closest, hypot, atan2, PI, min, max } from '../geo/MapImporter.js'
import { Triangles, sign, white } from './Geometry.js'
const palette = [0xbb8366, 0xc4b49a, 0x849b9b, 0xcdab80, 0xb6b9b3, 0xbf8469, 0x7698ab, 0xe2c998, 0xc9a69b]
const timbers = [0xa67247, 0x97644c, 0x548585, 0x957664, 0x67969d, 0xc79862]
const trim = [0x336771, 0x973e30, 0x465a6a, 0x47765c, 0x6a483d]
export function buildings(world) {
  const { map, terrain, batch, physics, scene } = world
  const chunks = new Map()
  for (const b of map.buildings) {
    const rng = random(Number(b.id.slice(1)) || 268),
      pick = (a) => a[Math.floor(rng() * a.length)]
    const { pts, t, x, z } = b,
      tag = t.building
    const key = Math.floor(x / 150) * 100 + Math.floor(z / 150)
    if (!chunks.has(key)) chunks.set(key, new Triangles())
    const geo = chunks.get(key)
    const shops = map.poi.filter((p) => contains(pts, p.x, p.z) && (p.t.shop || p.t.amenity))
    const shop = shops.find((p) => p.t.shop === 'supermarket') || shops[0]
    const garage = tag.includes('garage'),
      factory = ['warehouse', 'industrial'].includes(tag)
    const commercial = !!shop || ['commercial', 'retail'].includes(tag)
    const edges = pts.map(([u, v], i) => {
      const [m, n] = pts[(i + 1) % pts.length],
        l = hypot(m - u, n - v) || 0.0001
      let dx = (m - u) / l,
        dz = (n - v) / l
      const ex = (m + u) / 2,
        ez = (n + v) / 2
      if (contains(pts, ex - dz * 0.08, ez + dx * 0.08)) {
        dx *= -1
        dz *= -1
      }
      const yaw = atan2(-dz, dx)
      const at = (s, d) => [ex + s * dx - d * dz, ez + s * dz + d * dx]
      return { l, ex, ez, dx, dz, yaw, at }
    })
    const main = edges.reduce((a, e) => (e.l > a.l ? e : a))
    const along = pts.map((p) => (p[0] - x) * main.dx + (p[1] - z) * main.dz),
      across = pts.map((p) => -(p[0] - x) * main.dz + (p[1] - z) * main.dx)
    const length = max(...along) - min(...along),
      width = max(...across) - min(...across)
    const small = length < 23 && !commercial && !factory && !garage
    let floors =
      Number(t['building:levels']) ||
      (garage || factory || small
        ? 1
        : tag === 'apartments'
          ? pick([2, 2, 3, 4, 5])
          : commercial
            ? pick([1, 1, 2])
            : length > 37
              ? pick([2, 3, 4])
              : 2)
    const y = terrain.height(x, z),
      base = min(...pts.map((p) => terrain.height(...p))) - 0.22
    const H = Number(t.height) || (factory ? 7 : floors * 3 + 0.68),
      top = y + H
    const accent = pick(trim),
      wall = pick(small ? timbers : palette)
    const gable =
      !garage && floors <= 3 && width < 23 && main.l > length * 0.86 && pts.length <= 6 && rng() < 0.83
    const nearest = closest(map.roads, x, z, (r) => r.main)
    const front = edges.filter((e) => e.l > 4).sort((a, b) => score(b) - score(a))[0]
    function score(e) {
      return (nearest.z - e.ez) * e.dx - (nearest.x - e.ex) * e.dz + min(e.l, 16) * 0.6
    }
    b.floors = floors
    b.generated = []
    function part(e, s, h, offset, w, ht, d, color, tier = 1, tilt = 0) {
      const [xx, zz] = e.at(s, offset)
      batch.box(xx, y + h, zz, w, ht, d, color, e.yaw, tier, tilt)
    }
    for (const [i, e] of edges.entries()) {
      const [a, c] = pts[i],
        [u, v] = pts[(i + 1) % pts.length]
      const strip = (lo, hi, color) => geo.quad([a, lo, c], [u, lo, v], [u, hi, v], [a, hi, c], color)
      strip(base, y + 0.57, 0x616d77)
      strip(y + 0.57, top, wall)
      strip(top, top + 0.22, white)
      b.generated.push([Math.fround(a), Math.fround(c)])
      if (e.l < 2) continue
      part(e, 0, H - 0.1, 0.07, e.l, 0.26, 0.24, accent, 0)
      if (small) for (let h = 0.82; h < H; h += 0.37) part(e, 0, h, 0.018, e.l, 0.021, 0.04, 0x765844, 2)
      if (!small && !garage)
        for (let f = 1; f < floors; f++) part(e, 0, f * 3 + 0.39, 0.025, e.l, 0.14, 0.07, 0xdedbd2)
      if (garage || factory) {
        const count = Math.floor(e.l / (factory ? 10 : 3.6))
        if (e.l >= main.l * 0.65)
          for (let k = 0; k < count; k++) {
            const sx = ((k + 0.5 - count / 2) * e.l) / count
            part(e, sx, 1.52, 0.07, 3, 2.88, 0.17, pick(trim), 0)
            part(e, sx, 1.5, 0.18, 0.04, 2.7, 0.06, 0x262d30)
            part(e, sx, 3.04, 0.18, 3.23, 0.12, 0.43, white)
          }
        continue
      }
      const count = Math.floor(e.l / (small ? 3.4 : 3.05))
      if (e.l < 5) continue
      for (let k = 0; k < count; k++) {
        const sx = ((k + 0.5 - count / 2) * e.l) / count,
          ww = commercial ? 2.16 : small ? 1.13 : 1.55
        const door = e === front && k === Math.floor(count * 0.5)
        for (let f = 0; f < floors; f++) {
          const h = f * 3 + 2.01
          if (!f && door) {
            part(e, sx, 1.36, 0.06, 1.56, 2.54, 0.18, accent, 0)
            part(e, sx, 1.71, 0.16, 1.04, 1.25, 0.04, 0x2b4050)
            part(e, sx, 2.72, 0.56, 2.5, 0.16, 1.28, white)
            for (let j = 0; j < 3; j++)
              part(e, sx, 0.27 - j * 0.11, 0.48 + j * 0.35, 2.05, 0.26, 0.55, 0x868986)
          } else {
            const glass = rng() < 0.21 ? 'lit' : pick([0x264254, 0x415b6b, 0x304355, 0x526576])
            part(e, sx, h, 0.055, ww + 0.2, 1.58, 0.13, small ? accent : 0xe9e6d9)
            part(e, sx, h, 0.13, ww, 1.36, 0.055, glass, 0)
            part(e, sx, h, 0.17, 0.074, 1.41, 0.054, 0xf0f0de, 2)
            part(e, sx, h - 0.74, 0.16, ww + 0.26, 0.12, 0.28, white, 2)
            if (f > 0 && floors >= 3 && k % 4 === 0 && e.l > 16) {
              part(e, sx, h - 0.71, 0.53, 2.55, 0.88, 1.03, accent)
              part(e, sx, h - 0.24, 0.54, 2.69, 0.105, 1.09, white)
            }
          }
        }
      }
      if (e === front && commercial) {
        const word = (shop?.t.name || 'Магазин').toUpperCase(),
          [u, v] = e.at(0, 0.27)
        const m = sign(
          scene,
          word,
          word === 'АЛМАЗ' ? '#bf3529' : '#236258',
          u,
          y + 3.32,
          v,
          min(e.l - 0.25, word.length * 0.72 + 1.6),
          1.04,
          e.yaw,
        )
        batch.lod.push({ mesh: m, x, z, r: 135 })
      }
    }
    physics.polygon(pts, H)
    const tris = T.ShapeUtils.triangulateShape(
      pts.map((p) => new T.Vector2(...p)),
      [],
    )
    for (const tri of tris) geo.tri(...tri.map((i) => [pts[i][0], top + 0.21, pts[i][1]]), white)
    if (gable) {
      const h = min(3, width * 0.31),
        pitch = atan2(h, width / 2),
        d = hypot(width * 0.5, h) + 0.48
      for (const s of [-1, 1]) {
        const [u, v] = main.at(0, -width * 0.5 + s * width * 0.25)
        batch.box(u, top + 0.26 + h * 0.5, v, length + 0.87, 0.28, d, white, main.yaw, 0, pitch * s)
        const q = (o, k) => {
          const [a, b] = main.at(s * length * 0.5, o)
          return [a, top + 0.13 + k, b]
        }
        geo.tri(q(0, 0), q(-width, 0), q(-width * 0.5, h), accent)
      }
    }
    if (!garage) {
      const chimney = factory ? 17 : gable ? 3.7 : 1.28
      batch.box(x, top + chimney / 2, z, 0.86, chimney, 0.86, 0x835549, main.yaw)
      batch.box(x, top + chimney, z, 1.06, 0.21, 1.06, white, main.yaw)
      if (factory) for (let k = 1; k < 5; k++) batch.box(x, top + k * 3, z, 0.9, 1.4, 0.9, white, main.yaw)
    }
  }
  world.structures = []
  for (const g of chunks.values()) {
    const mesh = g.mesh(scene)
    mesh.geometry.computeBoundingSphere()
    const { x, z } = mesh.geometry.boundingSphere.center
    world.structures.push({ mesh, x, z })
  }
}
