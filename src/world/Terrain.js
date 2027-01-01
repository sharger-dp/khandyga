import { gps } from '../geo/projection.js'
import { clamp, contains } from '../geo/MapImporter.js'
import dem from '../geo/dem.json' with { type: 'json' }
const { w, heights, x0, y0 } = dem
// Smooth the DSM twice to attenuate rooftops. Ground and road samples use one height function.
let h = Float32Array.from(heights, (v) => v * 0.1 - 111)
for (let n = 0; n < 3; n++) {
  let out = h.slice()
  for (let i = w + 1; i < h.length - w - 1; i++)
    out[i] = (h[i] * 4 + h[i - 1] + h[i + 1] + h[i - w] + h[i + w]) * 0.125
  h = out
}
const [lon, lat] = gps([0, 0]),
  [e, s] = gps([1, 1])
const X = (lon - 135) * 1800 - x0,
  Z = (63 - lat) * 3600 - y0,
  sx = (e - lon) * 1800,
  sz = (lat - s) * 3600
export function elevation(x, z) {
  const u = clamp(X + x * sx, 0, w - 1.01),
    v = clamp(Z + z * sz, 0, w - 1.01),
    i = Math.floor(u) + Math.floor(v) * w,
    a = u % 1,
    b = v % 1
  return (h[i] * (1 - a) + h[i + 1] * a) * (1 - b) + (h[i + w] * (1 - a) + h[i + w + 1] * a) * b
}
export class Terrain {
  constructor(map) {
    this.map = map
    this.bank = map.bank.filter((p) => p[0] > -1200)
  }
  shore(x) {
    const b = this.bank
    for (let i = 1; i < b.length; i++)
      if (x <= b[i][0]) {
        const [u, v] = b[i - 1],
          [a, c] = b[i]
        return v + ((x - u) * (c - v)) / (a - u || 1)
      }
    return b.at(-1)[1] + (x - b.at(-1)[0]) * 3
  }
  height(x, z) {
    const d = this.shore(x) - z
    const land = Math.max(0.55, elevation(x, z))
    return d < 0 ? -0.4 : d < 54 ? 0.04 + ((land - 0.04) * d) / 54 : land
  }
  blocked(x, z) {
    const [l, t, r, b] = this.map.bounds
    return x < l || z < t || x > r || z > b || z >= this.shore(x) - 1
  }
  wet(x, z) {
    return this.map.water.some(
      (w) => x >= w.left && x <= w.right && z >= w.top && z <= w.bottom && contains(w.pts, x, z),
    )
  }
}
