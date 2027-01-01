import * as T from 'three'
import { random } from '../geo/MapImporter.js'
export const white = 0xe6f1fa
// Facets and low hanging boughs share a silhouette with their snow caps.
function conifer() {
  const pos = [],
    n = 18
  function point(i, t) {
    const a = (i / n) * Math.PI * 2,
      r = (i % 2 ? 0.334 : 0.5) * (1 - t) * (1 + 0.09 * Math.sin(5 * a))
    return [r * Math.cos(a), t - 0.5 + (i % 2 ? 0.135 : 0) * (1 - t), r * Math.sin(a)]
  }
  for (let i = 0; i < n; i++) {
    const a = point(i, 0),
      b = point(i + 1, 0),
      c = point(i, 0.48),
      d = point(i + 1, 0.48)
    pos.push(...a, ...c, ...b, ...c, ...d, ...b, ...c, 0, 0.5, 0, ...d, ...b, 0, -0.35, 0, ...a)
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geom.computeVertexNormals()
  return geom
}
const shapes = {
  box: new T.BoxGeometry(),
  pine: conifer(),
  rock: new T.DodecahedronGeometry(0.5),
  post: new T.CylinderGeometry(0.5, 0.5, 1, 7),
}
export const matte = new T.MeshLambertMaterial()
export const warm = new T.MeshBasicMaterial({ color: 0xffdd9d })
const tmp = new T.Object3D(),
  col = new T.Color()
export class Batch {
  constructor(scene) {
    this.scene = scene
    this.groups = new Map()
    this.lod = []
  }
  add(shape, x, y, z, w, h, d, c, rot = 0, tier = 0, tilt = 0, roll = 0) {
    const block = tier === 2 ? 54 : tier === 1 ? 98 : 165
    const i = Math.floor(x / block),
      j = Math.floor(z / block),
      key = [i, j, shape, tier, c === 'lit'].join(':')
    let g = this.groups.get(key)
    if (!g)
      this.groups.set(
        key,
        (g = {
          shape,
          x: (i + 0.5) * block,
          z: (j + 0.5) * block,
          tier,
          block,
          lit: c === 'lit',
          matrices: [],
          colors: [],
        }),
      )
    tmp.position.set(x, y, z)
    tmp.rotation.set(tilt, rot, roll, 'YXZ')
    tmp.scale.set(w, h, d)
    tmp.updateMatrix()
    g.matrices.push(...tmp.matrix.elements)
    g.colors.push(c === 'lit' ? 0xffffff : c)
  }
  box(...args) {
    this.add('box', ...args)
  }
  flush() {
    for (const g of this.groups.values()) {
      const mesh = new T.InstancedMesh(shapes[g.shape], g.lit ? warm : matte, g.colors.length)
      mesh.instanceMatrix.array.set(g.matrices)
      g.colors.forEach((v, i) => mesh.setColorAt(i, col.set(v)))
      mesh.receiveShadow = !g.lit
      mesh.castShadow = !g.lit && g.tier < 2
      mesh.computeBoundingSphere()
      this.scene.add(mesh)
      this.lod.push({ mesh, x: g.x, z: g.z, r: [510, 180, 76][g.tier] + g.block * 0.69 })
    }
    this.groups.clear()
  }
  update(x, z, scale = 1) {
    for (const g of this.lod) g.mesh.visible = (x - g.x) ** 2 + (z - g.z) ** 2 < (g.r * scale) ** 2
  }
}
// Triangles with shared vertex colour material. One draw call per spatial group.
export class Triangles {
  constructor() {
    this.pos = []
    this.colors = []
    this.uv = []
  }
  tri(a, b, c, color, uv) {
    this.pos.push(...a, ...b, ...c)
    col.set(color)
    for (let i = 0; i < 3; i++) this.colors.push(col.r, col.g, col.b)
    if (uv) this.uv.push(...uv)
  }
  quad(a, b, c, d, color, v, u) {
    this.tri(a, b, d, color, v == null ? null : [0, v, 1, v, 0, u])
    this.tri(b, c, d, color, v == null ? null : [1, v, 1, u, 0, u])
  }
  mesh(scene, mat = walls) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    if (this.uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.computeVertexNormals()
    const m = new T.Mesh(g, mat)
    m.receiveShadow = true
    m.castShadow = mat === walls
    scene.add(m)
    return m
  }
}
export const walls = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
export function paint(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
const labels = new Map()
export function sign(parent, word, bg, x, y, z, w, h, ang = 0, fg = '#fff') {
  const key = [word, bg, fg].join('|')
  if (!labels.has(key)) {
    const tex = paint(512, 128, (g, W, H) => {
      g.fillStyle = bg
      g.fillRect(0, 0, W, H)
      g.fillStyle = fg
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.font = '900 83px Arial'
      g.fillText(word, W / 2, H * 0.54, W - 33)
    })
    labels.set(key, new T.MeshBasicMaterial({ map: tex }))
  }
  const m = new T.Mesh(new T.PlaneGeometry(w, h), labels.get(key))
  m.position.set(x, y, z)
  m.rotation.y = ang
  parent.add(m)
  return m
}
export function groundMat(road = false, order = 0) {
  const rng = random(12)
  const map = paint(512, 512, (g, w, h) => {
    g.fillStyle = road ? '#b8c2ca' : '#ebf3fa'
    g.fillRect(0, 0, w, h)
    if (road) {
      const grad = g.createLinearGradient(0, 0, w, 0)
      for (let [s, c] of [
        [0, '#e1eaf2'],
        [0.11, '#abb8c0'],
        [0.24, '#79858e'],
        [0.5, '#a9b5c2'],
        [0.76, '#798690'],
        [0.89, '#aab7bf'],
        [1, '#e1eaf2'],
      ])
        grad.addColorStop(s, c)
      g.fillStyle = grad
      g.fillRect(0, 0, w, h)
      for (let x of [88, 168, 344, 424]) {
        for (let i = 0; i < 26; i++) {
          g.fillStyle = 'rgba(55,66,79,.14)'
          g.fillRect(x + rng() * 30 - 15, 0, 1 + rng() * 5, 512)
        }
      }
      for (let i = 0; i < 2500; i++) {
        g.fillStyle = rng() > 0.5 ? '#ffffff19' : '#25334112'
        g.fillRect(rng() * w, rng() * h, 1 + rng() * 5, 1 + rng() * 55)
      }
    }
    for (let i = 0; i < 45000; i++) {
      g.fillStyle = rng() > 0.44 ? '#ffffff38' : '#4d687e16'
      g.fillRect(rng() * w, rng() * h, 1 + rng() * 3, 1 + rng() * 3)
    }
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  return new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    map,
    polygonOffset: order !== 0,
    polygonOffsetFactor: -order,
    polygonOffsetUnits: -order,
  })
}
