import * as T from 'three'
import { Triangles, groundMat } from './Geometry.js'
import { elevation } from './Terrain.js'
import { random } from '../geo/MapImporter.js'
export function landscape(scene, terrain) {
  const rng = random(783)
  const ground = groundMat()
  terrain.tiles = []
  // Keep the triangle size small near the settlement, and use coarser rings farther out.
  for (let a = -4; a < 4; a++)
    for (let b = -4; b < 4; b++) {
      const g = new T.PlaneGeometry(300, 300, 50, 50).rotateX(-Math.PI / 2)
      const pos = g.attributes.position,
        colors = [],
        uv = g.attributes.uv
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) + a * 300 + 150,
          z = pos.getZ(i) + b * 300 + 150,
          h = terrain.height(x, z)
        pos.setXYZ(i, x, h, z)
        uv.setXY(i, x / 9, z / 9)
        const f = 0.94 + rng() * 0.06
        colors.push(f, f, 1)
      }
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
      g.computeVertexNormals()
      const m = new T.Mesh(g, ground)
      m.receiveShadow = true
      scene.add(m)
      const low = new T.PlaneGeometry(300, 300, 10, 10).rotateX(-Math.PI / 2)
      const aPos = low.attributes.position,
        aUV = low.attributes.uv,
        simple = []
      for (let i = 0; i < aPos.count; i++) {
        const k = Math.floor(i / 11) * 5 * 51 + (i % 11) * 5
        aPos.setXYZ(i, pos.getX(k), pos.getY(k), pos.getZ(k))
        aUV.setXY(i, uv.getX(k), uv.getY(k))
        simple.push(0.97, 0.97, 1)
      }
      low.setAttribute('color', new T.Float32BufferAttribute(simple, 3))
      low.computeVertexNormals()
      terrain.tiles.push({ m, g, low, x: a * 300 + 150, z: b * 300 + 150 })
    }
  const water = new Triangles()
  const bank = terrain.map.bank
  for (let i = 1; i < bank.length; i++) {
    const [x, z] = bank[i - 1],
      [u, v] = bank[i]
    water.quad([x, 0.07, z], [u, 0.07, v], [u, 0, 4000], [x, 0, 4000], 0x70a7c3)
  }
  water.mesh(scene)
  const ice = new Triangles()
  for (const w of terrain.map.water) {
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(
      w.pts.map((p) => new T.Vector2(...p)),
      [],
    )) {
      const at = (i) => {
        const [x, z] = w.pts[i]
        return [x, terrain.height(x, z) + 0.14, z]
      }
      ice.tri(at(a), at(b), at(c), 0x9bc7e0)
    }
  }
  ice.mesh(scene)
  const hills = new Triangles()
  for (let layer = 0; layer < 3; layer++) {
    let last
    for (let i = 0; i <= 140; i++) {
      const a = (i / 140) * Math.PI * 2,
        r = 1550 + layer * 470,
        x = r * Math.sin(a),
        z = r * Math.cos(a)
      const h =
        elevation(x, z) + 45 + layer * 60 + (Math.sin(a * 7) + Math.cos(a * 12) + 2) * 28 + rng() * 50
      const row = [
        [x, -65, z],
        [x * 0.98, h - 32, z * 0.98],
        [x, h, z],
      ]
      if (last) {
        hills.quad(last[0], last[1], row[1], row[0], 0x65819a)
        hills.quad(last[1], last[2], row[2], row[1], 0xb0c3d6)
      }
      last = row
    }
  }
  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    fog: false,
    side: T.DoubleSide,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  })
  hills.mesh(scene, mat).renderOrder = -1
  return mat
}
