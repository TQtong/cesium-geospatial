/**
 * Direct CPU port of CloudsEffect.updateAtmosphereComposition,
 * AerialPerspectiveEffect.update{Overlay,Shadow,ShadowLength,LightingMask},
 * Clouds-Vanilla.onCloudsChange and the r3f Clouds/AerialPerspective reference
 * handoff at b012ad06d858fc035d88aacfd73f092f93c994e4.
 * Only the event carrier and texture/math types are replaced by Cesium.
 *
 * The MIT License (MIT)
 * Copyright (c) 2024 Shota Matsuda
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NON-INFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */
import { Event, type Cartesian2, type Matrix4 } from 'cesium'
import type { CesiumTexture } from '../bridge/cesium-1.133'
import type { Texture2DArray } from '../bridge/cesium-1.133/Texture2DArray'

interface AtmosphereOverlay { map: CesiumTexture }
interface AtmosphereShadow {
  map: Texture2DArray
  mapSize: Cartesian2
  cascadeCount: number
  intervals: readonly Cartesian2[]
  matrices: readonly Matrix4[]
  inverseMatrices: readonly Matrix4[]
  far: number
  topHeight: number
}
interface AtmosphereLightingMask { map: CesiumTexture; channel: string }

export interface SourceCloudCompositionOutput {
  color: CesiumTexture
  shadow: AtmosphereShadow
  shadowLength?: CesiumTexture
}

/** Sampler values are borrowed GPU resources, not new textures or snapshots. */
export class SourceAerialComposition {
  readonly defines = new Map<string, string>()
  readonly uniforms = new Map<string, { value: any }>([
    'overlayBuffer', 'shadowBuffer', 'shadowMapSize', 'shadowIntervals',
    'shadowMatrices', 'inverseShadowMatrices', 'shadowFar', 'shadowTopHeight',
    'shadowLengthBuffer', 'lightingMaskBuffer'
  ].map(name => [name, { value: null }]))
  overlay: AtmosphereOverlay | null = null
  shadow: AtmosphereShadow | null = null
  shadowLength: AtmosphereOverlay | null = null
  lightingMask: AtmosphereLightingMask | null = null

  update(): boolean {
    let needsUpdate = false
    needsUpdate ||= this.updateOverlay()
    needsUpdate ||= this.updateShadow()
    needsUpdate ||= this.updateShadowLength()
    needsUpdate ||= this.updateLightingMask()
    return needsUpdate
  }

  private updateOverlay(): boolean {
    let needsUpdate = false
    const { uniforms, defines, overlay } = this
    const prevValue = defines.has('HAS_OVERLAY')
    const nextValue = overlay != null
    if (nextValue !== prevValue) {
      if (nextValue) {
        defines.set('HAS_OVERLAY', '1')
      } else {
        defines.delete('HAS_OVERLAY')
        uniforms.get('overlayBuffer')!.value = null
      }
      needsUpdate = true
    }
    if (nextValue) {
      uniforms.get('overlayBuffer')!.value = overlay.map
    }
    return needsUpdate
  }

  private updateShadow(): boolean {
    let needsUpdate = false
    const { uniforms, defines, shadow } = this
    const prevValue = defines.has('HAS_SHADOW')
    const nextValue = shadow != null
    if (nextValue !== prevValue) {
      if (nextValue) {
        defines.set('HAS_SHADOW', '1')
      } else {
        defines.delete('HAS_SHADOW')
        uniforms.get('shadowBuffer')!.value = null
      }
      needsUpdate = true
    }
    if (nextValue) {
      const prevCascadeCount = defines.get('SHADOW_CASCADE_COUNT')
      const nextCascadeCount = `${shadow.cascadeCount}`
      if (prevCascadeCount !== nextCascadeCount) {
        defines.set('SHADOW_CASCADE_COUNT', shadow.cascadeCount.toFixed(0))
        needsUpdate = true
      }
      uniforms.get('shadowBuffer')!.value = shadow.map
      uniforms.get('shadowMapSize')!.value = shadow.mapSize
      uniforms.get('shadowIntervals')!.value = shadow.intervals
      uniforms.get('shadowMatrices')!.value = shadow.matrices
      uniforms.get('inverseShadowMatrices')!.value = shadow.inverseMatrices
      uniforms.get('shadowFar')!.value = shadow.far
      uniforms.get('shadowTopHeight')!.value = shadow.topHeight
    }
    return needsUpdate
  }

  private updateShadowLength(): boolean {
    let needsUpdate = false
    const { uniforms, defines, shadowLength } = this
    const prevValue = defines.has('HAS_SHADOW_LENGTH')
    const nextValue = shadowLength != null
    if (nextValue !== prevValue) {
      if (nextValue) {
        defines.set('HAS_SHADOW_LENGTH', '1')
      } else {
        defines.delete('HAS_SHADOW_LENGTH')
        uniforms.get('shadowLengthBuffer')!.value = null
      }
      needsUpdate = true
    }
    if (nextValue) {
      uniforms.get('shadowLengthBuffer')!.value = shadowLength.map
    }
    return needsUpdate
  }

