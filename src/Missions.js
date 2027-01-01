import { dist, closest } from './geo/MapImporter.js'
export const jobs = [
  ['Ключи от дома', 'Сядьте в красный ВАЗ-2107', 150],
  ['За заказом', 'Доедьте до магазина «Алмаз»', 350],
  ['Особый рейс', 'Найдите оранжевый грузовик и сядьте в него', 500],
  ['Тепло для посёлка', 'Доставьте дрова в котельную квартала Б', 1500],
  ['Над Алданом', 'Доберитесь до смотровой у реки', 700],
  ['Свободная поездка', 'Все пять заданий выполнены', 0],
]
export class Missions {
  constructor(world, cars) {
    const { roads, locations } = world.map
    const road = (p) => closest(roads, ...p, (r) => r.main)
    this.spots = [
      cars[0],
      road(locations.store),
      cars[1],
      road(locations.boiler),
      road(locations.lookout),
      null,
    ]
    this.reset()
  }
  reset() {
    this.index = 0
    this.money = 500
  }
  get target() {
    return this.spots[this.index]
  }
  get job() {
    return jobs[this.index]
  }
  ready(p, car) {
    if (!this.target) return false
    const d = dist(p, this.target)
    return [
      car === this.spots[0],
      !!car && d < 18,
      car === this.spots[2],
      car === this.spots[2] && d < 16 && Math.abs(car.speed) < 1.9,
      d < 16,
    ][this.index]
  }
  advance() {
    const reward = this.job[2]
    this.money += reward
    this.index++
    return reward
  }
}
