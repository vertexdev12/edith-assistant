// .vrm avatar (VRM 0.x / 1.0): ifodalar expressionManager orqali, nigoh
// lookAt orqali, bosh — humanoid "head" suyagi orqali boshqariladi.
import * as THREE from 'three'
import { VRMUtils, type VRM } from '@pixiv/three-vrm'
import type { AvatarConfig } from '../../../types/bridge'
import type { AvatarFrame, AvatarRig } from './types'

export class VrmAvatar implements AvatarRig {
  root = new THREE.Group()
  focus = new THREE.Vector3(0, 1.35, 0)
  frameHeight = 1.0
  private lookTarget = new THREE.Object3D()
  private head: THREE.Object3D | null

  constructor(private vrm: VRM, cfg: AvatarConfig) {
    VRMUtils.rotateVRM0(vrm) // VRM 0.x modellar orqaga qarab turadi
    this.root.add(vrm.scene)
    vrm.scene.scale.setScalar(cfg.scale)
    vrm.scene.position.y = cfg.offsetY
    vrm.scene.rotation.y += cfg.rotationY

    this.root.add(this.lookTarget)
    if (vrm.lookAt) vrm.lookAt.target = this.lookTarget

    this.head = vrm.humanoid?.getNormalizedBoneNode('head') ?? null
    // Qo'llarni pastga tushiramiz (T-poza o'rniga)
    for (const [bone, z] of [['leftUpperArm', 1.2], ['rightUpperArm', -1.2]] as const) {
      const node = vrm.humanoid?.getNormalizedBoneNode(bone)
      if (node) node.rotation.z = z
    }

    vrm.scene.updateMatrixWorld(true)
    if (this.head) {
      this.head.getWorldPosition(this.focus)
      this.focus.y -= 0.12
    }
    this.frameHeight = 0.75 * cfg.scale
  }

  setAccent() {
    /* VRM materiallari o'z rangini saqlaydi */
  }

  update(f: AvatarFrame) {
    const { expr } = f
    const em = this.vrm.expressionManager
    if (em) {
      em.setValue('aa', Math.min(1, f.mouthOpen))
      em.setValue('happy', Math.max(0, expr.smile - 0.25) * 1.2)
      em.setValue('sad', Math.max(0, -expr.smile))
      em.setValue('surprised', Math.max(0, expr.browRaise - 0.5) * 2)
      em.setValue('angry', Math.max(0, expr.browTilt - 0.2))
      em.setValue('blink', Math.max(f.blink, 1 - Math.min(1, expr.eyeOpen)))
    }
    // Nigoh nishoni — kamera oldida, kursor yo'nalishida
    this.lookTarget.position.set(
      this.focus.x + Math.sin(f.look.yaw) * 2,
      this.focus.y + 0.1 + Math.sin(f.look.pitch) * 2,
      this.focus.z + 2,
    )
    if (this.head) {
      this.head.rotation.set(-f.look.pitch * 0.4 + expr.headPitch, f.look.yaw * 0.6, expr.headTilt)
    }
    this.vrm.update(f.dt)
  }

  dispose() {
    VRMUtils.deepDispose(this.vrm.scene)
  }
}
