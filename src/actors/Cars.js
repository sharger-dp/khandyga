import * as T from 'three'
import { Parts, group } from './Parts.js'
import { sign, paint } from '../world/Geometry.js'
import { PI, clamp, sin, cos, hypot, closest, dist } from '../geo/MapImporter.js'
export const fleet = [
  // name, width, length, wheel radius, body top, cabin top, acceleration, top speed, steering, color
  ['ВАЗ-2107', 1.68, 4.14, 0.321, 0.95, 1.46, 5.3, 34, 0.59, 0xe3462d],
  ['ВАЗ-2114', 1.69, 4.1, 0.318, 0.96, 1.45, 7.2, 39, 0.63, 0x297986],
  ['Toyota Land Cruiser', 1.98, 4.89, 0.43, 1.23, 1.91, 7.8, 43, 0.5, 0xe8e5d7],
  ['УАЗ-469', 1.83, 4.12, 0.406, 1.16, 1.99, 4.6, 27, 0.64, 0x667052],
  ['Грузовик', 2.37, 6.65, 0.53, 1.72, 2.84, 3.55, 24, 0.46, 0xd66a25],
]
const black = 0x171e27,
  steel = 0xa3adb0,
  chrome = 0xd4dce1,
  rubber = 0x15191e,
  glass = 0x294154
