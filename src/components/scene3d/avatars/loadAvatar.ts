// Avatar fabrikasi: sozlamadagi turga qarab procedural / GLB / VRM yuklaydi.
// Foydalanuvchi o'z modelini Sozlamalar -> Avatar orqali tanlaydi, kod o'zgarmaydi.
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { VRMLoaderPlugin, type VRM } from '@pixiv/three-vrm'
import { platform } from '../../../services/platform'
import type { AvatarConfig } from '../../../types/bridge'
import { GltfAvatar } from './GltfAvatar'
import { ProceduralBust } from './ProceduralBust'
import type { AvatarRig } from './types'
import { VrmAvatar } from './VrmAvatar'

export async function loadAvatar(cfg: AvatarConfig): Promise<AvatarRig> {
  if (cfg.type === 'procedural' || !cfg.path) {
    const bust = new ProceduralBust(cfg.accentColor)
    bust.root.scale.setScalar(cfg.scale)
    bust.root.rotation.y = cfg.rotationY
    return bust
  }

  const buffer = await platform.readFile(cfg.path)
  const loader = new GLTFLoader()
  if (cfg.type === 'vrm') loader.register((parser) => new VRMLoaderPlugin(parser))

  const gltf = await new Promise<GLTF>((resolve, reject) => loader.parse(buffer, '', resolve, reject))

  if (cfg.type === 'vrm') {
    const vrm = gltf.userData.vrm as VRM | undefined
    if (!vrm) throw new Error('Faylda VRM ma’lumoti topilmadi (oddiy .glb sifatida yuklab ko‘ring)')
    return new VrmAvatar(vrm, cfg)
  }
  return new GltfAvatar(gltf, cfg)
}

/** Fayl nomidan avatar turini aniqlash */
export function avatarTypeFromPath(path: string): 'glb' | 'vrm' {
  const name = path.split('#').pop() ?? path
  return /\.vrm$/i.test(name) ? 'vrm' : 'glb'
}
