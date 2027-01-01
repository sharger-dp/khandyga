import * as T from 'three'
import { warm } from './Geometry.js'
import { random } from '../geo/MapImporter.js'
const times = [
  [0x73add9, 0xffdbac, 0xe4cbb8, 0xffd59c, 2.35, 1.87, [0.26, 0.39, -0.84]],
  [0x4988ce, 0xe5f2fa, 0xbfd2e0, 0xffedcd, 2.06, 1.85, [-0.3, 0.77, 0.62]],
  [0x485892, 0xffaa78, 0xe6a28c, 0xffac67, 2.46, 1.26, [0.68, 0.22, 0.69]],
  [0x05132f, 0x354971, 0x283c62, 0xaccaff, 0.66, 0.54, [0.35, 0.67, -0.67]],
]
export class Weather {
  constructor(scene, renderer, world) {
    this.scene = scene
    this.world = world
    this.renderer = renderer
    this.sun = new T.DirectionalLight()
    this.ambient = new T.HemisphereLight(0xc0dbff, 0xa0abc4)
    scene.add(this.sun, this.ambient, this.sun.target)
    this.sun.castShadow = true
    const s = this.sun.shadow
    s.mapSize.set(2048, 2048)
    Object.assign(s.camera, { left: -56, right: 56, top: 56, bottom: -56, near: 1, far: 240 })
    s.bias = -0.00032
    s.normalBias = 0.039
    s.camera.updateProjectionMatrix()
    scene.fog = new T.FogExp2(0xc7d7e5, 0.0044)
    const uniforms = (this.uniforms = {
      topC: { value: new T.Color() },
      lowC: { value: new T.Color() },
      sun: { value: new T.Vector3() },
      cloud: { value: 0 },
      night: { value: 0 },
      time: { value: 0 },
    })
    const shader = new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 v; uniform vec3 topC,lowC,sun;uniform float cloud,night,time;
   float hash(vec2 p){return fract(sin(dot(p,vec2(23.33,91.7)))*4834.545);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
   void main(){
    vec3 n=normalize(v);float h=max(n.y,0.),d=max(dot(n,sun),0.);
    vec3 c=mix(lowC,topC,smoothstep(0.,.85,pow(h,.64)));
    vec2 p=n.xz/(h+.09)*2.1+time*.002;
    float f=.55*noise(p)+.28*noise(p*2.7)+.17*noise(p*6.);
    float cover=smoothstep(.57-cloud*.58,.9-cloud*.35,f)*smoothstep(.0,.13,h);
    c=mix(c,mix(vec3(.84,.9,1.),vec3(.39,.46,.54),cloud)*(1.-night*.88),cover);
    c+=mix(vec3(1.,.69,.34),vec3(.68,.81,1.),night)*(.24*pow(d,10.)+.65*pow(d,130.)+1.6*smoothstep(.9992,.99962,d))*(1.-cloud*.95);
    c+=night*step(.998,hash(floor(n.xz*430.)))*smoothstep(.03,.25,h)*(1.-cloud);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }`,
    })
    this.dome = new T.Mesh(new T.SphereGeometry(4700, 32, 20), shader)
    scene.add(this.dome)
    const pos = new Float32Array(5100),
      r = random(66)
    for (let i = 0; i < pos.length; i++) pos[i] = r() * 36 - 18
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(pos, 3))
    this.snow = new T.Points(
      g,
      new T.PointsMaterial({
        color: 0xffffff,
        size: 0.064,
        transparent: true,
        opacity: 0.83,
        depthWrite: false,
      }),
    )
    this.snow.frustumCulled = false
    scene.add(this.snow)
    this.set(0, 0, 1)
  }
  set(time, weather, quality) {
    const [a, b, f, l, k, amb, s] = times[time],
      u = this.uniforms,
      c = weather ? 0.83 : 0.09
    u.topC.value.set(a)
    u.lowC.value.set(b)
    u.night.value = +(time === 3)
    u.sun.value.set(...s).normalize()
    u.cloud.value = c
    this.sun.color.set(l)
    this.sun.intensity = k * (1 - c * 0.74)
    this.ambient.intensity = amb * (1 + c * 0.18)
    this.scene.fog.color.set(f)
    this.scene.fog.density = [0.0039, 0.0052, 0.008][weather] * (quality ? 1 : 1.55)
    this.world.hills.opacity = weather === 2 ? 0.045 : time === 3 ? 0.08 : 0.36
    this.snow.visible = weather === 2
    this.sun.castShadow = quality > 0
    this.renderer.shadowMap.enabled = quality > 0
    this.renderer.shadowMap.needsUpdate = true
    this.renderer.setPixelRatio(quality === 0 ? 0.8 : Math.min(devicePixelRatio, quality === 2 ? 1.7 : 1))
    warm.color.set(time >= 2 ? 0xffc567 : 0xffe6c6)
  }
  update(cam, dt, t) {
    const p = cam.position,
      u = this.uniforms
    this.dome.position.copy(p)
    u.time.value = t
    this.sun.target.position.set(Math.round(p.x), Math.round(p.y), Math.round(p.z))
    this.sun.position.copy(this.sun.target.position).addScaledVector(u.sun.value, 120)
    if (this.snow.visible) {
      const a = this.snow.geometry.attributes.position
      for (let i = 0; i < a.array.length; i += 3) {
        for (let j = 0; j < 3; j++) {
          const v = j === 0 ? p.x : j === 1 ? p.y : p.z
          let s = a.array[i + j] - v + (j === 0 ? 0.43 : j === 1 ? -2.1 : 0.25) * dt
          if (Math.abs(s) > 18) s -= Math.round(s / 36) * 36
          a.array[i + j] = v + s
        }
      }
      a.needsUpdate = true
    }
  }
}
