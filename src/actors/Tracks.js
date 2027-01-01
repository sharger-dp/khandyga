import * as T from 'three'
import { dist, sin, cos } from '../geo/MapImporter.js'
export class Tracks {
  constructor(scene) {
    this.index = 0
    this.length = 460
    const g = new T.BufferGeometry()
    this.pos = new T.BufferAttribute(new Float32Array(this.length * 18), 3).setUsage(T.DynamicDrawUsage)
    g.setAttribute('position', this.pos)
    const m = new T.Mesh(
      g,
      new T.MeshBasicMaterial({
        color: 0x415161,
        transparent: true,
        opacity: 0.32,
        side: T.DoubleSide,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -8,
        polygonOffsetUnits: -6,
      }),
    )
    m.frustumCulled = false
    scene.add(m)
  }
  reset() {
    this.last = null
    this.pos.array.fill(0)
    this.pos.needsUpdate = true
  }
  add(c, terrain) {
    if (this.last && this.last.id === c.idx && dist(c, this.last) < 0.43) return
    const sample = { x: c.x, z: c.z, id: c.idx, edges: [] }
    for (const s of [-1, 1]) {
      const edge = []
      for (const u of [-0.11, 0.11]) {
        const d = (c.w / 2 - 0.1) * s + u,
          x = c.x + cos(c.a) * d - (sin(c.a) * c.base) / 2,
          z = c.z - sin(c.a) * d - (cos(c.a) * c.base) / 2
        edge.push([x, terrain.height(x, z) + 0.096, z])
      }
      if (this.last && this.last.id === c.idx && dist(c, this.last) < 3) {
        const [a, b] = this.last.edges[sample.edges.length]
        this.pos.array.set([...a, ...b, ...edge[0], ...edge[0], ...b, ...edge[1]], this.index * 18)
        this.index = (this.index + 1) % this.length
        this.pos.needsUpdate = true
      }
      sample.edges.push(edge)
    }
    this.last = sample
  }
}