  private updateLightingMask(): boolean {
    let needsUpdate = false
    const { uniforms, defines, lightingMask } = this
    const prevValue = defines.has('HAS_LIGHTING_MASK')
    const nextValue = lightingMask != null
    if (nextValue !== prevValue) {
      if (nextValue) {
        defines.set('HAS_LIGHTING_MASK', '1')
      } else {
        defines.delete('HAS_LIGHTING_MASK')
        uniforms.get('lightingMaskBuffer')!.value = null
      }
      needsUpdate = true
    }
    if (nextValue) {
      uniforms.get('lightingMaskBuffer')!.value = lightingMask.map
      const prevChannel = defines.get('LIGHTING_MASK_CHANNEL')
      const nextChannel = lightingMask.channel
      if (nextChannel !== prevChannel) {
        if (!/^[rgba]$/.test(nextChannel)) {
          console.error(`Expression validation failed: ${nextChannel}`)
        } else {
          defines.set('LIGHTING_MASK_CHANNEL', nextChannel)
          needsUpdate = true
        }
      }
    }
    return needsUpdate
  }

  destroy(): void {
    this.overlay = this.shadow = this.shadowLength = this.lightingMask = null
    this.defines.clear()
    for (const uniform of this.uniforms.values()) uniform.value = null
  }
}

/** Source producer plus imperative (30) or pre-render reference handoff (31–33). */
export class SourceCloudAtmosphereComposition {
  readonly aerial = new SourceAerialComposition()
  readonly events = new Event()
  private readonly changeEvent = { target: this, property: '' }
  private readonly removeListener: () => void
  private _atmosphereOverlay: AtmosphereOverlay | null = null
  private _atmosphereShadow: AtmosphereShadow | null = null
  private _atmosphereShadowLength: AtmosphereOverlay | null = null
  private destroyed = false
  private frameOwnerKey?: string
  private readonly transientStates: Pick<SourceAerialComposition, 'overlay' | 'shadow' | 'shadowLength' | 'lightingMask'> = {
    overlay: null, shadow: null, shadowLength: null, lightingMask: null
  }

  constructor(private readonly binding: 'imperative' | 'frame' = 'imperative') {
    const clouds = this
    const aerialPerspective = binding === 'frame' ? this.transientStates : this.aerial
    this.removeListener = this.events.addEventListener((event: { property: string }) => {
      switch (event.property) {
        case 'atmosphereOverlay':
          aerialPerspective.overlay = clouds.atmosphereOverlay
          break
        case 'atmosphereShadow':
          aerialPerspective.shadow = clouds.atmosphereShadow
          break
        case 'atmosphereShadowLength':
          aerialPerspective.shadowLength = clouds.atmosphereShadowLength
          break
        default:
      }
    })
  }

  /** r3f useFrame runs before EffectComposer renders, not after cloud publish. */
  beginFrame(ownerKey?: string): void {
    if (this.destroyed) throw new Error('[CesiumEffects] cloud composition destroyed')
    if (this.binding !== 'frame') return
    if (this.frameOwnerKey !== ownerKey) {
      // The Story's keyed Fragment remounts these CPU consumers/producers.
      // Revoke their borrowed references; this does not recreate cloud GPU history.
      this.aerial.destroy()
      this._atmosphereOverlay = this._atmosphereShadow = this._atmosphereShadowLength = null
      this.transientStates.overlay = this.transientStates.shadow = this.transientStates.shadowLength = null
      this.transientStates.lightingMask = null
      this.frameOwnerKey = ownerKey
    }
    const effect = this.aerial
    const transientStates = this.transientStates
    effect.overlay = transientStates.overlay
    effect.shadow = transientStates.shadow
    effect.shadowLength = transientStates.shadowLength
    effect.lightingMask = transientStates.lightingMask
  }

  publish(output: SourceCloudCompositionOutput): void {
    if (this.destroyed) throw new Error('[CesiumEffects] cloud composition destroyed')
    const prevOverlay = this._atmosphereOverlay
    const nextOverlay = Object.assign(this._atmosphereOverlay ?? {}, { map: output.color })
    if (prevOverlay !== nextOverlay) {
      this._atmosphereOverlay = nextOverlay
      this.changeEvent.property = 'atmosphereOverlay'
      this.events.raiseEvent(this.changeEvent)
    }
    const prevShadow = this._atmosphereShadow
    const nextShadow = Object.assign(this._atmosphereShadow ?? {}, output.shadow)
    if (prevShadow !== nextShadow) {
      this._atmosphereShadow = nextShadow
      this.changeEvent.property = 'atmosphereShadow'
      this.events.raiseEvent(this.changeEvent)
    }
    const prevShadowLength = this._atmosphereShadowLength
    const nextShadowLength = output.shadowLength != null
      ? Object.assign(this._atmosphereShadowLength ?? {}, { map: output.shadowLength })
      : null
    if (prevShadowLength !== nextShadowLength) {
      this._atmosphereShadowLength = nextShadowLength
      this.changeEvent.property = 'atmosphereShadowLength'
      this.events.raiseEvent(this.changeEvent)
    }
  }

  get atmosphereOverlay(): AtmosphereOverlay | null { return this._atmosphereOverlay }
  get atmosphereShadow(): AtmosphereShadow | null { return this._atmosphereShadow }
  get atmosphereShadowLength(): AtmosphereOverlay | null { return this._atmosphereShadowLength }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.removeListener()
    this._atmosphereOverlay = this._atmosphereShadow = this._atmosphereShadowLength = null
    this.transientStates.overlay = this.transientStates.shadow = this.transientStates.shadowLength = null
    this.transientStates.lightingMask = null
    this.aerial.destroy()
  }
}
