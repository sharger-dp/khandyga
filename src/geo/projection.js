// WGS 84 tangent plane. Metres east and south of this fixed control point.
export const origin = [135.575, 62.648]
const rad = Math.PI / 180,
  lat = origin[1] * rad,
  e2 = 0.00669437999014
const q = 1 - e2 * Math.sin(lat) ** 2
const east = (6378137 * rad * Math.cos(lat)) / Math.sqrt(q),
  north = (6378137 * rad * (1 - e2)) / q ** 1.5
export const local = ([lon, lat]) => [(lon - origin[0]) * east, (origin[1] - lat) * north]
export const gps = ([x, z]) => [origin[0] + x / east, origin[1] - z / north]
export const bounds = [-840, -870, 840, 680]