const windows = new T.MeshPhongMaterial({
  color: 0x9ec2d5,
  vertexColors: true,
  transparent: true,
  opacity: 0.6,
  depthWrite: false,
  shininess: 54,
  specular: 0x8eacc3,
  side: T.DoubleSide,
})
let shade
function contact(root, w, l) {
  if (!shade) {
    shade = new T.MeshBasicMaterial({
      map: paint(128, 128, (g) => {
        const grad = g.createRadialGradient(64, 64, 5, 64, 64, 64)
        grad.addColorStop(0, '#102233bc')
        grad.addColorStop(0.64, '#15253886')
        grad.addColorStop(1, '#12273a00')
        g.fillStyle = grad
        g.fillRect(0, 0, 128, 128)
      }),
      transparent: true,
      depthWrite: false,
    })
  }
  const m = new T.Mesh(new T.PlaneGeometry(w * 1.76, l * 1.55), shade)
  m.rotation.x = -PI / 2
  m.position.y = 0.019
  root.add(m)
}
export class Car {
  constructor(scene, type, x, z, a, color, idx = 0) {
    const [name, w, l, r, b, h, acc, top, steer, paintColor] = fleet[type]
    Object.assign(this, {
      type,
      x,
      z,
      a,
      name,
      w,
      l,
      r,
      acc,
      top,
      steer,
      speed: 0,
      turn: 0,
      spin: 0,
      traffic: false,
      idx,
    })
    const truck = type === 4,
      van = type >= 2,
      uaz = type === 3,
      classic = type === 0
    const root = (this.root = group(scene)),
      body = (this.body = group(root)),
      p = new Parts(),
      c = color || paintColor
    const L = l / 2,
      W = w / 2,
      bumper = classic ? chrome : black
    const wheelbase = (this.base = l * (truck ? 0.59 : 0.635))
    const front = truck ? L - 0.05 : classic ? 0.92 : van ? 1.13 : 1.04,
      rear = truck ? L - 1.94 : classic ? -1.27 : -L + 0.2
    const f = front - (classic ? 0.43 : truck ? 0.19 : uaz ? 0.19 : 0.68),
      back = rear + (classic ? 0.36 : van ? 0.09 : 0.44),
      roof = van ? 0.92 : 0.88
    // Eight-point cross sections with bevelled corners
    function shell(rows, color) {
      const pts = [],
        g = new T.BufferGeometry()
      let prev
      for (const [y, half, min, max, cut] of rows) {
        const row = [
          [-half + cut, y, min],
          [half - cut, y, min],
          [half, y, min + cut],
          [half, y, max - cut],
          [half - cut, y, max],
          [-half + cut, y, max],
          [-half, y, max - cut],
          [-half, y, min + cut],
        ]
        if (prev)
          for (let i = 0; i < 8; i++) {
            const j = (i + 1) % 8
            pts.push(...prev[i], ...prev[j], ...row[i], ...row[i], ...prev[j], ...row[j])
          }
        prev = row
      }
      for (let i = 1; i < 7; i++) pts.push(...prev[0], ...prev[i], ...prev[i + 1])
      g.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
      g.computeVertexNormals()
      p.add(g, color)
    }
    p.box(black, 0, r + 0.01, 0, w * 0.85, 0.24, l * 0.92)
    shell(
      [
        [r * 0.98, W * 0.94, truck ? rear : -L + 0.09, L - 0.09, 0.09],
        [b - 0.12, W, truck ? rear : -L, L, classic ? 0.045 : 0.14],
        [b, W * 0.97, truck ? rear : -L + 0.03, L - 0.055, 0.1],
      ],
      c,
    )
    const belt = b + 0.015
    p.bake(body)
    shell(
      [
        [belt, W * 0.966, rear, front, 0.075],
        [h - 0.095, W * roof, back, f, 0.08],
      ],
      glass,
    )
    const pane = p.bake(body, windows)
    pane.castShadow = false
    const chairY = b + (h - b) * 0.19,
      chairZ = truck ? rear + 0.55 : front - 0.97
    for (const s of [-1, 1]) {
      const X = s * w * 0.234
      p.box(0x263038, X, chairY, chairZ, w * 0.35, (h - b) * 0.51, 0.115, -0.1)
      p.box(0x18202b, X, b + (h - b) * 0.52, chairZ - 0.05, w * 0.19, 0.14, 0.12)
    }
    p.box(0x202c36, 0, b + 0.03, front - 0.16, w * 0.89, 0.13, 0.26)
    p.tube(black, w * 0.234, b + 0.19, front - 0.38, 0.153, 0.153, 0.041, 12, PI * 0.32)
    p.bake(body)
    const driverY = b + (h - b) * 0.48
    p.oval(0x293f51, w * 0.234, chairY, chairZ + 0.22, 0.45, 0.32, 0.31)
    p.oval(0xc18965, w * 0.234, driverY, chairZ + 0.23, 0.28, 0.32, 0.29)
    p.tube(0x192c35, w * 0.234, driverY + 0.125, chairZ + 0.23, 0.12, 0.17, 0.092)
    this.driver = p.bake(body)
    this.driver.visible = false
    shell(
      [
        [h - 0.1, W * roof + 0.023, back - 0.045, f + 0.035, 0.09],
        [h, W * roof - 0.018, back, f, 0.09],
      ],
      uaz ? 0x423e32 : c,
    )
    p.box(0xd0dfeb, 0, h + 0.006, (back + f) / 2, w * roof * 0.88, 0.028, (f - back) * 0.93)
    p.box(black, 0, b + 0.01, (front + rear) / 2, w * 0.986, 0.042, front - rear)
    p.box(bumper, 0, r + 0.098, L, w + 0.033, 0.155, 0.171)
    p.box(bumper, 0, r + 0.098, -L, w + 0.033, 0.155, 0.171)
    p.box(black, 0, b - 0.215, L - 0.013, w * 0.93, 0.296, 0.073)
    for (let i = 0; i < 5; i++)
      p.box(classic ? chrome : steel, 0, b - 0.338 + i * 0.057, L + 0.032, w * 0.47, 0.019, 0.035)
    p.box(chrome, 0, b - 0.204, L + 0.067, 0.11, 0.143, 0.022)
    p.box(black, 0, b - 0.238, -L, w * 0.92, 0.28, 0.05)
    for (const s of [-1, 1]) {
      const X = s * W
      for (const [z1, z2] of [
        [rear, back],
        [front, f],
        [(front + rear) * 0.5, (front + rear) * 0.5],
      ]) {
        const dy = h - b - 0.046,
          dz = z2 - z1
        p.box(
          z1 === rear || z1 === front ? c : black,
          (s * W * (roof + 0.969)) / 2,
          (h + b - 0.061) / 2,
          (z1 + z2) * 0.5,
          0.079,
          hypot(dy, dz),
          0.092,
          Math.atan2(dz, dy),
          0,
          (s * (0.971 - roof) * W) / dy,
        )
      }
      p.box(
        steel,
        X * 0.994,
        b - 0.039,
        truck ? (rear + L) * 0.5 : 0,
        0.031,
        0.042,
        truck ? 1.78 : l - 0.36,
      )
      p.box(black, X, r + 0.166, truck ? L - 0.92 : 0, 0.041, 0.087, truck ? 1.6 : l - 0.22)
      const z = front - 0.3
      p.box(black, X * 1.065, b + 0.071, z, 0.231, 0.076, 0.087)
      p.box(classic ? steel : black, X * 1.128, b + 0.142, z, 0.18, 0.142, 0.112)
      p.box(0x638497, X * 1.128, b + 0.142, z - 0.062, 0.153, 0.104, 0.018)
      if (!truck) {
        for (let i = 0; i < 2; i++) {
          const u = rear + ((i + 0.19) * (front - rear)) / 2
          p.box(black, X, b - 0.145, u, 0.043, 0.049, 0.182)
          p.box(0x393841, X * 0.999, (r + b) / 2, u - 0.16, 0.015, b - r - 0.11, 0.015)
        }
      }
      if (type === 2) p.box(black, X * 0.78, h + 0.073, -0.38, 0.064, 0.08, 2.66)
    }
    if (truck) {
      const len = l - 2.19
      p.box(0x3e5963, 0, 1.23, -1.03, w, 0.26, len)
      p.box(0x45535b, 0, 1.69, -L + 0.055, w, 0.86, 0.12)
      for (let s of [-1, 1]) {
        for (let i = 0; i < 4; i++)
          p.box(0x557483, s * (W - 0.05), 1.46 + i * 0.18, -1.03, 0.095, 0.154, len)
        for (let k = 0; k < 5; k++) p.box(black, s * W, 1.67, -L + 0.12 + k * 1.03, 0.072, 0.85, 0.063)
      }
      p.bake(body)
      for (let z of [-2.26, -0.97, 0.36])
        for (let s of [-1, 1]) {
          p.box(0xaa784b, 0.524 * s, 1.92, z, 0.97, 1.18, 1.17)
          for (let k of [-0.32, 0.32]) p.box(0x654b36, 0.524 * s + k, 1.92, z, 0.063, 1.21, 1.23)
        }
    }
    if (uaz) {
      p.tube(black, 0.23, 1.17, -L - 0.13, 0.39, 0.39, 0.26, 16, PI / 2)
      p.tube(steel, 0.23, 1.17, -L - 0.28, 0.21, 0.21, 0.045, 12, PI / 2)
    }
    if (truck) this.cargo = p.bake(body)
    else p.bake(body)
    for (const s of [-1, 1]) {
      if (uaz) p.tube(0xffedb5, 0.689 * s, b - 0.202, L + 0.044, 0.134, 0.134, 0.072, 12, PI / 2)
      else p.box(0xffefc6, s * W * 0.682, b - 0.197, L + 0.048, w * 0.18, 0.18, 0.062)
      p.box(0xf89122, s * W * 0.884, b - 0.198, L + 0.038, w * 0.043, 0.175, 0.064)
      p.box(0xd02023, s * W * 0.69, b - 0.23, -L - 0.043, w * 0.214, 0.199, 0.037)
      p.box(0xff9635, s * W * 0.8, b - 0.155, -L - 0.066, w * 0.085, 0.056, 0.03)
      p.box(0xf6dec3, s * W * 0.563, b - 0.205, -L - 0.065, w * 0.052, 0.13, 0.025)
    }
    p.bake(body, true)
    const stop = new Parts()
    for (let s of [-1, 1]) stop.box(0xff3d26, s * W * 0.69, b - 0.236, -L - 0.072, w * 0.142, 0.106, 0.019)
    this.brake = stop.bake(body, true)
    this.brake.visible = false
    const plate = ['К 707 ХА 14', 'В 114 ТМ 14', 'А 500 СА 14', 'О 469 РХ 14', 'Т 026 МР 14'][type]
    for (let s of [-1, 1])
      sign(
        body,
        plate,
        '#e1e6e3',
        0,
        s < 0 ? b - 0.235 : r + 0.088,
        s * (L + 0.101),
        0.52,
        0.118,
        s < 0 ? PI : 0,
        '#16202a',
      )
    this.wheels = []
    for (const s of [-1, 1])
      for (const end of truck ? [-1, -0.38, 1] : [-1, 1]) {
        const wheel = group(root, s * (W - 0.081), r, (end * wheelbase) / 2)
        const thick = r * 0.658
        p.tube(rubber, 0, 0, 0, r, r, thick, 18, 0, 0, PI / 2)
        const face = s * (thick * 0.5 + 0.011)
        p.tube(steel, face, 0, 0, r * 0.63, r * 0.63, 0.033, 16, 0, 0, PI / 2)
        p.tube(black, face * 1.15, 0, 0, r * 0.493, r * 0.493, 0.02, 16, 0, 0, PI / 2)
        p.tube(chrome, face * 1.26, 0, 0, r * 0.24, r * 0.24, 0.039, 10, 0, 0, PI / 2)
        for (let i = 0; i < 4; i++) p.box(steel, face * 1.2, 0, 0, 0.03, 0.046, r, (i * PI) / 4)
        p.bake(wheel)
        wheel.userData.front = end === 1
        this.wheels.push(wheel)
      }
    contact(root, w, l)
  }
  sync(terrain, dt = 0) {
    const u = sin(this.a),
      v = cos(this.a),
      Y = (f, s) => terrain.height(this.x + u * f + v * s, this.z + v * f - u * s)
    this.y = Y(0, 0) + 0.105
    this.root.position.set(this.x, this.y, this.z)
    this.root.rotation.set(
      -Math.atan2(Y(1, 0) - Y(-1, 0), 2),
      this.a,
      Math.atan2(Y(0, 1) - Y(0, -1), 2),
      'YXZ',
    )
    this.body.rotation.z = clamp(-this.turn * this.speed * 0.009, -0.071, 0.071)
    this.spin += (dt * this.speed) / this.r
    for (const wheel of this.wheels)
      wheel.rotation.set(this.spin, wheel.userData.front ? this.turn : 0, 0, 'YXZ')
  }
  drive(dt, keys, world, impact) {
    const input = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0),
      steering = (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0)
    const v = this.speed,
      mag = Math.abs(v),
      braking = v * input < 0
    this.brake.visible = !!(braking || keys.Space)
    const drag =
      (keys.Space ? 13 : input ? 0.21 : 1.25) + 0.0035 * mag * mag + (this.offroad ? mag * 0.16 : 0)
    const a = braking ? 12 : input > 0 ? this.acc : this.acc * 0.67
    this.speed = clamp(
      Math.sign(v) * Math.max(0, mag - drag * dt) + (keys.Space ? 0 : input * a * dt),
      -9,
      this.top,
    )
    this.turn += ((steering * this.steer) / (1 + mag * 0.055) - this.turn) * (1 - Math.exp(-dt * 6))
    const next =
      this.a +
      clamp((this.speed * Math.tan(this.turn)) / this.base, -1.42, 1.42) * dt * (keys.Space ? 1.43 : 1)
    const x = this.x + sin(next) * this.speed * dt,
      z = this.z + cos(next) * this.speed * dt
    const hit = world.physics.carHit(this, x, z, next)
    if (hit) {
      if (mag > 2 || hit === 'граница') impact(mag, hit)
      this.speed = -v * 0.19
      this.turn = 0
    } else {
      this.a = next
      this.x = x
      this.z = z
    }
    this.sync(world.terrain, dt)
  }
}
export function parking(world, point, type, side = -1) {
  const r = closest(world.map.roads, ...point, (q) => q.main)
  const [_, w, l] = fleet[type]
  for (const d of [r.r.width / 2 + 0.63, r.r.width / 2 + 1.7, r.r.width / 2 - 0.6, 1]) {
    for (const shift of [0, 5, -5, 9, -9]) {
      const a = r.angle,
        x = r.x + cos(a) * d * side + sin(a) * shift,
        z = r.z - sin(a) * d * side + cos(a) * shift
      if (
        !world.physics.carHit({ w, l }, x, z, a) &&
        !world.physics.hit(x - cos(a) * 1.75, z + sin(a) * 1.75, 0.4)
      )
        return { x, z, a }
    }
  }
  throw Error('Нет места для парковки ' + point)
}
export function createCars(scene, w) {
  const loc = w.map.locations
  const list = [
    [0, loc.home],
    [4, loc.truck],
    [1, [151, -95]],
    [2, [333, 45]],
    [3, [-304, 78]],
    [2, [-185, -350], 1],
    [1, [444, -126]],
    [3, [270, -254]],
    [0, [628, 260]],
    [2, [15, -204]],
    [1, [-606, -46]],
    [3, [603, -195]],
    [4, [-557, -372]],
  ]
  for (const [i, p, s] of list) {
    const { x, z, a } = parking(w, p, i, s)
    const c = new Car(scene, i, x, z, a, undefined, w.physics.cars.length)
    c.sync(w.terrain)
    w.physics.cars.push(c)
  }
  return w.physics.cars
}
