import {
  Cartesian3,
  Ellipsoid,
  PixelDatatype,
  PixelFormat,
  TextureMagnificationFilter,
  TextureMinificationFilter
} from 'cesium'

import type { AssetStore } from '../assets/AssetStore'
import {
  CubeMap,
  Sampler,
  TextureWrap,
  copyFramebufferTextureToCubeMapFace,
  type CesiumCubeMap,
  type CesiumPrivateContext,
  type CesiumTexture
} from '../bridge/cesium-1.133'
import { FullscreenPass } from '../framegraph/FullscreenPass'
import { createSourceAtmosphereUniforms } from '../source-port/SourceAtmosphereUniforms'
import { createSourceSkyCubemapShader } from '../source-port/SourceAtmosphereShaders'
import { SourceSkyPmrem } from './SourceSkyPmrem'
import { SkyResourceScope } from './SkyResourceScope'

const FACE_NAMES = [
  'positiveX',
  'negativeX',
  'positiveY',
  'negativeY',
  'positiveZ',
  'negativeZ'
] as const

/**
 * Sky-EnvironmentMap's RenderCubeTexture carrier, currently fixed to DPR 1's
 * 64px target. Source DPR/memo gaps are recorded in doc 06.
 */
export class SourceSkyEnvironmentMap {
  readonly resolution = 64
  correctAltitude: boolean

  private readonly context: CesiumPrivateContext
  private readonly cubeCameraPosition: Cartesian3
  private readonly altitudeCorrection = new Cartesian3()
  private readonly surfacePosition = new Cartesian3()
  private readonly surfaceNormal = new Cartesian3()
  private readonly passes: FullscreenPass[]
  private readonly cubeMap: CesiumCubeMap
  private readonly pmrem: SourceSkyPmrem
  private readonly resources = new SkyResourceScope()
  private destroyed = false

  constructor(
    context: CesiumPrivateContext,
    assets: AssetStore,
    cubeCameraPosition: Cartesian3,
    sunDirection: () => Cartesian3,
    moonDirection: () => Cartesian3,
    options: {
      sun?: boolean
      moon?: boolean
      sunAngularRadius?: number
      correctAltitude?: boolean
    } = {}
  ) {
    this.context = context
    this.correctAltitude = options.correctAltitude ?? true
    this.cubeCameraPosition = Cartesian3.clone(cubeCameraPosition)
    try {
      this.cubeMap = this.resources.own(
        new CubeMap({
          context: context as any,
          width: this.resolution,
          height: this.resolution,
          pixelFormat: PixelFormat.RGBA,
          pixelDatatype: PixelDatatype.HALF_FLOAT,
          flipY: false,
          skipColorSpaceConversion: true,
          sampler: new Sampler({
            wrapS: TextureWrap.CLAMP_TO_EDGE,
            wrapT: TextureWrap.CLAMP_TO_EDGE,
            minificationFilter: TextureMinificationFilter.LINEAR,
            magnificationFilter: TextureMagnificationFilter.LINEAR
          })
        })
      )
      this.pmrem = this.resources.own(new SourceSkyPmrem(context))
      const sunAngularRadius = options.sunAngularRadius ?? 0.1
      const shader = createSourceSkyCubemapShader({
        combinedScattering: assets.combinedScattering,
        sun: options.sun ?? true,
        moon: options.moon ?? true
      })
      this.passes = FACE_NAMES.map((_face, faceIndex) =>
        this.resources.own(
          new FullscreenPass({
            name: `source-sky-cubemap-${faceIndex}`,
            fragmentShader: shader,
            fixedSize: [this.resolution, this.resolution],
            uniforms: {
              ...createSourceAtmosphereUniforms(assets),
              // <Sky sunAngularRadius={0.1}/> updates both source uniforms.
              cesiumAtmosphereSunAngularRadius: sunAngularRadius,
              cosSunAngularRadius: Math.cos(sunAngularRadius),
              sunDirection,
              moonDirection,
              moonAngularRadius: 0.0045,
              lunarRadianceScale: 1,
              groundAlbedo: Cartesian3.ZERO,
              cubeFaceIndex: faceIndex,
              cubeCameraPosition: () => this.cubeCameraPosition,
              altitudeCorrection: () => this.altitudeCorrection
            }
          })
        )
      )
      this.updateAltitudeCorrection()
    } catch (error) {
      throw this.resources.rollback(error)
    }
  }

  execute(): CesiumTexture {
    if (this.destroyed) throw new Error('[CesiumEffects] source sky cubemap destroyed')
    this.updateAltitudeCorrection()
    this.passes.forEach((pass, index) => {
      const texture = pass.execute(this.context, this.resolution, this.resolution)
      copyFramebufferTextureToCubeMapFace(
        this.context,
        texture,
        this.cubeMap,
        FACE_NAMES[index],
        this.resolution,
        this.resolution
      )
    })
    return this.pmrem.execute(this.cubeMap)
  }

  get texture(): CesiumCubeMap {
    if (this.destroyed) throw new Error('[CesiumEffects] source sky cubemap destroyed')
    return this.cubeMap
  }

  get prefilteredTexture(): CesiumTexture {
    if (this.destroyed) throw new Error('[CesiumEffects] source sky cubemap destroyed')
    return this.pmrem.texture
  }

  setPosition(position: Cartesian3): void {
    Cartesian3.clone(position, this.cubeCameraPosition)
    this.updateAltitudeCorrection()
  }

  destroy(): void {
    this.destroyed = true
    this.resources.destroy()
  }

  private updateAltitudeCorrection(): void {
    // AtmosphereMaterialBase.copyCameraSettings clears this uniform when the
    // context flag is disabled. Do not move the cube's ECEF location anchor.
    if (!this.correctAltitude) {
      Cartesian3.clone(Cartesian3.ZERO, this.altitudeCorrection)
      return
    }
    const surface = Ellipsoid.WGS84.scaleToGeodeticSurface(
      this.cubeCameraPosition,
      this.surfacePosition
    )
    if (surface == null) {
      Cartesian3.clone(Cartesian3.ZERO, this.altitudeCorrection)
      return
    }
    Ellipsoid.WGS84.geodeticSurfaceNormal(surface, this.surfaceNormal)
    Cartesian3.multiplyByScalar(this.surfaceNormal, 6360000, this.altitudeCorrection)
    Cartesian3.subtract(this.altitudeCorrection, surface, this.altitudeCorrection)
  }
}
