import { Cartesian3, Matrix4, Transforms } from 'cesium'

import type { AssetStore } from '../assets/AssetStore'
import { getCesiumUniformState, type CesiumPrivateContext, type CesiumTexture } from '../bridge/cesium-1.133'
import type { PvsGBufferPass } from '../gbuffer/PvsGBufferPass'
import { FullscreenPass } from '../framegraph/FullscreenPass'
import { SOURCE_LITTLEST_TOKYO_LOCAL_LIGHT_SHADER } from '../source-port/SourceLittlestTokyoLightShaders'

const SOURCE_SCALE = 0.01
const POINT_POSITIONS = [
  [95, 115, 29],
  [64, 85, 184],
  [196, 85, 209],
  [196, 75, 43],
  [168, 72, -166]
] as const
const RECT_LIGHTS = [
  { position: [-130, 46, 75], rotationY: Math.PI / 2, width: 1.4, height: 0.4 },
  { position: [-68, 43, 145], rotationY: Math.PI, width: 0.8, height: 0.7 },
  { position: [-52, 43, -77], rotationY: Math.PI / 4, width: 0.8, height: 0.7 }
] as const

function srgbToLinear(value: number): number {
  return value < 0.04045
    ? value * 0.0773993808
    : (value * 0.9478672986 + 0.0521327014) ** 2.4
}

/** Cesium coordinate/resource carrier for the lights declared by LittlestTokyo.tsx. */
export class SourceLittlestTokyoLightPass {
  private readonly pass: FullscreenPass
  private readonly sourceToWorld = new Matrix4()
  private readonly pointWorld = POINT_POSITIONS.map(() => new Cartesian3())
  private readonly pointEye = POINT_POSITIONS.map(() => new Cartesian3())
  private readonly rectWorld = RECT_LIGHTS.map(() => new Cartesian3())
  private readonly rectEye = RECT_LIGHTS.map(() => new Cartesian3())
  private readonly rectHalfWidthWorld = RECT_LIGHTS.map(() => new Cartesian3())
  private readonly rectHalfHeightWorld = RECT_LIGHTS.map(() => new Cartesian3())
  private readonly rectHalfWidthEye = RECT_LIGHTS.map(() => new Cartesian3())
  private readonly rectHalfHeightEye = RECT_LIGHTS.map(() => new Cartesian3())
  private readonly pointRed = new Cartesian3(0.1, 0, 0)
  private readonly pointOrange = new Cartesian3(0.1, srgbToLinear(165 / 255) * 0.1, 0)
  private readonly rectYellow = new Cartesian3(0.1, 0.1, 0)
  private input?: CesiumTexture
  private intensity = 0

  constructor(
    private readonly context: CesiumPrivateContext,
    origin: Cartesian3,
    gbuffer: PvsGBufferPass,
    assets: AssetStore
  ) {
    this.setOrigin(origin)
    this.pass = new FullscreenPass({
      name: 'source-littlest-tokyo-local-lights',
      fragmentShader: SOURCE_LITTLEST_TOKYO_LOCAL_LIGHT_SHADER,
      uniforms: {
        inputBuffer: () => this.input,
        normalBuffer: () => gbuffer.normalTexture,
        distanceBuffer: () => gbuffer.distanceTexture,
        albedoBuffer: () => gbuffer.albedoTexture,
        sourceMaterialBuffer: () => gbuffer.specularTexture,
        dfgLUT: () => assets.get('three-dfg'),
        ltc_1: () => assets.get('three-ltc-1'),
        ltc_2: () => assets.get('three-ltc-2'),
        inverseProjectionMatrix: () => getCesiumUniformState(context).inverseProjection,
        sourcePerspectiveCamera: () => getCesiumUniformState(context).projection[15] === 0,
        localLightIntensity: () => this.intensity,
        pointLightPosition0: () => this.pointEye[0],
        pointLightPosition1: () => this.pointEye[1],
        pointLightPosition2: () => this.pointEye[2],
        pointLightPosition3: () => this.pointEye[3],
        pointLightPosition4: () => this.pointEye[4],
        pointLightColor0: () => this.pointRed,
        pointLightColor1: () => this.pointOrange,
        rectLightPosition0: () => this.rectEye[0],
        rectLightPosition1: () => this.rectEye[1],
        rectLightPosition2: () => this.rectEye[2],
        rectLightHalfWidth0: () => this.rectHalfWidthEye[0],
        rectLightHalfWidth1: () => this.rectHalfWidthEye[1],
        rectLightHalfWidth2: () => this.rectHalfWidthEye[2],
        rectLightHalfHeight0: () => this.rectHalfHeightEye[0],
        rectLightHalfHeight1: () => this.rectHalfHeightEye[1],
        rectLightHalfHeight2: () => this.rectHalfHeightEye[2],
        rectLightColor: () => this.rectYellow
      }
    })
  }

  execute(input: CesiumTexture, intensity: number, width: number, height: number): CesiumTexture {
    this.input = input
    this.intensity = intensity
    const view = getCesiumUniformState(this.context).view as Matrix4
    this.pointWorld.forEach((value, index) => {
      Matrix4.multiplyByPoint(view, value, this.pointEye[index])
    })
    this.rectWorld.forEach((value, index) => {
      Matrix4.multiplyByPoint(view, value, this.rectEye[index])
      Matrix4.multiplyByPointAsVector(view, this.rectHalfWidthWorld[index], this.rectHalfWidthEye[index])
      Matrix4.multiplyByPointAsVector(view, this.rectHalfHeightWorld[index], this.rectHalfHeightEye[index])
    })
    return this.pass.execute(this.context, width, height)
  }

  get name(): string {
    return this.pass.name
  }

  setOrigin(origin: Cartesian3): void {
    Matrix4.clone(Transforms.eastNorthUpToFixedFrame(origin), this.sourceToWorld)
    POINT_POSITIONS.forEach((value, index) => {
      Cartesian3.clone(this.sourcePoint(value), this.pointWorld[index])
    })
    RECT_LIGHTS.forEach((value, index) => {
      Cartesian3.clone(this.sourcePoint(value.position), this.rectWorld[index])
      Cartesian3.clone(
        this.sourceVector([
          Math.cos(value.rotationY) * value.width * 0.5,
          0,
          -Math.sin(value.rotationY) * value.width * 0.5
        ]),
        this.rectHalfWidthWorld[index]
      )
      Cartesian3.clone(
        this.sourceVector([0, value.height * 0.5, 0]),
        this.rectHalfHeightWorld[index]
      )
    })
  }

  destroy(): void {
    this.pass.destroy()
  }

  private sourcePoint(value: readonly number[]): Cartesian3 {
    return Matrix4.multiplyByPoint(
      this.sourceToWorld,
      // Reference world is North-Up-East; Cesium carrier is East-North-Up.
      new Cartesian3(value[2] * SOURCE_SCALE, value[0] * SOURCE_SCALE, value[1] * SOURCE_SCALE),
      new Cartesian3()
    )
  }

  private sourceVector(value: readonly number[]): Cartesian3 {
    return Matrix4.multiplyByPointAsVector(
      this.sourceToWorld,
      new Cartesian3(value[2] * SOURCE_SCALE, value[0] * SOURCE_SCALE, value[1] * SOURCE_SCALE),
      new Cartesian3()
    )
  }
}
