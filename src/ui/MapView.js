import { gps } from '../geo/projection.js'
import { clamp, dist, segment } from '../geo/MapImporter.js'
const gold = '#ffc353',
  blue = '#71edff'
function path(g, p, closed = false) {
  g.beginPath()
  g.moveTo(...p[0])
  for (let i = 1; i < p.length; i++) g.lineTo(...p[i])
  if (closed) g.closePath()
}
function circle(g, x, z, r, bg) {
  g.fillStyle = bg
  g.beginPath()
  g.arc(x, z, r, 0, Math.PI * 2)
  g.fill()
}
export class MapView {
  constructor(game) {
    this.game = game
    this.map = game.world.map
    this.mini = document.querySelector('#mini')
    this.full = document.querySelector('#chart')
    this.debug = false
    this.cx = 0
    this.cz = -95
    this.zoom = 1
    const { roads, buildings } = this.map
    this.objects = [...roads, ...buildings]
    for (const o of this.objects) {
      o.error = Math.max(
        ...o.original.map(([x, z], i) => Math.hypot(o.generated[i][0] - x, o.generated[i][1] - z)),
      )
    }
    this.max = Math.max(...this.objects.map((o) => o.error))
    this.cache = document.createElement('canvas')
    this.cache.width = this.cache.height = 3300
    const g = this.cache.getContext('2d')
    g.translate(1650, 1650)
    g.scale(1.5, 1.5)
    this.base(g)
    const f = this.full
    f.onpointerdown = (e) => {
      f.setPointerCapture(e.pointerId)
      this.drag = [e.clientX, e.clientY]
    }
    f.onlostpointercapture = () => (this.drag = null)
    f.onpointermove = (e) => {
      if (this.drag) {
        this.cx -= (e.clientX - this.drag[0]) / this.scale
        this.cz -= (e.clientY - this.drag[1]) / this.scale
        this.drag = [e.clientX, e.clientY]
      }
      this.pointer = this.where(e)
      this.draw(true)
    }
    f.onwheel = (e) => {
      e.preventDefault()
      const p = this.where(e)
      this.zoom = clamp(this.zoom * Math.exp(-e.deltaY * 0.0017), 0.7, 30)
      this.draw(true)
      const q = this.where(e)
      this.cx += p.x - q.x
      this.cz += p.z - q.z
      this.draw(true)
    }
    document.querySelector('#debug').onclick = () => this.toggle()
    document.querySelector('#center').onclick = () => {
      this.cx = 0
      this.cz = -95
      this.zoom = 1
      this.draw(true)
    }
    for (const check of document.querySelectorAll('#legend input')) check.onchange = () => this.draw(true)
  }
  toggle() {
    this.debug = !this.debug
    document.querySelector('#legend').hidden = !this.debug
    document.querySelector('#debug').classList.toggle('on', this.debug)
    this.draw(true)
  }
  where(e) {
    const r = this.full.getBoundingClientRect()
    return {
      x: (e.clientX - r.left - r.width / 2) / this.scale + this.cx,
      z: (e.clientY - r.top - r.height / 2) / this.scale + this.cz,
    }
  }
  base(g) {
    g.fillStyle = '#192832'
    g.fillRect(-1200, -1200, 2400, 2400)
    for (const w of [...this.map.woods, ...this.map.fields]) {
      path(g, w.pts, true)
      g.fillStyle = '#22403e'
      g.fill()
    }
    g.fillStyle = '#25536d'
    const bank = this.map.bank
    path(g, [...bank, [-2300, 2100]], true)
    g.fill()
    for (const w of this.map.water) {
      path(g, w.pts, true)
      g.fill()
    }
    g.lineJoin = g.lineCap = 'round'
    for (const r of this.map.roads) {
      path(g, r.generated)
      g.strokeStyle = r.main ? '#71818d' : '#3c4f5c'
      g.lineWidth = r.width + (r.main ? 4 : 1)
      g.stroke()
    }
    for (const o of this.map.buildings) {
      path(g, o.generated, true)
      g.fillStyle = '#405160'
      g.fill()
    }
  }
  overlay(g, s) {
    const checked = (id) => document.querySelector('#' + id).checked
    const p = this.pointer || this.game.active
    let best = Infinity,
      hit
    g.lineJoin = 'round'
    for (const o of this.objects) {
      const road = !!o.t.highway
      if (checked(road ? 'srcRoad' : 'srcB')) {
        path(g, o.original, !road)
        g.lineWidth = 3.5 / s
        g.strokeStyle = road ? '#63def9' : '#f3afd9'
        g.stroke()
      }
      if (checked(road ? 'simRoad' : 'simB')) {
        if (road) {
          path(g, [...o.edges.map((e) => e[0]), ...o.edges.map((e) => e[1]).reverse()], true)
          g.lineWidth = 1 / s
          g.strokeStyle = gold
          g.stroke()
        }
        path(g, o.generated, !road)
        g.lineWidth = 1.6 / s
        g.strokeStyle = road ? gold : '#77efa2'
        g.setLineDash([6 / s, 4 / s])
        g.stroke()
        g.setLineDash([])
      }
      if (o.left > p.x + best || o.right < p.x - best || o.bottom < p.z - best || o.top > p.z + best)
        continue
      for (let i = road ? 1 : 0; i < o.pts.length; i++) {
        const [x, z] = segment(p.x, p.z, o.pts.at(i - 1), o.pts[i]),
          d = Math.hypot(p.x - x, p.z - z)
        if (d < best) {
          best = d
          hit = o
        }
      }
    }
    path(g, hit.generated, !hit.t.highway)
    g.lineWidth = 2 / s
    g.strokeStyle = 'white'
    g.stroke()
    const coord = (p) =>
      gps([p.x, p.z])
        .reverse()
        .map((v) => v.toFixed(6))
        .join('  ')
    const t = hit.t
    document.querySelector('#measure').textContent = [
      'Курсор  ' + coord(p),
      'X ' + p.x.toFixed(1) + '   Z ' + p.z.toFixed(1) + ' м',
      hit.id + '  ' + (t.name || t['addr:street'] || t.building || t.highway),
      'Центр рамки  ' + coord(hit),
      'Δ вершин  ' + hit.error.toFixed(5) + ' м',
      'Максимум по карте  ' + this.max.toFixed(5) + ' м',
      'АЗС • игровое дополнение',
    ].join('\n')
  }
  draw(full = false) {
    const canvas = full ? this.full : this.mini
    if (full) {
      canvas.width = canvas.clientWidth
      canvas.height = canvas.clientHeight
    }
    const g = canvas.getContext('2d'),
      W = canvas.width,
      H = canvas.height
    const { active: p, jobs, world, cars, routePath } = this.game
    const s = full ? Math.min(W / 1770, H / 1630) * this.zoom : 1.55
    if (full) this.scale = s
    g.save()
    g.fillStyle = '#0f1b24'
    g.fillRect(0, 0, W, H)
    g.translate(W / 2, H / 2)
    g.scale(s, s)
    g.translate(full ? -this.cx : -p.x, full ? -this.cz : -p.z)
    g.drawImage(this.cache, -1100, -1100, 2200, 2200)
    if (full) {
      g.strokeStyle = '#ffffff35'
      g.lineWidth = 1 / s
      g.setLineDash([5 / s, 8 / s])
      g.strokeRect(-840, -870, 1680, 1550)
      g.setLineDash([])
      if (!this.debug) {
        g.fillStyle = '#b9def3'
        g.font = 'italic 600 ' + 19 / s + 'px Segoe UI'
        g.fillText('А Л Д А Н', -733, 399)
        const used = new Set()
        for (const r of this.map.roads.filter((r) => r.main && r.t.name)) {
          if (used.has(r.t.name)) continue
          const pts = r.pts
          let j = 1,
            d = 0
          for (let i = 1; i < pts.length; i++) {
            const len = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
            if (len > d) {
              j = i
              d = len
            }
          }
          if (d * s < 52) continue
          used.add(r.t.name)
          const [a, b] = pts[j - 1],
            [x, z] = pts[j]
          g.save()
          g.translate((a + x) / 2, (b + z) / 2)
          g.rotate(Math.atan((z - b) / (x - a || 0.01)))
          g.textAlign = 'center'
          g.fillStyle = '#e3eef5'
          g.font = '600 ' + 12 / s + 'px Segoe UI'
          g.shadowColor = '#12212b'
          g.shadowBlur = 4
          g.fillText(r.t.name.replace('улица ', '').replace(' улица', ''), 0, -5 / s)
          g.restore()
        }
        for (const [name, q] of [
          ['АЗС', world.stationPoint],
          ['Алмаз', this.game.npc.seller],
          ['Котельная', jobs.spots[3]],
          ['Смотровая', jobs.spots[4]],
        ]) {
          g.fillStyle = '#b0efdb'
          g.font = 'bold ' + 13 / s + 'px Segoe UI'
          g.fillText(name, q.x + 7 / s, q.z + 19 / s)
          circle(g, q.x, q.z, 4 / s, '#7cdeb2')
        }
      } else this.overlay(g, s)
    }
    if (!full || !this.debug) {
      if (routePath.length) {
        g.beginPath()
        g.moveTo(p.x, p.z)
        for (const n of routePath) g.lineTo(n.x, n.z)
        g.lineWidth = (full ? 3 : 7) / s
        g.lineJoin = 'round'
        g.strokeStyle = gold
        g.stroke()
      }
      for (const c of cars)
        if (c !== p && (full || dist(c, p) < 141))
          circle(g, c.x, c.z, (full ? 2.6 : 5) / s, c.traffic ? '#8aa2b6' : '#f2fafb')
      if (this.game.destination) {
        let { x, z } = this.game.destination,
          d = dist(p, this.game.destination) * s
        if (!full && d > W * 0.423) {
          x = p.x + ((x - p.x) * W * 0.423) / d
          z = p.z + ((z - p.z) * W * 0.423) / d
        }
        g.save()
        g.translate(x, z)
        g.rotate(Math.PI / 4)
        const r = (full ? 7 : 11) / s
        g.fillStyle = gold
        g.fillRect(-r, -r, r * 2, r * 2)
        g.restore()
      }
    }
    g.translate(p.x, p.z)
    g.rotate(-p.a)
    const size = (full ? 1 : 1.85) / s
    g.scale(size, size)
    path(
      g,
      [
        [0, 11],
        [-8, -9],
        [0, -5],
        [8, -9],
      ],
      true,
    )
    g.fillStyle = blue
    g.strokeStyle = '#101d27'
    g.lineWidth = 2
    g.fill()
    g.stroke()
    g.restore()
  }
}
