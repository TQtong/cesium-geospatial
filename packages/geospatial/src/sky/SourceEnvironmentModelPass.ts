import { Matrix3 } from 'cesium'

import type { CesiumPrivateContext, CesiumTexture } from '../bridge/cesium-1.133'
import type { PvsGBufferPass } from '../gbuffer/PvsGBufferPass'
import { FullscreenPass } from '../framegraph/FullscreenPass'
import { SOURCE_STANDARD_ENVIRONMENT_SHADER } from '../source-port/SourceStandardLightShaders'
import type { AssetStore } from '../assets/AssetStore'

/**
 * Cesium carrier for Three r184 scene.environment on existing PVS geometry.
 * All BRDF/PMREM math lives in the copied r184 active path; this class only
 * supplies Cesium scene, material and camera buffers.
 * Case 13 supplies raw Standard material inputs; glTF unlit pixels bypass IBL.
 * Physical extensions and explicit material.envMap are not silently substituted.
 */
export class SourceEnvironmentModelPass {
  private readonly pass: FullscreenPass
  private readonly envMapRotation = Matrix3.clone(Matrix3.IDENTITY)
  private pmrem?: CesiumTexture
  private sceneColor?: CesiumTexture
  private directLight?: CesiumTexture
  private enabled = true

  constructor(context: CesiumPrivateContext, gbuffer: PvsGBufferPass, assets: AssetStore) {
    this.pass = new FullscreenPass({
      name: 'source-model-environment',
      fragmentShader: SOURCE_STANDARD_ENVIRONMENT_SHADER,
      uniforms: {
        sceneBuffer: () => this.sceneColor,
        directLightBuffer: () => this.directLight,
        normalBuffer: () => gbuffer.normalTexture,
        albedoBuffer: () => gbuffer.albedoTexture,
        distanceBuffer: () => gbuffer.distanceTexture,
        sourceMaterialBuffer: () => gbuffer.specularTexture,
        envMap: () => this.pmrem,
        dfgLUT: () => assets.get('three-dfg'),
        inverseProjectionMatrix: () => (context as any).uniformState.inverseProjection,
        viewMatrix: () => (context as any).uniformState.view,
        envMapRotation: () => this.envMapRotation,
        envMapIntensity: 1,
        enabled: () => this.enabled,
        sourcePerspectiveCamera: () => !(context as any).uniformState.orthographicIn3D
      }
    })
  }

  execute(options: {
    pmrem: CesiumTexture
    sceneColor: CesiumTexture
    directLight: CesiumTexture
    enabled: boolean
    context: CesiumPrivateContext
    width: number
    height: number
  }): CesiumTexture {
    this.pmrem = options.pmrem
    this.sceneColor = options.sceneColor
    this.directLight = options.directLight
    this.enabled = options.enabled
    return this.pass.execute(options.context, options.width, options.height)
  }

  get name(): string {
    return this.pass.name
  }

  destroy(): void {
    this.pass.destroy()
  }
}
