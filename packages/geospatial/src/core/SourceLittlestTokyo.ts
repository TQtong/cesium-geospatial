import {
  Cartesian3,
  Model
} from 'cesium'

import {
  registerSourceModelEmissive,
  setSourceModelEmissiveIntensity
} from '../bridge/cesium-1.133'
import { resolveAssetRoot } from '../assets/urls'
import { getSourceSunLightLuminance } from '../source-port/SourceSunLightColor'
import { getSourceSunDirectionEcef } from '../source-port/SourceCelestialDirections'

/** Cesium carrier for the non-Three parts of `helpers/LittlestTokyo.tsx`. */
export class SourceLittlestTokyo {
  readonly materialCount: number
  luminance = 0
  lightIntensity: 0 | 1 = 0

  private readonly sunDirection = new Cartesian3()

  private constructor(
    private readonly model: Model,
    private readonly worldPosition: Cartesian3,
    private readonly transmittance: ArrayBuffer
  ) {
    this.materialCount = registerSourceModelEmissive(model)
  }

  setWorldPosition(position: Cartesian3): void {
    Cartesian3.clone(position, this.worldPosition)
  }

  static async create(
    model: Model,
    worldPosition: Cartesian3,
    signal?: AbortSignal,
    assetBaseUrl?: string
  ): Promise<SourceLittlestTokyo> {
    const response = await fetch(`${resolveAssetRoot(assetBaseUrl)}/atmosphere/transmittance.bin`, { signal })
    if (!response.ok) {
      throw new Error(`[CesiumEffects] Littlest Tokyo transmittance: HTTP ${response.status}`)
    }
    const transmittance = await response.arrayBuffer()
    if (signal?.aborted || model.isDestroyed()) throw new Error('[CesiumEffects] discarded Tokyo scene generation')
    return new SourceLittlestTokyo(
      model,
      Cartesian3.clone(worldPosition),
      transmittance
    )
  }

  /** Direct Story threshold: `luminance < 0.25 ? 1 : 0`. */
  update(date: Date, correctAltitude: boolean): void {
    getSourceSunDirectionEcef(date, this.sunDirection)
    this.luminance = getSourceSunLightLuminance(
      this.transmittance,
      this.worldPosition,
      this.sunDirection,
      correctAltitude
    )
    this.lightIntensity = this.luminance < 0.25 ? 1 : 0
    // The derived carrier GLB already contains the source's fixed 0.5
    // emissive factor. Keep that shader variant compiled and apply only the
    // Story's 0/1 setLightIntensity switch in the Cesium PVS replay.
    setSourceModelEmissiveIntensity(this.model, this.lightIntensity)
  }
}
