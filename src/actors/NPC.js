import { person, angleDiff } from './Character.js'
import { Car } from './Cars.js'
import { closest, dist, random, cos, sin, atan2, clamp, hypot, PI } from '../geo/MapImporter.js'
const coats = [0xc9a044, 0x964e57, 0x276778, 0x516151, 0x354977, 0x744f3d, 0xc35333]
const lines = [
  'За стадионом есть спуск к Алдану. Там красиво.',
  'До магазина «Алмаз» проще по Магаданской.',
  'Осторожнее на поворотах. Сегодня гололёд.',
  'До котельной по улице Строда. Дальше увидите трубу.',
]
const routes = [
  [1222903728, 519311744],
  [75864066],
  [868905332],
  [75864064],
  [1071990116],
  [1222903729],
  [38839119],
  [1074924857],
]
function sample(route, u, side) {
  u = clamp(u, 0, route.length)
  let edge = route.parts.find((p) => p.end >= u) || route.parts.at(-1),
    v = u - edge.start
  return {
    x: edge.x + v * edge.fx - edge.fz * side,
    z: edge.z + v * edge.fz + edge.fx * side,
    a: atan2(edge.fx, edge.fz),
  }
}
function makeRoutes(map) {
  return routes
    .map((ids) => {
      const parts = []
      let length = 0
      for (const id of ids) {
        const line = map.roads.find((r) => r.id === 'w' + id)
        if (!line) continue
        line.pts.slice(1).forEach(([u, v], i) => {
          const [x, z] = line.pts[i],
            d = hypot(u - x, v - z)
          if (d < 0.1) return
          parts.push({
            x,
            z,
            fx: (u - x) / d,
            fz: (v - z) / d,
            start: length,
            end: length + d,
            width: line.width,
          })
          length += d
        })
      }
      return { parts, length }
    })
    .filter((r) => r.length > 65)
}
export class NPCSystem {
  constructor(scene, w, cars) {
    this.scene = scene
    this.w = w
    this.people = []
    this.cars = cars
    this.drivers = []
    const paths = makeRoutes(w.map),
      rng = random(453)
    const add = (x, z, a, role, text, color) => {
      const m = person(scene, color, coats[this.people.length % 7])
      const o = { m, x, z, a, role, text, y: w.terrain.height(x, z) + 0.1, alert: 0 }
      m.pose(o, 0, 0)
      this.people.push(o)
      return o
    }
    this.seller = add(218, -53, 0, 'Продавец', 'Горячий чай за 50 ₽ восстановит здоровье.', 0x3c985f)
    this.dispatch = add(
      cars[1].x - 3,
      cars[1].z + 2,
      1.87,
      'Диспетчер',
      'Дрова уже в кузове. Везите в котельную квартала Б.',
      0xd0a343,
    )
    this.guide = add(
      cars[0].x + 3.1,
      cars[0].z + 5.4,
      -2.61,
      'Механик',
      'Ключи в красной семёрке. Сначала к «Алмазу», потом заберите грузовик.',
      0x356687,
    )
    for (const [j, path] of paths.entries()) {
      for (let i = 0; i < (j ? 2 : 5); i++) {
        const u = j ? (path.length * (i + 0.33)) / 2 : [53, 284, 531, 742, 1030][i],
          dir = i % 2 ? -1 : 1,
          side = dir * (j ? 1.57 : 2.33)
        const { x, z, a } = sample(path, u, side)
        if (w.physics.hit(x, z, 1.24)) continue
        const c = new Car(
          scene,
          (i + j) % 4,
          x,
          z,
          a + (dir < 0 ? PI : 0),
          [0x5b859c, 0x913933, 0xd4c19b, 0x385251, 0x34446a][i],
          cars.length,
        )
        Object.assign(c, {
          traffic: true,
          path,
          u,
          dir,
          lane: Math.abs(side),
          cruise: 7 + rng() * 4,
          stuck: 0,
        })
        cars.push(c)
        c.sync(w.terrain)
        const d = add(x, z, a, 'Водитель', 'Эй! Это моя машина!', coats[i])
        d.car = c
        d.m.root.visible = false
        this.drivers.push(d)
      }
      for (let i = 0; i < (j ? 6 : 15); i++) {
        const u = ((i + 0.18) / (j ? 6 : 15)) * path.length,
          side = (j ? 4.7 : 6.11) * (i % 2 ? -1 : 1)
        const { x, z, a } = sample(path, u, side)
        if (w.physics.hit(x, z, 0.51)) continue
        const o = add(x, z, a, 'Прохожий', lines[i % 4], coats[(i + j) % coats.length])
        Object.assign(o, { path, u, side, dir: 1, pace: 0.87 + rng() * 0.76 })
      }
    }
    this.initial = this.people.map((o) => ({ ...o }))
  }
  reset() {
    this.initial.forEach((v, i) => Object.assign(this.people[i], v))
  }
  eject(car, silent = false) {
    const d = this.drivers.find((p) => p.car === car)
    if (!d) return
    d.m.root.visible = true
    d.x = car.x + cos(car.a) * 1.7
    d.z = car.z - sin(car.a) * 1.7
    d.a = car.a - PI / 2
    d.car = null
    d.alert = silent ? 0 : 3
    car.traffic = false
    car.speed = 0
  }
  step(dt, p) {
    const road = this.w.physics
    for (const c of this.cars)
      if (c.traffic) {
        const far = dist(p, c) > 240
        let interval = dt
        if (far) {
          c.delay = (c.delay || 0) + dt
          if (c.delay < 0.1) continue
          interval = c.delay
          c.delay = 0
        }
        const near = !far && dist(p, c) < 6.4
        const u = c.u + c.dir * c.cruise * interval,
          q = sample(c.path, u, c.dir * c.lane)
        if (near || road.carHit(c, q.x, q.z, c.a)) {
          c.speed = 0
          c.stuck += interval
        } else {
          c.x = q.x
          c.z = q.z
          c.u = u
          c.stuck = 0
          c.a += angleDiff(q.a + (c.dir < 0 ? PI : 0), c.a) * Math.min(1, interval * 9)
          c.speed = c.cruise
        }
        if (c.u <= 6 || c.u >= c.path.length - 6 || c.stuck > 4) {
          c.dir *= -1
          c.u = clamp(c.u, 7, c.path.length - 7)
          c.stuck = 0
        }
        if (!far) c.sync(this.w.terrain, dt)
      }
    let active = 0
    for (const n of this.people) {
      const d = dist(n, p)
      n.m.root.visible = !n.car && d < 105 && active < 18
      if (!n.m.root.visible) continue
      active++
      const car = this.cars.find((c) => dist(n, c) < c.l * 0.55)
      let speed = 0
      n.alert = Math.max(0, n.alert - dt)
      if (car || d < 0.94) {
        const from = car || p,
          a = atan2(n.x - from.x, n.z - from.z)
        const x = n.x + sin(a) * dt * 4,
          z = n.z + cos(a) * dt * 4
        if (!road.hit(x, z, 0.28, null, 0, true)) {
          n.x = x
          n.z = z
        }
        n.alert = 1
      } else if (d < 4.2 || n.alert > 0) n.a = atan2(p.x - n.x, p.z - n.z)
      else if (n.path) {
        const u = n.u + n.dir * n.pace * dt,
          q = sample(n.path, u, n.side)
        if (u < 1 || u >= n.path.length - 1 || road.hit(q.x, q.z, 0.28)) n.dir *= -1
        else {
          const a = atan2(q.x - n.x, q.z - n.z)
          n.x += sin(a) * dt * n.pace
          n.z += cos(a) * dt * n.pace
          n.a = a
          n.u = u
          speed = n.pace
        }
      }
      n.y = this.w.terrain.height(n.x, n.z) + 0.094
      n.m.pose(n, speed, dt)
    }
  }
}
