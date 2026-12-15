import { PostProcessStage } from 'cesium'
import type { Scene } from 'cesium'

import { SUPPORTED_CESIUM_VERSION } from '../../runtime/types'
import { inspectCapabilities } from './capabilities'
import { assertCesiumPrivateBridge } from './versionGate'
import type { Framebuffer, Texture } from './privateExports'
import type {
  CesiumPostProcessCollectionPrivate,
  CesiumPrivateContext,
  CesiumScenePrivate
} from './privateTypes'

const PASSTHROUGH = /* glsl */ `
uniform sampler2D colorTexture;
in vec2 v_textureCoordinates;
void main() {
  out_FragColor = texture(colorTexture, v_textureCoordinates);
}
`

interface GatewayCallbacks {
  execute: (
    context: CesiumPrivateContext,
    colorTexture: Texture,
    depthTexture: Texture,
    idTexture: Texture
  ) => void
  copy: (context: CesiumPrivateContext, framebuffer?: Framebuffer) => void
  fatal: (error: unknown) => void
}

interface EnvironmentSnapshot {
  highDynamicRange: boolean
  groundAtmosphere?: boolean
  skyAtmosphere?: boolean
  skyBox?: boolean
  sun?: boolean
  moon?: boolean
  fog: boolean
  sunBloom: boolean
  fxaa: boolean
  bloom: boolean
  ambientOcclusion: boolean
  toneMapping?: boolean
  autoExposure?: boolean
}

class CesiumGatewayCleanupError extends Error {
  readonly cause: unknown
  readonly cleanupFailures: readonly string[]

  constructor(phase: 'rollback' | 'destroy', cleanupFailures: readonly string[], cause?: unknown) {
    super(`[CesiumEffects] gateway ${phase} failed for ${cleanupFailures.join(', ')}`)
    this.name = 'CesiumGatewayCleanupError'
    this.cause = cause
    this.cleanupFailures = [...cleanupFailures]
  }
}

export class CesiumFrameGateway {
  readonly scene: CesiumScenePrivate
  readonly capabilityReport
  readonly cleanupFailures: string[] = []

  private readonly collection: CesiumPostProcessCollectionPrivate
  private readonly sentinel: PostProcessStage
  private readonly originalExecute: CesiumPostProcessCollectionPrivate['execute']
  private readonly originalCopy: CesiumPostProcessCollectionPrivate['copy']
  private readonly wrappedExecute: CesiumPostProcessCollectionPrivate['execute']
  private readonly wrappedCopy: CesiumPostProcessCollectionPrivate['copy']
  private readonly snapshot: EnvironmentSnapshot
  private destroyed = false
  private failed = false

  constructor(scene: Scene, callbacks: GatewayCallbacks) {
    this.scene = scene as CesiumScenePrivate
    assertCesiumPrivateBridge(scene)
    this.collection = this.scene.postProcessStages
    this.capabilityReport = inspectCapabilities(this.scene._context)
    if (!this.capabilityReport.supported) {
      throw new Error(
        `[CesiumEffects] capability gate failed: ${this.capabilityReport.failures.join(', ')}`
      )
    }
    if (this.capabilityReport.cesiumVersion !== SUPPORTED_CESIUM_VERSION) {
      throw new Error(`[CesiumEffects] private bridge supports ${SUPPORTED_CESIUM_VERSION} only`)
    }

    const sceneAny = this.scene as unknown as Record<string, any>
    this.snapshot = {
      highDynamicRange: this.scene.highDynamicRange,
      groundAtmosphere: sceneAny.globe?.showGroundAtmosphere,
      skyAtmosphere: sceneAny.skyAtmosphere?.show,
      skyBox: sceneAny.skyBox?.show,
      sun: sceneAny.sun?.show,
      moon: sceneAny.moon?.show,
      fog: this.scene.fog.enabled,
      sunBloom: this.scene.sunBloom,
      fxaa: this.collection.fxaa.enabled,
      bloom: this.collection.bloom.enabled,
      ambientOcclusion: this.collection.ambientOcclusion.enabled,
      toneMapping: this.collection._tonemapping?.enabled,
      autoExposure: this.collection._autoExposureEnabled
    }

    this.originalExecute = this.collection.execute
    this.originalCopy = this.collection.copy
    this.sentinel = new PostProcessStage({
      name: `cesium-effects-frame-gateway-${crypto.randomUUID()}`,
      fragmentShader: PASSTHROUGH
    })
    const gateway = this
    this.wrappedExecute = function (
      context: CesiumPrivateContext,
      colorTexture: Texture,
      depthTexture: Texture,
      idTexture: Texture
    ): void {
      if (gateway.destroyed) {
        gateway.originalExecute.call(this, context, colorTexture, depthTexture, idTexture)
        return
      }
      if (gateway.failed) return
      try {
        callbacks.execute(context, colorTexture, depthTexture, idTexture)
      } catch (error) {
        gateway.failed = true
        callbacks.fatal(error)
        // Do not execute a second renderer over a partially written frame.
        // Runtime notification/teardown is deferred until Scene's execute/copy
        // stack has unwound; removing the sentinel here leaves Cesium's current
        // _activeStages pointing at a destroyed stage until its next update.
      }
    }
    this.wrappedCopy = function (
      context: CesiumPrivateContext,
      framebuffer?: Framebuffer
    ): void {
      if (gateway.destroyed) {
        gateway.originalCopy.call(this, context, framebuffer)
        return
      }
      if (gateway.failed) return
      try {
        callbacks.copy(context, framebuffer)
      } catch (error) {
        gateway.failed = true
        callbacks.fatal(error)
      }
    }

    try {
      this.applyStrictEnvironment(sceneAny)
      this.collection.add(this.sentinel)
      this.collection.execute = this.wrappedExecute
      this.collection.copy = this.wrappedCopy
    } catch (error) {
      // A wrapper left behind by a throwing setter must never call the failed graph.
      this.destroyed = true
      this.cleanup()
      if (this.cleanupFailures.length > 0) {
        throw new CesiumGatewayCleanupError('rollback', this.cleanupFailures, error)
      }
      throw error
    }
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.cleanup()
    if (this.cleanupFailures.length > 0) {
      throw new CesiumGatewayCleanupError('destroy', this.cleanupFailures)
    }
  }

