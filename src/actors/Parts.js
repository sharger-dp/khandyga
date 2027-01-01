import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
const material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
const unlit = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
const box = new T.BoxGeometry(),
  ball = new T.DodecahedronGeometry(0.5)
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}
// Bake rigid subassemblies into a single buffer. Articulated parts remain independent.
export class Parts {
  pieces = []
  add(g, color, x = 0, y = 0, z = 0, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0) {
    const geom = g.index ? g.toNonIndexed() : g.clone()
    geom.deleteAttribute('uv')
    geom.scale(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z)
    const n = geom.attributes.position.count,
      c = new T.Color(color),
      colors = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) c.toArray(colors, 3 * i)
    geom.setAttribute('color', new T.BufferAttribute(colors, 3))
    this.pieces.push(geom)
  }
  box(...args) {
    this.add(box, ...args)
  }
  oval(...args) {
    this.add(ball, ...args)
  }
  tube(color, x, y, z, top, bottom, h, n = 9, rx = 0, ry = 0, rz = 0) {
    this.add(new T.CylinderGeometry(top, bottom, h, n), color, x, y, z, 1, 1, 1, rx, ry, rz)
  }
  bake(parent, mat = material) {
    const m = new T.Mesh(mergeGeometries(this.pieces), mat === true ? unlit : mat)
    m.castShadow = mat !== true
    m.receiveShadow = true
    parent.add(m)
    this.pieces = []
    return m
  }
}
