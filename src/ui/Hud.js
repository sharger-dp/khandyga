import * as T from 'three'
import { closest, dist, clamp } from '../geo/MapImporter.js'
import { MapView } from './MapView.js'
import { screens } from './Screens.js'
import { read, write } from '../Save.js'
export const $ = (id) => document.getElementById(id)
const text = (id, t) => {
  if ($(id).textContent !== String(t)) $(id).textContent = t
}
export class Hud {
  constructor(g) {
    this.g = g
    this.project = new T.Vector3()
    screens()
    this.map = new MapView(g)
    const prefs = (this.prefs = {
      time: 0,
      weather: 0,
      quality: 1,
      volume: 44,
      stats: false,
      ...read('khandyga.settings'),
    })
    for (const k of Object.keys(prefs)) {
      const el = $(k)
      if (!el) continue
      if (k === 'stats') el.checked = prefs[k]
      else el.value = prefs[k]
      el.oninput = () => {
        prefs[k] = k === 'stats' ? el.checked : Number(el.value)
        this.apply()
        write(prefs, 'khandyga.settings')
      }
    }
    this.apply()
    $('new').onclick = () => (g.hasSave ? this.panel('confirm') : g.begin(false))
    $('replace').onclick = () => g.begin(false)
    $('continue').onclick = () => (g.started ? g.show('run') : g.begin(true))
    $('settings').onclick = () => this.panel('prefs')
    $('controls').onclick = () => this.panel('controlList')
    $('back').onclick = () => this.panel('')
    $('closeMap').onclick = () => g.show('run')
  }
  apply() {
    const p = this.prefs
    this.g.weather.set(p.time, p.weather, p.quality)
    this.g.audio.volume = p.volume / 100
  }
  panel(id) {
    $('panel').hidden = !id
    $('home').hidden = !!id
    for (const p of ['prefs', 'controlList', 'confirm']) $(p).hidden = p !== id
  }
  show(mode) {
    $('lobby').hidden = mode !== 'menu'
    $('hud').hidden = mode !== 'run'
    $('atlas').hidden = mode !== 'map'
    this.panel('')
    const ok = !!(this.g.started || this.g.hasSave)
    $('continue').disabled = !ok
    $('continue').classList.toggle('on', ok)
    $('new').classList.toggle('on', !ok)
    if (mode === 'map') this.map.draw(true)
  }
  toast(msg, duration = 3) {
    text('toast', msg)
    $('toast').hidden = false
    this.until = this.g.elapsed + duration
  }
  update(dt, refresh) {
    const g = this.g,
      { jobs, car, player, active: p, elapsed } = g,
      q = g.destination
    if (elapsed > this.until) $('toast').hidden = true
    if (refresh) {
      text('num', jobs.index === 5 ? 'ФИНАЛ' : 'ЗАДАНИЕ　0' + (jobs.index + 1) + ' / 05')
      text('job', jobs.job[0])
      let goal = jobs.job[1]
      if (jobs.index === 3)
        goal =
          car !== jobs.spots[2]
            ? 'Вернитесь в грузовик'
            : dist(p, q) < 16
              ? 'Остановитесь и разгрузите дрова'
              : goal
      text('goal', goal)
      text('money', jobs.money.toLocaleString('ru-RU') + ' ₽')
      text('hp', Math.ceil(player.hp))
      $('bar').style.width = player.hp + '%'
      $('bar').style.background = player.hp < 30 ? '#ff785b' : ''
      $('speed').hidden = !car
      if (car) {
        text('model', car.name)
        text('km', (car.speed < -0.1 ? 'R ' : '') + Math.round(Math.abs(car.speed) * 3.6))
      }
      const a = g.action()
      const hint = a ? '<kbd>' + a.key + '</kbd>' + a.label : ''
      if (this.hint !== hint) {
        $('hint').innerHTML = hint
        this.hint = hint
      }
      text(
        'tips',
        car
          ? 'WASD　Езда　　 Пробел　Ручник　　 F　Выход　　 M　Карта'
          : 'WASD　Ходьба　　 Shift　Бег　　 C　Камера　　 M　Карта　　 Esc　Меню',
      )
      text('street', g.road?.r.t.name || 'Хандыга')
      text('fps', this.prefs.stats ? Math.round(g.fps) + ' FPS' : '')
      this.map.draw()
    }
    $('marker').hidden = !q
    if (q) {
      const d = dist(q, p),
        label = d >= 1000 ? (d / 1000).toFixed(1) + ' км' : Math.round(d) + ' м'
      text('metres', label)
      const v = this.project
        .set(q.x, g.world.terrain.height(q.x, q.z) + (q.l ? 3.2 : 2.4), q.z)
        .project(g.camera)
      const off = v.z > 1 || Math.abs(v.x) > 0.91
      const x = off ? (v.x * (v.z > 1 ? -1 : 1) > 0 ? 0.935 : 0.065) : v.x * 0.5 + 0.5,
        y = off ? 0.49 : clamp(0.5 - v.y * 0.5, 0.31, 0.76)
      $('marker').style.left = x * 100 + '%'
      $('marker').style.top = y * 100 + '%'
      $('marker').lastElementChild.textContent = label
      $('marker').hidden = d < 3
    } else text('metres', '')
  }
}
