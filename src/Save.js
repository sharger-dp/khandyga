const key = 'khandyga.winter.1'
export function read(k = key) {
  try {
    return JSON.parse(localStorage.getItem(k))
  } catch {
    return null
  }
}
export function write(value, k = key) {
  try {
    localStorage.setItem(k, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}
export const record = (c) => ({ x: c.x, z: c.z, a: c.a, u: c.u, dir: c.dir, traffic: c.traffic })
export function save(game) {
  const { player, cars, car, jobs } = game
  const data = {
    player: record(player),
    hp: player.hp,
    car: cars.indexOf(car),
    cars: cars.map(record),
    index: jobs.index,
    money: jobs.money,
  }
  return write(data)
}
export function restore(game, data) {
  const { player, cars, npc, world, jobs } = game
  npc.reset()
  cars.forEach((c, i) => {
    const p = data.cars[i]
    if (c.path && !p.traffic) npc.eject(c, true)
    c.brake.visible = false
    Object.assign(c, p, { turn: 0, speed: 0, stuck: 0 })
    c.sync(world.terrain)
  })
  player.place(data.player.x, data.player.z, data.player.a)
  player.hp = data.hp
  jobs.money = data.money
  jobs.index = data.index
  game.car = cars[data.car] || null
  player.model.root.visible = !game.car
}
