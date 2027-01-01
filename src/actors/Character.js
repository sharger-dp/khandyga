import * as T from 'three'
import { group, Parts } from './Parts.js'
import { sin, cos, PI, hypot } from '../geo/MapImporter.js'
export function angleDiff(a, b) {
  return Math.atan2(sin(a - b), cos(a - b))
}
export function person(scene, coat = 0xe07127, hat = 0x203043, player = false) {
  const root = group(scene),
    body = group(root),
    legs = [],
    arms = [],
    p = new Parts()
  if (player) {
    const shadow = new T.Mesh(
      new T.CircleGeometry(0.33, 12),
      new T.MeshBasicMaterial({
        color: 0x1c3548,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -9,
        polygonOffsetUnits: -6,
      }),
    )
    shadow.rotation.x = -PI / 2
    shadow.position.y = 0.006
    root.add(shadow)
    root.userData.shadow = shadow
  }
  const dark = 0x1d2b37,
    boot = 0x20232b,
    skin = 0xc68762,
    fluff = 0xd4ac7d
  // Parka, padded hood, knitted cap and scarf
  p.tube(coat, 0, 1.1, 0, 0.24, 0.254, 0.59, 10)
  p.oval(coat, 0, 1.345, 0, 0.6, 0.39, 0.45)
  p.tube(dark, 0, 0.84, 0, 0.246, 0.253, 0.066)
  p.tube(dark, 0, 1.49, 0, 0.195, 0.22, 0.115)
  p.oval(skin, 0, 1.639, 0.029, 0.357, 0.402, 0.36)
  p.oval(fluff, 0, 1.446, -0.115, 0.57, 0.3, 0.45)
  p.oval(coat, 0, 1.397, -0.14, 0.525, 0.296, 0.45)
  p.tube(hat, 0, 1.794, 0, 0.137, 0.199, 0.172, 12)
  p.tube(hat, 0, 1.732, 0, 0.213, 0.206, 0.083, 12)
  p.tube(0xb9c3c4, 0, 1.758, 0, 0.213, 0.213, 0.018, 12)
  p.box(dark, 0, 1.124, 0.237, 0.035, 0.525, 0.023)
  p.box(0x9a5d44, 0, 1.619, 0.197, 0.057, 0.063, 0.046)
  for (let s of [-1, 1]) {
    p.box(boot, s * 0.074, 1.66, 0.182, 0.047, 0.021, 0.022)
    p.box(dark, s * 0.15, 1.055, 0.186, 0.12, 0.038, 0.06, 0, 0, s * 0.67)
  }
  if (player) {
    p.box(0x223547, 0, 1.16, -0.236, 0.374, 0.492, 0.184)
    p.box(0x344c5c, 0, 1.06, -0.332, 0.323, 0.21, 0.057)
    p.box(0x192837, 0, 1.299, -0.334, 0.387, 0.104, 0.059)
    p.box(0xf6b542, 0, 1.26, -0.369, 0.101, 0.072, 0.013)
    for (const s of [-1, 1]) p.box(dark, s * 0.18, 1.29, 0.17, 0.049, 0.4, 0.083, 0, 0, -s * 0.13)
  }
  p.bake(body)
  for (const s of [-1, 1]) {
    const leg = group(body, 0.126 * s, 0.869),
      arm = group(body, 0.276 * s, 1.368)
    p.tube(0x293d53, 0, -0.344, 0, 0.128, 0.09, 0.714, 8)
    p.tube(boot, 0, -0.69, 0, 0.103, 0.112, 0.187, 8)
    p.box(boot, 0, -0.783, 0.046, 0.202, 0.16, 0.315)
    p.box(0x12161a, 0, -0.84, 0.045, 0.216, 0.047, 0.328)
    p.bake(leg)
    legs.push(leg)
    p.tube(coat, 0, -0.238, 0, 0.118, 0.089, 0.51, 9, -0.15)
    p.tube(0xf6dc9e, 0, -0.36, 0.017, 0.106, 0.102, 0.049, 9, -0.15)
    p.oval(dark, 0, -0.559, 0.104, 0.178, 0.245, 0.18)
    p.bake(arm)
    arm.rotation.z = 0.1 * s
    arms.push(arm)
  }
  let phase = 0
  return {
    root,
    pose(motion, speed, dt, jump = 0) {
      if (player) root.userData.shadow.position.y = 0.006 - jump
      root.position.set(motion.x, motion.y, motion.z)
      root.rotation.y = motion.a
      phase += speed * dt * 2.35
      const k = Math.min(1, speed * 0.38)
      const swing = jump ? 0.43 : sin(phase) * k * 0.72
      body.position.y = jump ? 0 : Math.abs(cos(phase)) * 0.048 * k
      legs[0].rotation.x = swing
      legs[1].rotation.x = -swing
      arms[0].rotation.x = -swing * 0.78 - 0.12 - jump * 0.35
      arms[1].rotation.x = swing * 0.78 - 0.12 - jump * 0.35
    },
  }
}
export class Character {
  constructor(scene, world) {
    this.world = world
    this.model = person(scene, undefined, undefined, true)
    this.vy = this.jump = this.speed = this.a = 0
    this.hp = 100
  }
  place(x, z, a) {
    this.x = x
    this.z = z
    this.a = a
    this.vy = this.jump = this.speed = 0
    this.update(0.001, {}, a)
  }
  update(dt, keys, yaw) {
    const f = +!!keys.KeyW - !!keys.KeyS,
      l = +!!keys.KeyA - !!keys.KeyD
    const speed = f || l ? (keys.ShiftLeft || keys.ShiftRight ? 6.7 : 3.05) : 0
    const prevX = this.x,
      prevZ = this.z
    if (speed) {
      const a = yaw + Math.atan2(l, f)
      this.a += angleDiff(a, this.a) * Math.min(1, dt * 15)
      this.world.physics.walk(this, sin(a) * speed * dt, cos(a) * speed * dt, this.jump)
    }
    if (keys.Space && this.jump === 0) {
      this.vy = 5.1
      keys.Space = false
    }
    this.vy -= 13 * dt
    this.jump = Math.max(0, this.jump + this.vy * dt)
    if (!this.jump) this.vy = 0
    this.y = this.world.terrain.height(this.x, this.z) + 0.094 + this.jump
    this.speed = hypot(prevX - this.x, prevZ - this.z) / dt
    this.model.pose(this, this.speed, dt, this.jump)
  }
}
