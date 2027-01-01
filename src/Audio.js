// All effects are synthesised locally. No recorded samples.
export class Effects {
  constructor() {
    this.volume = 0.45
  }
  start() {
    if (!this.ctx) {
      const ctx = (this.ctx = new AudioContext()),
        gain = (this.master = ctx.createGain())
      gain.connect(ctx.destination)
      this.motor = ctx.createOscillator()
      this.motor.type = 'sawtooth'
      this.filter = ctx.createBiquadFilter()
      this.filter.frequency.value = 150
      this.level = ctx.createGain()
      this.level.gain.value = 0
      this.motor.connect(this.filter).connect(this.level).connect(gain)
      this.motor.start()
      this.wind = ctx.createGain()
      this.wind.gain.value = 0
      const buf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate),
        d = buf.getChannelData(0)
      for (let j = 0; j < d.length; j++) d[j] = Math.random() * 2 - 1
      const src = ctx.createBufferSource(),
        f = ctx.createBiquadFilter()
      src.buffer = buf
      src.loop = true
      f.type = 'lowpass'
      f.frequency.value = 480
      src.connect(f).connect(this.wind).connect(gain)
      src.start()
      this.noise = buf
      this.next = 0
    }
    this.ctx.resume().catch(() => {})
    this.master.gain.value = this.volume
  }
  effect(type) {
    if (!this.ctx) return
    const ctx = this.ctx,
      t = ctx.currentTime,
      noise = ['step', 'hit', 'door'].includes(type),
      g = ctx.createGain()
    const src = noise ? ctx.createBufferSource() : ctx.createOscillator()
    const length = type === 'hit' ? 0.32 : type === 'door' ? 0.21 : 0.12
    if (noise) {
      src.buffer = this.noise
      const f = ctx.createBiquadFilter()
      f.frequency.value = type === 'step' ? 1200 : 250
      src.connect(f).connect(g)
    } else {
      src.frequency.value = type === 'job' ? 610 : 370
      src.frequency.exponentialRampToValueAtTime(src.frequency.value * 1.6, t + 0.09)
      src.connect(g)
    }
    g.connect(this.master)
    g.gain.setValueAtTime(type === 'hit' ? 0.95 : type === 'door' ? 0.69 : noise ? 0.16 : 0.09, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + length)
    src.start(t)
    src.stop(t + length)
  }
  update(car, player, running) {
    if (!this.ctx) return
    const t = this.ctx.currentTime,
      v = car ? Math.abs(car.speed) : 0
    this.master.gain.setTargetAtTime(this.volume, t, 0.04)
    this.motor.frequency.setTargetAtTime(36 + v * 3.4 - (v > 13 ? 16 : 0), t, 0.08)
    this.filter.frequency.setTargetAtTime(120 + v * 11, t, 0.06)
    this.level.gain.setTargetAtTime(car && running ? 0.12 : 0, t, 0.09)
    this.wind.gain.setTargetAtTime(running ? 0.034 + v * 0.003 : 0, t, 0.12)
    if (running && !car && player.speed > 0.5 && !player.jump && t > this.next) {
      this.effect('step')
      this.next = t + (player.speed > 4 ? 0.24 : 0.42)
    }
  }
}
