import * as T from 'three'
import { clamp, sin, cos } from './geo/MapImporter.js'
import { angleDiff } from './actors/Character.js'
export class CameraController {
  constructor(cam, world) {
    this.cam = cam
    this.world = world
    this.mode = 0
    this.yaw = 0
    this.pitch = 0
    this.offset = 0
    this.wait = 0
    this.point = new T.Vector3()
    this.focus = new T.Vector3()
  }
  rotate(x, y, car) {
    if (car) {
      this.offset -= x * 0.006
      this.wait = 1.55
    } else this.yaw -= x * 0.006
    this.pitch = clamp(this.pitch + y * 0.007, -0.95, 2.85)
  }
  snap(p) {
    this.pitch = this.offset = 0
    this.yaw = p.a
    this.reset = true
  }
  update(dt, p, driving, keys) {
    if (keys.ArrowRight || keys.ArrowLeft) this.rotate((keys.ArrowRight ? 1 : -1) * 300 * dt, 0, driving)
    if (driving) {
      this.wait -= dt
      if (this.wait < 0) this.offset *= Math.exp(-dt * 3)
      this.yaw += angleDiff(p.a + this.offset, this.yaw) * (1 - Math.exp(-dt * 5.7))
    }
    const d = driving ? [7.5, 10.8, 5.5][this.mode] + (p.l - 4) * 0.68 : [4.6, 6.6, 2.95][this.mode]
    const h =
      (driving ? [3.65, 5.65, 2.6] : [2.48, 3.8, 1.98])[this.mode] + this.pitch + (p.l > 5 ? 0.91 : 0)
    const fx = sin(this.yaw),
      fz = cos(this.yaw),
      target = p.y + (driving ? 1.2 : 1.28)
    let frac = 1
    for (let j = 0.45; j < d; j += 0.28) {
      if (
        this.world.physics.hit(
          p.x - fx * j,
          p.z - fz * j,
          0.14,
          null,
          target - p.y + ((h - 1.25) * j) / d,
          true,
        ) === 'дом'
      ) {
        frac = (j - 0.2) / d
        break
      }
    }
    const x = p.x - fx * d * frac,
      z = p.z - fz * d * frac
    const y = Math.max(this.world.terrain.height(x, z) + 0.51, target + (p.y + h - target) * frac)
    this.point.set(x, y, z)
    this.cam.position.lerp(this.point, this.reset || frac < 1 ? 1 : 1 - Math.exp(-dt * 13))
    this.focus.set(p.x + fx * 1.1, target, p.z + fz * 1.1)
    this.cam.lookAt(this.focus)
    this.reset = false
  }
}
