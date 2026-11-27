// Har qanday .glb model: avtomatik masshtab, bosh suyagi orqali nigoh,
// morph target'lar orqali og'iz/emotsiya, ichki animatsiya (idle) ijrosi.
import * as THREE from 'three'
import type { GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { AvatarConfig } from '../../../types/bridge'
import type { AvatarFrame, AvatarRig } from './types'

/** Umumiy parametr -> modelda bo'lishi mumkin bo'lgan morph target nomlari */
const DEFAULT_MORPH_CANDIDATES: Record<string, string[]> = {
  mouthOpen: ['jawOpen', 'mouthOpen', 'viseme_aa', 'aa', 'A', 'MouthOpen'],
  smile: ['mouthSmile', 'mouthSmileLeft', 'smile', 'happy', 'Joy', 'Smile'],
  frown: ['mouthFrownLeft', 'mouthFrown', 'sad', 'Sorrow'],
  blink: ['eyesClosed', 'eyeBlinkLeft', 'blink', 'Blink', 'EyeBlink'],
  blinkRight: ['eyeBlinkRight'],
  browUp: ['browInnerUp', 'browUp', 'surprised', 'Surprised'],
  browDown: ['browDownLeft', 'browDown', 'angry', 'Angry'],
}

interface MorphBinding {
  mesh: THREE.Mesh
  index: number
}

export class GltfAvatar implements AvatarRig {
  root = new THREE.Group()
  focus = new THREE.Vector3()
  frameHeight = 3
  private headBone: THREE.Object3D | null = null
  private headBase = new THREE.Euler()
  private mixer: THREE.AnimationMixer | null = null
  private morphs = new Map<string, MorphBinding[]>()
  private emissive: THREE.MeshStandardMaterial[] = []
  private accent = new THREE.Color('#3fd4ff')

  constructor(gltf: GLTF, cfg: AvatarConfig) {
    const model = gltf.scene
    this.root.add(model)

    // Avtomatik o'lcham: modelni ~3.4 birlik balandlikka keltiramiz
    const box = new THREE.Box3().setFromObject(model)
    const size = box.getSize(new THREE.Vector3())
    const fit = (3.4 / Math.max(size.y, 0.001)) * cfg.scale
    model.scale.setScalar(fit)
    const center = box.getCenter(new THREE.Vector3()).multiplyScalar(fit)
    model.position.sub(center)
    model.position.y += cfg.offsetY
    model.rotation.y = cfg.rotationY

    this.headBone = findHead(model)
    if (this.headBone) this.headBase.copy(this.headBone.rotation)

    // Bust kadrlash: bosh bo'lsa — boshga, aks holda yuqori qismga
    this.root.updateMatrixWorld(true)
    if (this.headBone) {
      this.headBone.getWorldPosition(this.focus)
      this.focus.y -= 0.35
      this.frameHeight = 2.2
    } else {
      this.focus.set(0, 0.6, 0)
      this.frameHeight = 3.4
    }

    this.collectMorphs(model, cfg.morphMap)
    model.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      for (const m of mats) {
        const sm = m as THREE.MeshStandardMaterial
        if (sm.emissive && sm.emissive.getHex() !== 0) this.emissive.push(sm)
      }
    })

    if (gltf.animations.length) {
      this.mixer = new THREE.AnimationMixer(model)
      const idle = gltf.animations.find((a) => /idle|breath|wait/i.test(a.name)) ?? gltf.animations[0]
      this.mixer.clipAction(idle).play()
    }
  }

  private collectMorphs(model: THREE.Object3D, map?: Record<string, string>) {
    const meshes: THREE.Mesh[] = []
    model.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh && m.morphTargetDictionary) meshes.push(m)
    })
    for (const [param, candidates] of Object.entries(DEFAULT_MORPH_CANDIDATES)) {
      const names = map?.[param] ? [map[param], ...candidates] : candidates
      const bindings: MorphBinding[] = []
      for (const mesh of meshes) {
        const dict = mesh.morphTargetDictionary!
        const name = names.find((n) => n in dict)
        if (name) bindings.push({ mesh, index: dict[name] })
      }
      if (bindings.length) this.morphs.set(param, bindings)
    }
  }

  private setMorph(param: string, value: number) {
    for (const b of this.morphs.get(param) ?? []) {
      if (b.mesh.morphTargetInfluences) b.mesh.morphTargetInfluences[b.index] = THREE.MathUtils.clamp(value, 0, 1)
    }
  }

  setAccent(color: string) {
    this.accent.set(color)
  }

  update(f: AvatarFrame) {
    this.mixer?.update(f.dt)
    const { expr } = f
    if (this.headBone) {
      this.headBone.rotation.set(
        this.headBase.x - f.look.pitch * 0.5 + expr.headPitch,
        this.headBase.y + f.look.yaw * 0.7,
        this.headBase.z + expr.headTilt,
      )
    } else {
      this.root.rotation.y = f.look.yaw * 0.4
      this.root.rotation.x = -f.look.pitch * 0.2
    }
    this.root.position.y = Math.sin(f.time * 1.6) * 0.01

    this.setMorph('mouthOpen', f.mouthOpen)
    this.setMorph('smile', Math.max(0, expr.smile))
    this.setMorph('frown', Math.max(0, -expr.smile))
    const blink = Math.max(f.blink, 1 - Math.min(1, expr.eyeOpen))
    this.setMorph('blink', blink)
    this.setMorph('blinkRight', blink)
    this.setMorph('browUp', Math.max(0, expr.browRaise))
    this.setMorph('browDown', Math.max(0, expr.browTilt))

    const color = this.accent.clone().lerp(new THREE.Color('#ffb547'), expr.warmth)
    for (const m of this.emissive) {
      m.emissive.copy(color)
      m.emissiveIntensity = expr.glow + f.audioLevel * 0.5
    }
  }

  dispose() {
    this.mixer?.stopAllAction()
    this.root.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.geometry.dispose()
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
      mats.forEach((m) => m.dispose())
    })
  }
}

export function findHead(root: THREE.Object3D): THREE.Object3D | null {
  let found: THREE.Object3D | null = null
  root.traverse((o) => {
    if (!found && /(^|[^a-z])head($|[^a-z_])/i.test(o.name) && !/top|end|nub/i.test(o.name)) found = o
  })
  return found
}
