import * as T from 'three'
import { importMap, closest, contains, random, cos, sin, PI, hypot } from '../geo/MapImporter.js'
import { Terrain } from './Terrain.js'
import { Batch, white, sign } from './Geometry.js'
import { landscape } from './Landscape.js'
import { buildings } from './Buildings.js'
import { roads } from './Roads.js'
import { Physics } from '../Physics.js'

export class World {
  constructor(scene, map = importMap()) {
    this.scene = scene
    this.map = map
    this.terrain = new Terrain(map)
    this.physics = new Physics(this.terrain)
    this.batch = new Batch(scene)
    this.hills = landscape(scene, this.terrain)
    roads(scene, map, this.terrain)
    buildings(this)
    this.station()
    this.streets()
    this.forest()
    this.batch.flush()
  }
  update(x, z, quality, weather) {
    const k = [0.68, 0.9, 1.12][quality] * (weather === 2 ? 0.76 : 1)
    this.batch.update(x, z, k)
    for (const t of this.terrain.tiles) {
      const d = (t.x - x) ** 2 + (t.z - z) ** 2
      t.m.geometry = d < (275 * k + 210) ** 2 ? t.g : t.low
    }
    for (const t of this.structures) t.mesh.visible = (x - t.x) ** 2 + (z - t.z) ** 2 < (635 * k + 130) ** 2
  }
  station() {
    const [x, z] = this.map.locations.station,
      h = this.terrain.height(x, z),
      a = 0.934,
      b = this.batch
    const p = (u, v) => [x + cos(a) * u + sin(a) * v, z - sin(a) * u + cos(a) * v]
    const box = (u, y, v, w, t, d, c) => {
      const [q, r] = p(u, v)
      b.box(q, h + y, r, w, t, d, c, a)
    }
    box(0, 5, 0, 9, 0.62, 15, 0x217992)
    box(0, 5.36, 0, 9.2, 0.18, 15.2, white)
    box(0, 4.75, 0, 9.05, 0.17, 15.05, 0xf5a123)
    for (const v of [-5, 0, 5]) {
      box(0, 2.4, v, 0.46, 5, 0.46, 0x8ea2ac)
      box(0, 0.82, v, 1.18, 1.97, 1.05, 0xe39c30)
      box(0, 1.42, v, 1.25, 0.56, 1, 0x22343a)
      this.physics.box(...p(0, v), 1.25, 1.05, a, 5, 'колонка')
    }
    const [u, v] = p(4.55, 0)
    sign(this.scene, 'АЗС   •   92   95   ДТ', '#146581', u, h + 4.96, v, 6.6, 0.7, a + PI / 2)
    this.stationPoint = { x, z }
  }
  streets() {
    const { batch: b, map, terrain, physics } = this,
      rng = random(888)
    const wires = [],
      line = (a, c) => wires.push(...a, ...c)
    for (const road of map.roads.filter((r) => r.main)) {
      let pole = null,
        carry = 14
      for (let i = 1; i < road.pts.length; i++) {
        const [x, z] = road.pts[i - 1],
          [u, v] = road.pts[i],
          len = hypot(u - x, v - z)
        const dx = (u - x) / len,
          dz = (v - z) / len,
          a = Math.atan2(dx, dz)
        for (; carry < len; carry += 32) {
          const d = road.width / 2 + 2.6,
            X = x + carry * dx + dz * d,
            Z = z + carry * dz - dx * d
          if (physics.hit(X, Z, 0.4) || closest(map.roads, X, Z).d < 4.2) continue
          const y = terrain.height(X, Z)
          b.box(X, y + 4, Z, 0.19, 8, 0.19, 0x605b52, a)
          b.box(X, y + 7.61, Z, 1.9, 0.13, 0.14, 0x423e38, a)
          b.box(X - dz, y + 6.6, Z + dx, 2.2, 0.105, 0.15, 0x464d51, a, 1, 0, 0.24)
          b.box(X - dz * 2, y + 6.31, Z + dx * 2, 0.89, 0.16, 0.41, 'lit', a)
          physics.box(X, Z, 0.19, 0.19, a, 8, 'столб')
          for (const side of [-0.7, 0.7]) {
            let last = [X + dz * side, y + 7.84, Z - dx * side]
            b.box(last[0], last[1] - 0.12, last[2], 0.12, 0.28, 0.12, 0x455158, a, 1)
            if (pole)
              for (let k = 1; k <= 5; k++) {
                const t = k * 0.2,
                  q = [0, y + 7.84 + (pole.y - y) * t - 3.1 * t * (1 - t), 0]
                q[0] = X + dz * side + (pole.x - X) * t
                q[2] = Z - dx * side + (pole.z - Z) * t
                line(last, q)
                last = q
              }
          }
          pole = { x: X, y, z: Z }
          if (rng() < 0.5) {
            const U = x + carry * dx - dz * d,
              V = z + carry * dz + dx * d,
              H = terrain.height(U, V)
            b.box(U, H + 1.4, V, 0.074, 2.9, 0.074, 0x56616a, a, 1)
            b.box(U, H + 2.45, V, 0.8, 0.8, 0.08, white, a, 1, 0, 0.785)
            b.box(U, H + 2.45, V, 0.61, 0.61, 0.1, 0xf8b437, a, 1, 0, 0.785)
          }
        }
        carry -= len
      }
    }
    for (const node of map.poi.filter((o) => o.t.highway === 'crossing')) {
      const { x, z, angle: a, r } = closest(map.roads, node.x, node.z, (o) => o.main)
      for (let j = -r.width / 2 + 0.63; j < r.width / 2 - 0.2; j += 0.91) {
        const u = x + cos(a) * j,
          v = z - sin(a) * j
        b.box(u, terrain.height(u, v) + 0.086, v, 0.46, 0.017, 3.52, white, a, 1)
      }
      for (let side of [-1, 1]) {
        const u = x + cos(a) * side * (r.width * 0.5 + 2.18),
          v = z - sin(a) * side * (r.width * 0.5 + 2.18),
          h = terrain.height(u, v)
        b.box(u, h + 1.6, v, 0.086, 3.2, 0.086, 0x596775, a)
        b.box(u, h + 2.84, v, 0.95, 0.95, 0.08, 0xebd54d, a)
        b.box(u, h + 2.84, v, 0.77, 0.77, 0.093, 0x1c5e99, a)
        b.box(u, h + 2.84, v, 0.44, 0.44, 0.102, white, a, 1, 0, 0.785)
      }
    }
    // Low roadside ridges left by the plough. Keep crossing roads open.
    for (const road of map.roads.filter((r) => r.main)) {
      for (let i = 1; i < road.pts.length; i++) {
        const [x, z] = road.pts[i - 1],
          [u, v] = road.pts[i],
          a = Math.atan2(u - x, v - z)
        for (let d = 2; d < hypot(u - x, v - z) - 1; d += 2.6) {
          const side = rng() < 0.5 ? 1 : -1,
            k = (road.width / 2 + 2.56 + rng() * 0.68) * side
          const X = x + d * sin(a) + k * cos(a),
            Z = z + d * cos(a) - k * sin(a)
          if (rng() < 0.36 || closest(map.roads, X, Z).d < 5.2 || physics.hit(X, Z, 0.38)) continue
          const h = terrain.height(X, Z)
          b.add('rock', X, h - 0.01, Z, 1.3 + rng(), 0.38 + rng() * 0.64, 2 + rng() * 3, white, a, 1)
          if (rng() < 0.085)
            for (let k = 0; k < 4; k++)
              b.box(
                X + rng() * 0.64,
                h + 0.31,
                Z + rng() * 0.69,
                0.037,
                0.5 + rng() * 0.6,
                0.038,
                0x846650,
                a,
                2,
                rng() - 0.5,
                rng() - 0.5,
              )
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(wires, 3))
    this.scene.add(
      new T.LineSegments(g, new T.LineBasicMaterial({ color: 0x282f37, transparent: true, opacity: 0.64 })),
    )
    for (const p of map.poi.filter((o) => o.t.highway === 'bus_stop')) {
      const r = closest(map.roads, p.x, p.z, (r) => r.main),
        a = r.angle,
        s = Math.sign((p.x - r.x) * cos(a) - (p.z - r.z) * sin(a)) || 1
      const x = r.x + cos(a) * s * (r.r.width / 2 + 3.4),
        z = r.z - sin(a) * s * (r.r.width / 2 + 3.4),
        y = terrain.height(x, z)
      b.box(x, y + 1.3, z, 0.14, 2.8, 4, 0x367784, a)
      b.box(x - cos(a) * s * 0.79, y + 2.74, z + sin(a) * s * 0.79, 1.86, 0.19, 4.22, white, a)
      b.box(x - cos(a) * s * 0.46, y + 0.53, z + sin(a) * s * 0.46, 0.62, 0.18, 3.54, 0x8f6040, a)
      physics.box(x, z, 0.14, 4, a, 2.8, 'остановка')
    }
    for (const p of map.buildings.filter((b) => b.floors === 1 && b.t.building === 'yes')) {
      const r = closest(map.roads, p.x, p.z, (r) => r.main)
      if (r.d < 18 || r.d > 42) continue
      const a = r.angle,
        s = Math.sign((p.x - r.x) * cos(a) - (p.z - r.z) * sin(a))
      const x = r.x + s * cos(a) * 10,
        z = r.z - s * sin(a) * 10
      if (physics.hit(x, z, 3) || closest(map.roads, x, z).d < 7) continue
      const y = terrain.height(x, z)
      b.box(x, y + 0.67, z, 0.14, 1.42, 8, 0x93664d, a, 1)
      b.box(x, y + 1.41, z, 0.23, 0.09, 8, white, a, 1)
      for (let i = -4; i <= 4; i += 2)
        b.box(x + sin(a) * i, y + 0.71, z + cos(a) * i, 0.2, 1.57, 0.2, 0x564738, a, 1)
      physics.box(x, z, 0.15, 8, a, 1.4, 'забор')
    }
  }
  forest() {
    const { terrain, map, batch: b, physics } = this,
      r = random(496)
    for (let i = 0; i < 19600; i++) {
      const x = r() * 2170 - 1090,
        z = r() * 2100 - 1150
      if (
        z > terrain.shore(x) - 4 ||
        terrain.wet(x, z) ||
        hypot(x - this.stationPoint.x, z - this.stationPoint.z) < 15
      )
        continue
      const wood = map.woods.some(
        (w) => x > w.left && z > w.top && x < w.right && z < w.bottom && contains(w.pts, x, z),
      )
      if (!wood && z > -670 && z < 355 && r() < 0.86) continue
      if (map.fields.some((f) => f.t.leisure !== 'park' && contains(f.pts, x, z))) continue
      if (physics.hit(x, z, 2, null, 0, true) && !terrain.blocked(x, z)) continue
      const near = closest(map.roads, x, z)
      if (near.d < near.r.width * 0.5 + 4.5) continue
      const y = terrain.height(x, z),
        h = 4 + r() * 8
      if (r() < 0.18) {
        const c = r() < 0.5 ? 0x85909b : 0x4c6455
        b.add('rock', x, y + 0.29, z, 1.9, 1.3, 1.55, c, h, 1)
        b.add('rock', x, y + 0.58, z, 1.82, 0.8, 1.6, white, h, 1)
      } else {
        b.add('post', x, y + h * 0.32, z, 0.32, h * 0.67, 0.32, 0x564b43)
        const c = r() < 0.42 ? 0x23504b : 0x29443f
        for (let k = 0; k < 3; k++) {
          const w = h * (0.45 - k * 0.079),
            t = h * (0.39 - k * 0.031),
            Y = y + h * (0.35 + k * 0.234)
          b.add('pine', x, Y, z, w, t, w, c, h, k === 1 ? 1 : 0)
          b.add('pine', x, Y + 0.06 * h, z, w * 0.87, t * 0.88, w * 0.87, white, h, k === 1 ? 1 : 0)
        }
        if (!terrain.blocked(x, z)) physics.box(x, z, 0.31, 0.31, 0, 5, 'дерево')
      }
    }
  }
}
