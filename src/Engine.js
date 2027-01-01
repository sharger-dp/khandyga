import * as T from 'three'
import { World } from './world/World.js'
import { Weather } from './world/Weather.js'
import { Character } from './actors/Character.js'
import { createCars } from './actors/Cars.js'
import { NPCSystem } from './actors/NPC.js'
import { Tracks } from './actors/Tracks.js'
import { CameraController } from './Camera.js'
import { Missions } from './Missions.js'
import { Effects } from './Audio.js'
import { save, restore, read, record } from './Save.js'
import { Hud, $ } from './ui/Hud.js'
import { sin, cos, dist, closest } from './geo/MapImporter.js'
import { Route } from './geo/Route.js'
export class Engine {
  constructor() {
    const scene = (this.scene = new T.Scene())
    const renderer = (this.renderer = new T.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    }))
    renderer.shadowMap.type = T.PCFSoftShadowMap
    document.body.appendChild(renderer.domElement)
    this.camera = new T.PerspectiveCamera(59, innerWidth / innerHeight, 0.085, 5200)
    this.world = new World(scene)
    this.weather = new Weather(scene, renderer, this.world)
    this.controller = new CameraController(this.camera, this.world)
    this.player = new Character(scene, this.world)
    this.cars = createCars(scene, this.world)
    this.npc = new NPCSystem(scene, this.world, this.cars)
    this.jobs = new Missions(this.world, this.cars)
    this.route = new Route(this.world.map)
    this.routePath = []
    this.tracks = new Tracks(scene)
    this.audio = new Effects()
    this.frames = 0
    this.sampleTime = 0
    this.elapsed = 0
    this.nextUI = 0
    this.nextNav = 0
    this.nextSave = 4
    this.fps = 60
    this.keys = {}
    this.hud = new Hud(this)
    this.beacon = new T.Mesh(
      new T.RingGeometry(3.2, 3.54, 48),
      new T.MeshBasicMaterial({ color: 0xffb52b, side: T.DoubleSide, transparent: true, opacity: 0.9 }),
    )
    this.beacon.rotation.x = -Math.PI / 2
    scene.add(this.beacon)
    this.lights = new T.SpotLight(0xffefd2, 125, 32, 0.59, 0.56, 1.4)
    scene.add(this.lights, this.lights.target)
    this.resize()
    const c = this.cars[0]
    this.spawn = {
      x: c.x - cos(c.a) * 1.78 - sin(c.a) * 2.65,
      z: c.z + sin(c.a) * 1.78 - cos(c.a) * 2.65,
      a: c.a + 0.18,
    }
    this.fresh = { player: this.spawn, hp: 100, car: -1, cars: this.cars.map(record), index: 0, money: 500 }
    const data = read()
    this.hasSave =
      data?.cars?.length === this.cars.length &&
      Number.isInteger(data.index) &&
      data.index >= 0 &&
      data.index <= 5
    this.saved = this.hasSave ? data : null
    this.player.place(this.spawn.x, this.spawn.z, this.spawn.a)
    this.player.model.root.visible = false
    this.inputs()
    this.show('menu')
    this.last = performance.now()
    renderer.setAnimationLoop((t) => this.tick(t))
  }
  get destination() {
    return this.jobs.index === 3 && this.car !== this.cars[1] ? this.cars[1] : this.jobs.target
  }
  get active() {
    return this.car || this.player
  }
  resize() {
    this.renderer.setSize(innerWidth, innerHeight)
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    if (this.mode === 'map') this.hud.map.draw(true)
  }
  inputs() {
    const view = this.renderer.domElement
    addEventListener('resize', () => this.resize())
    addEventListener('blur', () => {
      this.keys = {}
      if (this.mode === 'run') this.show('menu')
    })
    addEventListener('pagehide', () => {
      if (this.started) this.persist()
    })
    view.onpointerdown = (e) => {
      if (this.mode === 'run') view.setPointerCapture(e.pointerId)
    }
    view.onpointermove = (e) => {
      if (this.mode === 'run' && view.hasPointerCapture(e.pointerId))
        this.controller.rotate(e.movementX, e.movementY, this.car)
    }
    view.onwheel = (e) => {
      if (this.mode === 'run') this.controller.rotate(0, e.deltaY * 0.23, this.car)
    }
    addEventListener('keyup', (e) => {
      this.keys[e.code] = false
    })
    addEventListener('keydown', (e) => {
      const k = e.code
      if (e.altKey || e.ctrlKey || e.metaKey) return
      if (k === 'F3' || (this.mode === 'run' && ['Space', 'ArrowLeft', 'ArrowRight'].includes(k)))
        e.preventDefault()
      if (e.repeat) return
      if (k === 'Escape') {
        if (this.mode === 'menu') {
          if (!$('panel').hidden) this.hud.panel('')
          else if (this.started) this.show('run')
        } else this.show(this.mode === 'map' ? 'run' : 'menu')
        return
      }
      if (this.mode === 'menu') return
      if (k === 'KeyM') {
        this.show(this.mode === 'map' ? 'run' : 'map')
        return
      }
      if (k === 'F3') {
        if (this.mode === 'map') this.hud.map.toggle()
        else {
          this.show('map')
          if (!this.hud.map.debug) this.hud.map.toggle()
        }
        return
      }
      if (this.mode !== 'run') return
      this.keys[k] = true
      if (k === 'KeyC') this.controller.mode = (this.controller.mode + 1) % 3
      if (k === 'KeyE') this.action()?.use()
      if (k === 'KeyF') this.exit()
    })
  }
  begin(cont) {
    restore(this, cont ? this.saved : this.fresh)
    this.started = true
    this.tracks.reset()
    this.controller.snap(this.active)
    this.hud.until = -1
    this.show('run')
    this.persist()
  }
  persist() {
    this.hasSave = save(this)
    if (!this.hasSave && !this.warned) {
      this.warned = true
      this.hud.toast('Автосохранение недоступно в этом браузере')
    }
  }
  show(mode) {
    this.mode = mode
    this.keys = {}
    if (mode === 'run') {
      this.frames = this.sampleTime = 0
      document.activeElement?.blur()
      this.audio.start()
      this.nextNav = 0
      this.nextUI = 0
      this.camera.fov = 59
      this.camera.updateProjectionMatrix()
      this.controller.update(0, this.active, !!this.car, this.keys)
    } else if (this.started) this.persist()
    this.hud.show(mode)
    this.audio.update(this.car, this.player, mode === 'run')
  }
  action() {
    const p = this.active,
      j = this.jobs
    if (this.car) {
      if (j.index === 3 && j.ready(p, this.car))
        return { key: 'E', label: 'Разгрузить дрова', use: () => this.reward() }
      if (dist(p, this.world.stationPoint) < 10)
        return { key: 'E', label: 'Сервис · 100 ₽', use: () => this.heal(100) }
      return null
    }
    let best = Infinity,
      action
    for (const n of this.npc.people) {
      const d = dist(n, p)
      if (n.car || d > 3 || d > best) continue
      best = d
      const tea = n === this.npc.seller && p.hp < 100
      action = {
        key: 'E',
        label: tea ? 'Чай · 50 ₽' : 'Говорить · ' + n.role,
        use: () => {
          if (tea) this.heal(50)
          else this.hud.toast(n.role + '  •  ' + (n.alert ? 'Осторожнее!' : n.text), 4.6)
        },
      }
    }
    for (const c of this.cars) {
      const d = dist(c, p)
      if (d > c.l * 0.5 + 1.86 || d - c.l * 0.32 > best) continue
      best = d - c.l * 0.32
      action = {
        key: 'E',
        label: (c.traffic ? 'Угнать · ' : 'Сесть · ') + c.name,
        use: () => this.enter(c),
      }
    }
    return action
  }
  heal(price) {
    if (this.player.hp >= 100) return this.hud.toast('Здоровье уже восстановлено')
    if (this.jobs.money < price) return this.hud.toast('Недостаточно денег')
    this.player.hp = 100
    this.jobs.money -= price
    this.hud.toast('Здоровье восстановлено')
    this.persist()
  }
  enter(c) {
    if (c.traffic) {
      this.npc.eject(c)
      this.hud.toast('Водитель  •  Эй! Это моя машина!')
    }
    this.car = c
    this.controller.snap(c)
    this.audio.effect('door')
    this.player.model.root.visible = false
    this.nextNav = 0
    this.nextUI = 0
    this.persist()
  }
  exit() {
    const c = this.car
    if (!c) return
    if (Math.abs(c.speed) > 3) return this.hud.toast('Сначала затормозите')
    for (const d of [1.73, -1.73, 2.4, -2.4, 3.4, -3.4]) {
      const x = c.x + cos(c.a) * d,
        z = c.z - sin(c.a) * d
      if (this.world.physics.hit(x, z, 0.37)) continue
      this.car = null
      c.speed = c.turn = 0
      c.brake.visible = false
      this.player.place(x, z, c.a)
      this.player.model.root.visible = true
      this.controller.snap(c)
      this.audio.effect('door')
      this.persist()
      this.nextUI = 0
      return
    }
    this.hud.toast('Двери заблокированы. Отъедьте немного.')
  }
  impact = (v, hit) => {
    if (this.elapsed < this.safeUntil) return
    this.safeUntil = this.elapsed + 0.7
    if (hit === 'граница') return this.hud.toast('Край маршрута. Развернитесь.')
    this.audio.effect('hit')
    if (v < 6) return
    this.player.hp = Math.max(0, this.player.hp - Math.round((v - 4) * 1.35))
    if (!this.player.hp) {
      const state = { ...this.fresh, index: this.jobs.index, money: Math.max(0, this.jobs.money - 200) }
      restore(this, state)
      this.controller.snap(this.player)
      this.hud.toast('Вас доставили домой. Машины вернулись на стоянки.', 4)
      this.persist()
    }
  }
  reward() {
    const pay = this.jobs.advance()
    this.audio.effect('job')
    this.hud.toast((this.jobs.index === 5 ? 'Рейс завершён!' : 'Задание выполнено') + '　+ ' + pay + ' ₽')
    this.persist()
    this.nextNav = 0
    this.nextUI = 0
  }
  step(dt) {
    this.elapsed += dt
    if (this.car) {
      this.car.drive(dt, this.keys, this.world, this.impact)
      if (this.car) this.tracks.add(this.car, this.world.terrain)
    } else this.player.update(dt, this.keys, this.controller.yaw)
    const p = this.active,
      j = this.jobs
    this.npc.step(dt, p)
    if (j.index !== 3 && j.ready(p, this.car)) this.reward()
    if (this.elapsed >= this.nextNav) {
      this.nextNav = this.elapsed + 0.42
      this.road = closest(this.world.map.roads, p.x, p.z, (r) => r.main)
      if (this.car) this.car.offroad = this.road.d > this.road.r.width / 2 + 2
      this.routePath = this.route.find(p, this.destination)
    }
    if (this.elapsed >= this.nextSave) {
      this.nextSave = this.elapsed + 4
      this.persist()
    }
    this.controller.update(dt, p, !!this.car, this.keys)
  }
  title(t) {
    const c = this.cars[0],
      angle = c.a + 0.66 + Math.sin(t * 0.16) * 0.069,
      s = sin(angle),
      u = cos(angle)
    const cam = this.camera,
      aspect = cam.aspect,
      d = 6.23 * Math.max(1, 1.53 / aspect),
      shift = d * 0.159 * Math.min(aspect, 2.1)
    cam.fov = 47
    cam.updateProjectionMatrix()
    cam.position.set(c.x + s * d, c.y + 1.87, c.z + u * d)
    cam.lookAt(c.x - u * shift, c.y + 1.06, c.z + s * shift)
  }
  tick(now) {
    const real = (now - this.last) * 0.001,
      dt = Math.min(0.13, Math.max(0, real))
    if (this.mode === 'map' || document.hidden) {
      this.last = now
      return
    }
    if (this.mode === 'menu' && real < 0.04) return
    this.last = now
    if (this.mode === 'run') {
      this.frames++
      this.sampleTime += real
      if (this.sampleTime > 0.75) {
        this.fps = this.frames / this.sampleTime
        this.frames = this.sampleTime = 0
      }
    }
    if (this.mode === 'run') {
      const n = Math.max(1, Math.ceil(dt * 70))
      for (let i = 0; i < n; i++) this.step(dt / n || 0.001)
      this.camera.updateMatrixWorld()
      const refresh = this.elapsed >= this.nextUI
      this.hud.update(dt, refresh)
      if (refresh) this.nextUI = this.elapsed + 0.09
    } else if (!this.started) this.title(now * 0.001)
    const cam = this.camera,
      pos = cam.position,
      p = this.active,
      quality = this.hud.prefs.quality
    this.world.update(pos.x, pos.z, quality, this.hud.prefs.weather)
    for (const c of this.cars) {
      c.root.visible = dist(c, pos) < (quality ? 180 : 115)
      c.driver.visible = c.traffic || c === this.car
    }
    this.weather.update(cam, dt, now * 0.001)
    this.audio.update(this.car, this.player, this.mode === 'run')
    this.cars[1].cargo.visible = this.jobs.index < 4
    const target = this.destination
    this.beacon.visible = !!(this.mode === 'run' && target && !target.l && dist(p, target) < 95)
    if (this.beacon.visible)
      this.beacon.position.set(target.x, this.world.terrain.height(target.x, target.z) + 0.21, target.z)
    this.lights.visible = !!this.car && this.hud.prefs.time >= 2
    if (this.lights.visible) {
      this.lights.position.set(p.x + sin(p.a) * p.l * 0.51, p.y + 0.91, p.z + cos(p.a) * p.l * 0.51)
      this.lights.target.position.set(p.x + sin(p.a) * 16, p.y, p.z + cos(p.a) * 16)
    }
    if (quality === 1) {
      this.renderer.shadowMap.autoUpdate = false
      if (!this.nextShadow || now >= this.nextShadow) {
        this.renderer.shadowMap.needsUpdate = true
        this.nextShadow = now + 32
      }
    } else this.renderer.shadowMap.autoUpdate = true
    this.renderer.render(this.scene, cam)
  }
}
