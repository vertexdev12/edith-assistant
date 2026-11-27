// Three.js sahna boshqaruvchisi: renderer, kamera, yorug'lik, animatsiya sikli,
// emotsiyalarni silliq o'tkazish, lab-sinxron, blink, kursor kuzatuvi, raycast.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import type { Emotion } from '../../config/defaults'
import type { AssistantState } from '../../state/assistantStore'
import type { AvatarConfig } from '../../types/bridge'
import { lerpExpression, NEUTRAL, targetExpression, type ExpressionParams } from './expressions'
import { loadAvatar } from './avatars/loadAvatar'
import { ProceduralBust } from './avatars/ProceduralBust'
import type { AvatarRig } from './avatars/types'

export class SceneManager {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(30, 1, 0.05, 100)
  private timer = new THREE.Timer()
  private raycaster = new THREE.Raycaster()
  private avatar: AvatarRig | null = null
  private rimLight = new THREE.PointLight('#3fd4ff', 6, 12)
  private keyLight = new THREE.DirectionalLight('#ffffff', 1.6)
  private resizeObs: ResizeObserver
  private raf = 0
  private loadToken = 0

  // Animatsiya holati
  private state: AssistantState = 'idle'
  private emotion: Emotion = 'neutral'
  private expr: ExpressionParams = { ...NEUTRAL }
  private audioLevel = 0
  private mouth = 0
  private blink = 0
  private nextBlink = 2
  private look = { yaw: 0, pitch: 0 }
  private lookTarget = { yaw: 0, pitch: 0 }
  private accent = new THREE.Color('#3fd4ff')

  constructor(private container: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: false })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.setClearColor(0x000000, 0) // to'liq shaffof fon
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    container.appendChild(this.renderer.domElement)

    // Yaltiroq oq plastik uchun atrof-muhit aksi
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
    pmrem.dispose()

    this.scene.add(new THREE.HemisphereLight('#ffffff', '#202830', 0.6))
    this.keyLight.position.set(2, 3, 4)
    this.scene.add(this.keyLight)
    this.rimLight.position.set(-2.5, 1.5, -1.5)
    this.scene.add(this.rimLight)
    const fill = new THREE.PointLight('#88aaff', 2, 10)
    fill.position.set(2.5, -0.5, 2)
    this.scene.add(fill)

    this.resizeObs = new ResizeObserver(() => this.resize())
    this.resizeObs.observe(container)
    this.resize()
    this.setAvatarRig(new ProceduralBust('#3fd4ff'))
    this.loop()
  }

  // ------------------------------------------------------------ public API

  async setAvatar(cfg: AvatarConfig) {
    const token = ++this.loadToken
    this.accent.set(cfg.accentColor)
    try {
      const rig = await loadAvatar(cfg)
      if (token !== this.loadToken) return rig.dispose()
      this.setAvatarRig(rig)
    } catch (e) {
      console.error('[avatar] yuklanmadi, procedural byustga qaytamiz', e)
      if (token === this.loadToken) this.setAvatarRig(new ProceduralBust(cfg.accentColor))
      throw e
    }
  }

  setState(s: AssistantState) {
    this.state = s
  }
  setEmotion(e: Emotion) {
    this.emotion = e
  }
  setAudioLevel(v: number) {
    this.audioLevel = v
  }

  /**
   * Kursor holati, oyna markaziga nisbatan normallashtirilgan (-1..1, ekran bo'ylab
   * kattaroq qiymatlar ham bo'lishi mumkin — ular yumshoq cheklanadi).
   */
  setPointer(nx: number, ny: number) {
    const soft = (v: number) => Math.tanh(v * 0.9)
    this.lookTarget.yaw = soft(nx) * 0.55
    this.lookTarget.pitch = soft(-ny) * 0.35
  }

  /** Kursor 3D model ustidami? (mouse passthrough uchun) */
  hitTest(clientX: number, clientY: number): boolean {
    if (!this.avatar) return false
    const rect = this.renderer.domElement.getBoundingClientRect()
    const ndc = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(ndc, this.camera)
    return this.raycaster.intersectObject(this.avatar.root, true).length > 0
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.resizeObs.disconnect()
    this.avatar?.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }

  // -------------------------------------------------------------- internal

  private setAvatarRig(rig: AvatarRig) {
    if (this.avatar) {
      this.scene.remove(this.avatar.root)
      this.avatar.dispose()
    }
    this.avatar = rig
    rig.setAccent(`#${this.accent.getHexString()}`)
    this.scene.add(rig.root)
    this.frameCamera()
  }

  private frameCamera() {
    if (!this.avatar) return
    const { focus, frameHeight } = this.avatar
    const fov = THREE.MathUtils.degToRad(this.camera.fov)
    const aspectFix = Math.max(1, 0.75 / this.camera.aspect) // tor oynada ham sig'sin
    const dist = ((frameHeight * 1.15) / 2 / Math.tan(fov / 2)) * aspectFix
    this.camera.position.set(focus.x, focus.y + frameHeight * 0.03, focus.z + dist)
    this.camera.lookAt(focus)
  }

  private resize() {
    const w = this.container.clientWidth || 1
    const h = this.container.clientHeight || 1
    this.renderer.setSize(w, h, false)
    this.renderer.domElement.style.width = '100%'
    this.renderer.domElement.style.height = '100%'
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.frameCamera()
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop)
    this.timer.update()
    const dt = Math.min(0.05, this.timer.getDelta())
    const time = this.timer.getElapsed()

    // Emotsiya + holat -> maqsad ifoda, silliq yaqinlashish
    const target = targetExpression(this.emotion, this.state)
    lerpExpression(this.expr, target, 1 - Math.exp(-dt * 5))

    // Lab-sinxron: tez ochilish, sekinroq yopilish
    const targetMouth = this.state === 'speaking' ? Math.min(1, this.audioLevel * 1.6) : 0
    const k = targetMouth > this.mouth ? 28 : 12
    this.mouth += (targetMouth - this.mouth) * (1 - Math.exp(-dt * k))

    // Blink
    this.nextBlink -= dt
    if (this.nextBlink <= 0) {
      this.blink = 1
      this.nextBlink = 2.5 + Math.random() * 3.5
    }
    this.blink = Math.max(0, this.blink - dt * 7)

    // Nigoh: thinking holatida yuqoriga-chetga "o'ylab" qaraydi
    const lt = this.state === 'thinking'
      ? { yaw: 0.25 + Math.sin(time * 0.6) * 0.1, pitch: 0.2 }
      : this.state === 'acting'
        ? { yaw: Math.sin(time * 2.2) * 0.25, pitch: 0.05 }
        : this.lookTarget
    const lk = 1 - Math.exp(-dt * 6)
    this.look.yaw += (lt.yaw - this.look.yaw) * lk
    this.look.pitch += (lt.pitch - this.look.pitch) * lk

    // Rim yorug'lik — kayfiyat va ovozga reaksiya
    const warm = new THREE.Color('#ffb547')
    this.rimLight.color.copy(this.accent).lerp(warm, this.expr.warmth)
    this.rimLight.intensity = 4 + this.expr.glow * 4 + this.audioLevel * 6

    this.avatar?.update({
      time,
      dt,
      state: this.state,
      expr: this.expr,
      mouthOpen: this.mouth,
      blink: this.blink,
      look: this.look,
      audioLevel: this.audioLevel,
    })
    this.renderer.render(this.scene, this.camera)
  }
}
