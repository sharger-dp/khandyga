// Input: the public OSM map API JSON for the specified bbox. No tiles or user metadata.
import { readFileSync, writeFileSync } from 'node:fs'
import { local } from '../src/geo/projection.js'
const file = process.argv[2]
const data = file
  ? JSON.parse(readFileSync(file, 'utf8'))
  : await (
      await fetch('https://api.openstreetmap.org/api/0.6/map.json?bbox=135.540,62.635,135.601,62.662')
    ).json()
const nodes = new Map(),
  ways = new Map(),
  features = []
const inside = ([x, z]) => Math.abs(x) < 1030 && z > -1080 && z < 880
const keys = [
  'name',
  'building',
  'building:levels',
  'height',
  'roof:shape',
  'addr:street',
  'addr:housenumber',
  'highway',
  'width',
  'surface',
  'natural',
  'landuse',
  'shop',
  'amenity',
  'leisure',
  'tourism',
  'place',
  'waterway',
]
function add(item, type, coordinates) {
  const properties = Object.fromEntries(keys.filter((k) => item.tags?.[k]).map((k) => [k, item.tags[k]]))
  features.push({
    type: 'Feature',
    id: item.type[0] + item.id,
    properties,
    geometry: { type, coordinates },
  })
}
for (const n of data.elements)
  if (n.type === 'node') {
    const xy = [n.lon, n.lat]
    nodes.set(n.id, xy)
    if (inside(local(xy)) && ['place', 'shop', 'highway', 'amenity', 'tourism'].some((k) => n.tags?.[k]))
      add(n, 'Point', xy)
  }
for (const w of data.elements)
  if (w.type === 'way') {
    const pts = w.nodes.map((id) => nodes.get(id))
    ways.set(w.id, pts)
    if (!pts.some((p) => inside(local(p)))) continue
    const t = w.tags || {}
    if (t.highway && !t.area) add(w, 'LineString', pts)
    else if (
      (t.building || t.natural || t.landuse || t.leisure || t.place) &&
      w.nodes[0] === w.nodes.at(-1)
    )
      add(w, 'Polygon', [pts])
  }
// North-east (town) bank of Aldan. Adjacent relations meet at way 526760303.
const bank = [526759645, 526759646, 38838992]
  .flatMap((id, i) => ways.get(id).slice(i ? 1 : 0))
  .filter((p) => local(p)[1] < 2000)
if (features.length < 300 || bank.length < 20) throw Error('Incomplete extract')
add({ id: 225320, type: 'relation', tags: { waterway: 'river', name: 'Алдан' } }, 'LineString', bank)
writeFileSync(
  'src/geo/town.json',
  JSON.stringify({
    type: 'FeatureCollection',
    credit: '© OpenStreetMap contributors · ODbL 1.0',
    features,
  }),
)
console.log('OSM features', features.length)
