// Kod bilan yasalgan yengil android byusti: oq yaltiroq dubulg'a-bosh,
// qora vizor-yuz, neon-ko'k halqa ko'zlar, qoshlar va tabassum, quloqchinlar,
// ko'krakda neon halqa. Hech qanday tashqi fayl talab qilinmaydi.
import * as THREE from 'three'
import type { AvatarFrame, AvatarRig } from './types'

const WARM = new THREE.Color('#ffb547')

export class ProceduralBust implements AvatarRig {
  root = new THREE.Group()
  focus = new THREE.Vector3(0, -0.35, 0)
  frameHeight = 4.4

  private head = new THREE.Group()
  private neckPivot = new THREE.Group()
  private torso = new THREE.Group()
  private eyes: THREE.Group[] = []
  private brows: THREE.Mesh[] = []
  private mouth: THREE.Mesh
  private mouthInner: THREE.Mesh
  private glowMats: THREE.MeshBasicMaterial[] = []
  private accent = new THREE.Color('#3fd4ff')
  private chestRing: THREE.Mesh
  private disposables: { dispose(): void }[] = []

  constructor(accent: string) {
    this.accent.set(accent)

    const white = this.track(
      new THREE.MeshPhysicalMaterial({ color: '#f4f6f8', roughness: 0.22, metalness: 0.05, clearcoat: 1, clearcoatRoughness: 0.08 }),
    )
    const black = this.track(
      new THREE.MeshPhysicalMaterial({ color: '#05070a', roughness: 0.08, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.02 }),
    )
    const joint = this.track(new THREE.MeshStandardMaterial({ color: '#16191d', roughness: 0.5, metalness: 0.4 }))
    const glow = () => {
      const m = this.track(new THREE.MeshBasicMaterial({ color: this.accent.clone(), toneMapped: false }))
      this.glowMats.push(m)
      return m
    }

    // ---------- Bosh ----------
    const skull = new THREE.Mesh(this.geo(new THREE.SphereGeometry(1, 64, 48)), white)
    skull.scale.set(1.12, 0.98, 1.02)
    this.head.add(skull)

    // Vizor (qora yuz paneli) — old tomonga chiqib turgan yassi sfera
    const visor = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.86, 64, 48)), black)
    visor.scale.set(1.1, 0.82, 0.66)
    visor.position.set(0, -0.02, 0.47)
    this.head.add(visor)

    const faceZ = 1.02 // vizor sirtiga yaqin
    // Ko'zlar: halqa + ichki qorachiq + yaltirash
    for (const side of [-1, 1]) {
      const eye = new THREE.Group()
      const ring = new THREE.Mesh(this.geo(new THREE.TorusGeometry(0.14, 0.032, 16, 48)), glow())
      const pupil = new THREE.Mesh(this.geo(new THREE.CircleGeometry(0.085, 32)), glow())
      ;(pupil.material as THREE.MeshBasicMaterial).transparent = true
      ;(pupil.material as THREE.MeshBasicMaterial).opacity = 0.25
      const shine = new THREE.Mesh(this.geo(new THREE.CircleGeometry(0.025, 16)), this.track(new THREE.MeshBasicMaterial({ color: '#ffffff' })))
      shine.position.set(0.05, 0.05, 0.01)
      eye.add(ring, pupil, shine)
      eye.position.set(side * 0.32, 0.06, faceZ)
      eye.rotation.y = side * 0.28
      this.head.add(eye)
      this.eyes.push(eye)

      const brow = new THREE.Mesh(this.geo(new THREE.TorusGeometry(0.12, 0.018, 8, 32, Math.PI * 0.55)), glow())
      brow.position.set(side * 0.33, 0.3, faceZ + 0.01)
      brow.rotation.set(0, side * 0.28, Math.PI * 0.225)
      this.head.add(brow)
      this.brows.push(brow)

      // Quloqchinlar (headphone) + neon chekka
      const ear = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.3, 0.3, 0.16, 48)), white)
      ear.rotation.z = Math.PI / 2
      ear.position.set(side * 1.1, 0, 0)
      const earRing = new THREE.Mesh(this.geo(new THREE.TorusGeometry(0.27, 0.025, 12, 48)), glow())
      earRing.rotation.y = Math.PI / 2
      earRing.position.set(side * 1.19, 0, 0)
      const earCap = new THREE.Mesh(this.geo(new THREE.CircleGeometry(0.22, 32)), joint)
      earCap.rotation.y = side * Math.PI / 2
      earCap.position.set(side * 1.185, 0, 0)
      this.head.add(ear, earRing, earCap)
    }

    // Og'iz: tabassum yoyi + gapirganda ochiladigan ichki shakl
    this.mouth = new THREE.Mesh(this.geo(new THREE.TorusGeometry(0.13, 0.028, 8, 32, Math.PI * 0.7)), glow())
    this.mouth.position.set(0, -0.2, faceZ - 0.02)
    this.mouth.rotation.z = Math.PI + Math.PI * 0.15
    this.head.add(this.mouth)

    const innerMat = glow()
    innerMat.transparent = true
    innerMat.opacity = 0.55
    this.mouthInner = new THREE.Mesh(this.geo(new THREE.CircleGeometry(0.09, 32)), innerMat)
    this.mouthInner.position.set(0, -0.25, faceZ - 0.015)
    this.mouthInner.scale.set(1, 0.01, 1)
    this.head.add(this.mouthInner)

    // ---------- Bo'yin va tana ----------
    const neck = new THREE.Mesh(this.geo(new THREE.CylinderGeometry(0.28, 0.34, 0.5, 32)), joint)
    neck.position.y = -1.05
    this.neckPivot.position.y = -0.95
    this.head.position.y = 0.95 // pivot atrofida aylanishi uchun
    this.neckPivot.add(this.head)

    const chest = new THREE.Mesh(this.geo(new THREE.SphereGeometry(1, 48, 32)), white)
    chest.scale.set(1.05, 0.78, 0.74)
    chest.position.y = -1.95
    const collar = new THREE.Mesh(this.geo(new THREE.TorusGeometry(0.42, 0.08, 16, 48)), joint)
    collar.rotation.x = Math.PI / 2
    collar.position.y = -1.22
    this.torso.add(neck, chest, collar)

    for (const side of [-1, 1]) {
      const shoulder = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.36, 32, 24)), white)
      shoulder.position.set(side * 1.12, -1.68, 0)
      shoulder.scale.set(1, 0.9, 0.95)
      const shoulderJoint = new THREE.Mesh(this.geo(new THREE.SphereGeometry(0.3, 24, 16)), joint)
      shoulderJoint.position.set(side * 0.9, -1.64, 0)
      this.torso.add(shoulderJoint, shoulder)
    }

    // Ko'krakdagi neon halqa
    const chestDisc = new THREE.Mesh(this.geo(new THREE.CircleGeometry(0.16, 32)), black)
    chestDisc.position.set(0, -1.72, 0.735)
    this.chestRing = new THREE.Mesh(this.geo(new THREE.TorusGeometry(0.11, 0.025, 12, 40)), glow())
    this.chestRing.position.set(0, -1.72, 0.75)
    const chestDot = new THREE.Mesh(this.geo(new THREE.CircleGeometry(0.035, 20)), glow())
    chestDot.position.set(0, -1.72, 0.751)
    this.torso.add(chestDisc, this.chestRing, chestDot)

    this.root.add(this.torso, this.neckPivot)
    this.root.position.y = 0.35
  }

  setAccent(color: string) {
    this.accent.set(color)
  }

  update(f: AvatarFrame) {
    const { expr, time } = f
    const breathe = Math.sin(time * 1.6) * 0.015 * (0.6 + expr.energy)

    // Bosh: kursorga qarash + emotsiya qiyaligi + mayda "tirik" harakat
    const idleSway = Math.sin(time * 0.7) * 0.03 * (0.5 + expr.energy)
    const talkNod = f.state === 'speaking' ? Math.sin(time * 9) * 0.025 * f.audioLevel : 0
    this.neckPivot.rotation.y = f.look.yaw * 0.85 + idleSway
    this.neckPivot.rotation.x = -f.look.pitch * 0.6 + expr.headPitch + talkNod
    this.neckPivot.rotation.z = expr.headTilt + Math.sin(time * 0.5) * 0.015
    this.torso.rotation.y = f.look.yaw * 0.2
    this.root.position.y = 0.35 + breathe

    // Ko'zlar: ochiqlik, blink, nigoh siljishi
    const thinkingGlance = f.state === 'thinking' ? 0.04 : 0
    for (const eye of this.eyes) {
      const open = Math.max(0.06, expr.eyeOpen * (1 - f.blink))
      eye.scale.set(1 + (expr.eyeOpen - 1) * 0.3, open, 1)
      eye.position.x = Math.sign(eye.position.x) * 0.32 + f.look.yaw * 0.06
      eye.position.y = 0.06 + f.look.pitch * 0.05 + thinkingGlance
    }

    // Qoshlar
    this.brows.forEach((b, i) => {
      const side = i === 0 ? -1 : 1
      b.position.y = 0.3 + expr.browRaise * 0.06
      b.rotation.z = Math.PI * 0.225 + side * expr.browTilt * 0.35
    })

    // Og'iz: tabassum egriligi va ovozga sinxron ochilish
    const smile = expr.smile
    this.mouth.scale.set(1 + Math.abs(smile) * 0.25, Math.max(0.15, Math.abs(smile)) * Math.sign(smile || 1), 1)
    this.mouth.position.y = -0.2 - (smile < 0 ? 0.04 : 0)
    const open = Math.min(1, f.mouthOpen)
    this.mouthInner.scale.set(0.8 + open * 0.5, Math.max(0.01, open * 0.9), 1)
    this.mouthInner.visible = open > 0.03

    // Neon rang va intensivlik (acting holatida issiq rangga o'tadi)
    const color = this.accent.clone().lerp(WARM, Math.min(1, Math.max(0, expr.warmth)))
    const pulse = f.state === 'listening' ? 0.15 * Math.sin(time * 4) : 0
    const intensity = Math.max(0.3, expr.glow + pulse + f.audioLevel * 0.6)
    for (const m of this.glowMats) m.color.copy(color).multiplyScalar(intensity)
    this.chestRing.rotation.z += f.dt * (0.5 + expr.energy * 3)
  }

  dispose() {
    this.disposables.forEach((d) => d.dispose())
  }

  private track<T extends { dispose(): void }>(x: T): T {
    this.disposables.push(x)
    return x
  }

  private geo<T extends THREE.BufferGeometry>(g: T): T {
    return this.track(g)
  }
}
