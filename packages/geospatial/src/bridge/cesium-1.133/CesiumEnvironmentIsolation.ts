import { Color } from 'cesium'

import type { CesiumScenePrivate } from './privateTypes'

/** Owned Story page isolation, including async loading before the HDR gateway. */
export class CesiumEnvironmentIsolation {
  private readonly scene: CesiumScenePrivate
  private readonly saved: {
    skyBox?: boolean
    skyAtmosphere?: boolean
    sun?: boolean
    moon?: boolean
    groundAtmosphere?: boolean
    sunBloom: boolean
    fog: boolean
    backgroundColor: Color
  }
  private destroyed = false

  constructor(scene: CesiumScenePrivate) {
    this.scene = scene
    this.saved = {
      skyBox: scene.skyBox?.show,
      skyAtmosphere: scene.skyAtmosphere?.show,
      sun: scene.sun?.show,
      moon: scene.moon?.show,
      groundAtmosphere: scene.globe?.showGroundAtmosphere,
      sunBloom: scene.sunBloom,
      fog: scene.fog.enabled,
      backgroundColor: Color.clone(scene.backgroundColor)
    }
    if (scene.skyBox != null) scene.skyBox.show = false
    if (scene.skyAtmosphere != null) scene.skyAtmosphere.show = false
    if (scene.sun != null) scene.sun.show = false
    if (scene.moon != null) scene.moon.show = false
    if (scene.globe != null) scene.globe.showGroundAtmosphere = false
    scene.sunBloom = false
    scene.fog.enabled = false
    scene.backgroundColor = Color.BLACK
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    const scene = this.scene
    if (scene.skyBox != null && this.saved.skyBox != null) scene.skyBox.show = this.saved.skyBox
    if (scene.skyAtmosphere != null && this.saved.skyAtmosphere != null) {
      scene.skyAtmosphere.show = this.saved.skyAtmosphere
    }
    if (scene.sun != null && this.saved.sun != null) scene.sun.show = this.saved.sun
    if (scene.moon != null && this.saved.moon != null) scene.moon.show = this.saved.moon
    if (scene.globe != null && this.saved.groundAtmosphere != null) {
      scene.globe.showGroundAtmosphere = this.saved.groundAtmosphere
    }
    scene.sunBloom = this.saved.sunBloom
    scene.fog.enabled = this.saved.fog
    scene.backgroundColor = Color.clone(this.saved.backgroundColor)
  }
}
