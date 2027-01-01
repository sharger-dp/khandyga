import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { World } from '../src/world/World.js'
import { Engine } from '../src/Engine.js'
import { Missions } from '../src/Missions.js'
import { Character, angleDiff } from '../src/actors/Character.js'
import { NPCSystem } from '../src/actors/NPC.js'
import { createCars } from '../src/actors/Cars.js'
import { Route } from '../src/geo/Route.js'
import { dist, sin, cos, atan2, importMap } from '../src/geo/MapImporter.js'
import { local, gps } from '../src/geo/projection.js'
import { save, restore, record, read } from '../src/Save.js'

// Only the canvas paint target and browser storage are stubbed. All geometry is real Three.js.
const gradient = () => ({ addColorStop() {} })
globalThis.document = {
  createElement: () => ({
    getContext: () => ({
      fillText() {},
      fillRect() {},
      createLinearGradient: gradient,
      createRadialGradient: gradient,
    }),
  }),
}
const storage = new Map()
globalThis.localStorage = { getItem: (k) => storage.get(k), setItem: (k, v) => storage.set(k, v) }
const scene = new T.Scene(),
  world = new World(scene),
  cars = createCars(scene, world)
const npc = new NPCSystem(scene, world, cars),
  jobs = new Missions(world, cars),
  route = new Route(world.map)
const player = new Character(scene, world),
  controller = { snap() {}, update() {}, yaw: 0 },
  audio = { effect() {} }
const g = Object.assign(Object.create(Engine.prototype), {
  world,
  cars,
  player,
  controller,
  jobs,
  route,
  npc,
  audio,
  hud: { toast() {} },
  tracks: { add() {} },
  elapsed: 0,
  nextSave: 4,
  nextNav: 0,
  keys: {},
})
const home = cars[0],
  truck = cars[1]
const initial = {
  hp: 100,
  player: {
    x: home.x - cos(home.a) * 1.78 - sin(home.a) * 2.65,
    z: home.z + sin(home.a) * 1.78 - cos(home.a) * 2.65,
    a: home.a + 0.18,
  },
  index: 0,
  car: -1,
  cars: cars.map(record),
  money: 500,
}
restore(g, initial)
test('WGS84, source coordinates, generated edges and elevation', () => {
  const ll = [135.5750942, 62.6477939]
  gps(local(ll)).forEach((a, i) => assert(Math.abs(a - ll[i]) < 1e-10))
  assert(world.map.buildings.length >= 400)
  for (const o of [...world.map.roads, ...world.map.buildings]) {
    assert.equal(o.original.length, o.generated.length)
    o.generated.forEach(([x, z], i) => {
      assert(Math.hypot(x - o.pts[i][0], z - o.pts[i][1]) < 0.001)
      assert(Number.isFinite(world.terrain.height(x, z)))
    })
  }
  assert(world.terrain.blocked(-699, 190))
  assert(world.terrain.height(100, -350) > 15)
  assert(!world.physics.hit(player.x, player.z))
  world.update(home.x, home.z, 1, 0)
  assert(world.terrain.tiles.some((t) => t.m.geometry === t.low))
  assert(world.terrain.tiles.some((t) => t.m.geometry === t.g))
})
test('raw OSM and manual corrections remain separate', () => {
  const map = importMap(
    {
      features: [{ id: 'p', properties: {}, geometry: { type: 'Point', coordinates: [135.575, 62.648] } }],
    },
    { offsets: { p: [12, 7] }, properties: {}, extras: [] },
  )
  assert.deepEqual(map.poi[0].original, [[0, 0]])
  assert.deepEqual(map.poi[0].pts, [[12, 7]])
})
test('mission routes free of fixed obstacles at 1 m intervals', () => {
  for (let i = 0; i < 4; i++) {
    const path = route.find(jobs.spots[i], jobs.spots[i + 1])
    assert(path.length > 3)
    for (let j = 2; j < path.length - 1; j++) {
      const p = path[j - 1],
        q = path[j],
        a = atan2(q.x - p.x, q.z - p.z)
      for (let k = 0; k < dist(p, q); k++) {
        const x = p.x + sin(a) * k,
          z = p.z + cos(a) * k
        const hit = world.physics.carHit(i < 2 ? home : truck, x, z, a)
        assert(!hit || hit.traffic, 'blocked at ' + x + ',' + z)
      }
    }
  }
})
test('walk, sprint, jump, wall collision', () => {
  const pos = { ...initial.player }
  player.update(0.1, { KeyW: true }, pos.a)
  assert(dist(player, pos) > 0.27)
  player.update(0.1, { KeyW: true, ShiftLeft: true }, pos.a)
  assert(player.speed > 6)
  player.update(0.04, { Space: true }, pos.a)
  assert(player.jump > 0)
  for (let i = 0; i < 150; i++) player.update(0.01, {}, pos.a)
  assert.equal(player.jump, 0)
  const store = world.map.buildings.find((o) => o.id === 'w1049551917')
  assert.equal(world.physics.hit(store.x, store.z), 'дом')
  restore(g, initial)
})
test('five vehicles, throttle, brakes, reverse, steering, dynamic traffic and theft', () => {
  assert.equal(new Set(cars.map((c) => c.type)).size, 5)
  assert(truck.cargo.visible)
  for (let i = 0; i < 180; i++) home.drive(1 / 60, { KeyW: true }, world, () => {})
  assert(home.speed > 10)
  for (let i = 0; i < 120; i++) home.drive(1 / 60, { Space: true }, world, () => {})
  assert.equal(home.speed, 0)
  for (let i = 0; i < 40; i++) home.drive(1 / 60, { KeyS: true, KeyD: true }, world, () => {})
  assert(home.speed < 0 && home.turn < 0)
  restore(g, initial)
  const moving = cars.filter((c) => c.traffic),
    d = moving[0]
  for (let i = 0; i < 130; i++) npc.step(0.016, home)
  assert(moving.some((c) => dist(c, initial.cars[c.idx]) > 5))
  const driver = npc.drivers.find((n) => n.car === d)
  g.enter(d)
  assert(!d.traffic && !driver.car)
  g.exit()
  assert(!g.car)
  restore(g, initial)
  assert(d.traffic && driver.car === d)
})
test('five missions, exit, reload, unloading and final balance', () => {
  restore(g, initial)
  const step = () => g.step(1 / 60)
  g.action().use()
  step()
  assert.equal(g.car, home)
  assert.equal(jobs.index, 1)
  // Arrival fixtures skip the long stretches already validated by the route test.
  const arrive = () => {
    Object.assign(g.car, { x: jobs.target.x, z: jobs.target.z, speed: 0 })
    step()
  }
  arrive()
  assert.equal(jobs.index, 2)
  g.exit()
  assert(!g.car)
  player.place(truck.x + cos(truck.a) * 1.9, truck.z - sin(truck.a) * 1.9, truck.a)
  g.action().use()
  step()
  assert.equal(g.car, truck)
  assert.equal(jobs.index, 3)
  save(g)
  const saved = read()
  restore(g, initial)
  restore(g, saved)
  assert.equal(g.car, truck)
  assert.equal(jobs.money, 1500)
  arrive()
  assert.equal(jobs.index, 3)
  g.action().use()
  assert.equal(jobs.index, 4)
  arrive()
  assert.equal(jobs.index, 5)
  assert.equal(jobs.money, 3700)
  step()
  assert.equal(jobs.money, 3700)
  assert.equal(jobs.target, null)
})