  private cleanup(): void {
    this.attemptCleanup('wrapper.execute', () => {
      if (this.collection.execute === this.wrappedExecute) this.collection.execute = this.originalExecute
    })
    this.attemptCleanup('wrapper.copy', () => {
      if (this.collection.copy === this.wrappedCopy) this.collection.copy = this.originalCopy
    })
    this.attemptCleanup('sentinel', () => {
      // remove() owns destruction when it returns true. If it throws after
      // detaching, do not retry a potentially partially applied destructor.
      const removed = this.collection.remove(this.sentinel)
      if (!removed) {
        if (this.collection.getStageByName(this.sentinel.name) === this.sentinel) {
          throw new Error('[CesiumEffects] sentinel is only partially registered')
        }
        if (!this.sentinel.isDestroyed()) this.sentinel.destroy()
      }
    })
    this.restoreSnapshot(this.scene as unknown as Record<string, any>)
  }

  private attemptCleanup(label: string, action: () => void): void {
    try {
      action()
    } catch {
      // Stable ownership labels only; raw cleanup errors may contain credentials.
      this.cleanupFailures.push(label)
    }
  }

  private applyStrictEnvironment(sceneAny: Record<string, any>): void {
    this.scene.highDynamicRange = true
    if (sceneAny.globe != null) sceneAny.globe.showGroundAtmosphere = false
    if (sceneAny.skyAtmosphere != null) sceneAny.skyAtmosphere.show = false
    if (sceneAny.skyBox != null) sceneAny.skyBox.show = false
    if (sceneAny.sun != null) sceneAny.sun.show = false
    if (sceneAny.moon != null) sceneAny.moon.show = false
    this.scene.fog.enabled = false
    this.scene.sunBloom = false
    this.collection.fxaa.enabled = false
    this.collection.bloom.enabled = false
    this.collection.ambientOcclusion.enabled = false
    if (this.collection._tonemapping != null) this.collection._tonemapping.enabled = false
    if ('_autoExposureEnabled' in this.collection) this.collection._autoExposureEnabled = false
  }

  private restoreSnapshot(sceneAny: Record<string, any>): void {
    this.attemptCleanup('state.highDynamicRange', () => { this.scene.highDynamicRange = this.snapshot.highDynamicRange })
    this.attemptCleanup('state.groundAtmosphere', () => {
      if (sceneAny.globe != null && this.snapshot.groundAtmosphere != null) {
        sceneAny.globe.showGroundAtmosphere = this.snapshot.groundAtmosphere
      }
    })
    this.attemptCleanup('state.skyAtmosphere', () => {
      if (sceneAny.skyAtmosphere != null && this.snapshot.skyAtmosphere != null) {
        sceneAny.skyAtmosphere.show = this.snapshot.skyAtmosphere
      }
    })
    this.attemptCleanup('state.skyBox', () => {
      if (sceneAny.skyBox != null && this.snapshot.skyBox != null) sceneAny.skyBox.show = this.snapshot.skyBox
    })
    this.attemptCleanup('state.sun', () => {
      if (sceneAny.sun != null && this.snapshot.sun != null) sceneAny.sun.show = this.snapshot.sun
    })
    this.attemptCleanup('state.moon', () => {
      if (sceneAny.moon != null && this.snapshot.moon != null) sceneAny.moon.show = this.snapshot.moon
    })
    this.attemptCleanup('state.fog', () => { this.scene.fog.enabled = this.snapshot.fog })
    this.attemptCleanup('state.sunBloom', () => { this.scene.sunBloom = this.snapshot.sunBloom })
    this.attemptCleanup('state.fxaa', () => { this.collection.fxaa.enabled = this.snapshot.fxaa })
    this.attemptCleanup('state.bloom', () => { this.collection.bloom.enabled = this.snapshot.bloom })
    this.attemptCleanup('state.ambientOcclusion', () => { this.collection.ambientOcclusion.enabled = this.snapshot.ambientOcclusion })
    this.attemptCleanup('state.toneMapping', () => {
      if (this.collection._tonemapping != null && this.snapshot.toneMapping != null) {
        this.collection._tonemapping.enabled = this.snapshot.toneMapping
      }
    })
    this.attemptCleanup('state.autoExposure', () => {
      if (this.snapshot.autoExposure != null) this.collection._autoExposureEnabled = this.snapshot.autoExposure
    })
  }
}