test('continuous playthrough with traffic, driving, loading and running to the river', () => {
  restore(g, initial)
  g.elapsed = g.nextNav = 0
  g.impact = (speed, obstacle) => assert.fail('Impact: ' + (obstacle.name || obstacle) + ' ' + speed)
  const step = (keys) => {
    g.keys = keys
    g.step(1 / 60)
  }
  function follow(points, r = 7, v = 9, run = false) {
    for (const [x, z] of points) {
      let limit = 8000
      while (dist(g.active, { x, z }) > r && limit--) {
        const p = g.active,
          angle = atan2(x - p.x, z - p.z),
          err = angleDiff(angle, p.a)
        if (run) {
          controller.yaw = angle
          step({ KeyW: true, ShiftLeft: true })
        } else {
          const goal = v * (Math.abs(err) > 0.26 ? 0.67 : 1)
          step({
            KeyW: p.speed < goal,
            KeyA: err > p.turn * 0.32 + 0.003,
            KeyD: err < p.turn * 0.32 - 0.003,
            Space: p.speed > goal + 1,
          })
        }
      }
      assert(limit > 0, 'failed to reach ' + [x, z])
    }
  }
  function stop() {
    for (let i = 0; i < 100; i++) step({ Space: true })
  }
  function path(i) {
    return route
      .find(jobs.spots[i], jobs.spots[i + 1])
      .slice(2, -1)
      .map((p) => [p.x, p.z])
  }
  g.action().use()
  step({})
  assert.equal(g.car, home)
  follow(path(0), 11, 12)
  stop()
  assert.equal(jobs.index, 2)
  follow(
    [
      [246, -27],
      [329, -136],
      [367, -186],
      [403, -158],
    ],
    6,
    7,
  )
  stop()
  g.exit()
  follow([[truck.x, truck.z]], 3.8, 0, true)
  g.action().use()
  step({})
  assert.equal(g.car, truck)
  follow(path(2), 8, 7)
  stop()
  assert.equal(g.action().label, 'Разгрузить дрова')
  g.action().use()
  step({})
  g.exit()
  // Walk around the car we parked on Молодёжная.
  const returnPath = path(3).flatMap(([x, z]) =>
    Math.round(x) === 367
      ? [
          [397, -151],
          [x, z],
        ]
      : [[x, z]],
  )
  follow(returnPath, 4.5, 0, true)
  step({})
  assert.equal(jobs.index, 5)
  assert.equal(jobs.money, 3700)
})
