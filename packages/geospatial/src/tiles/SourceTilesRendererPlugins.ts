import CreasedNormalsWorker from './SourceCreasedNormalsWorker.ts?worker&inline'
import {
  Cartesian3,
  CustomShader,
  Matrix4,
  Quaternion,
  UniformType,
  type Cesium3DTileset,
  type Scene,
  type Viewer
} from 'cesium'

import {
  commitCesiumCreasedNormals,
  getCesiumContext,
  getCesiumDepthFromRenderedParent,
  getCesiumModelTrianglePrimitives,
  getCesiumTileModels,
  installCesiumTileContentShader,
  markCesiumTileUsed,
  readCesiumTilePrimitive,
  renderCesiumFadingTile,
  setCesiumTileModelsShow,
  type CesiumTileContentShaderInstallation,
  type CesiumTilePrimitiveSnapshot
} from '../bridge/cesium-1.133'
import { CESIUM_EFFECTS_RUNTIME_FATAL_EVENT } from '../runtime/types'
import { decomposeSourceTransform } from '../source-port/SourceTransformMath'

const SOURCE_CREASE_ANGLE = Math.PI / 6
const SOURCE_FADE_DURATION = 250
const SOURCE_MAXIMUM_FADE_OUT_TILES = 50

const SOURCE_FADE_FRAGMENT = /* glsl */ `
// Direct Cesium CustomShader carrier of 3d-tiles-renderer@0.4.24 wrapFadeMaterial.js.
float sourceBayerDither2x2(vec2 v) {
  return mod(3.0 * v.y + 2.0 * v.x, 4.0);
}
float sourceBayerDither4x4(vec2 v) {
  vec2 P1 = mod(v, 2.0);
  vec2 P2 = floor(0.5 * mod(v, 4.0));
  return 4.0 * sourceBayerDither2x2(P1) + sourceBayerDither2x2(P2);
}
void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
  float bayerValue = sourceBayerDither4x4(floor(mod(gl_FragCoord.xy, 4.0)));
  float bayerBins = 16.0;
  float dither = (0.5 + bayerValue) / bayerBins;
  if (dither >= u_sourceFadeIn) {
    discard;
  }
  if (dither < u_sourceFadeOut) {
    discard;
  }
}
`

interface FadeState {
  fadeInTarget: number
  fadeOutTarget: number
  fadeIn: number
  fadeOut: number
}

class SourceFadeManager<T extends object> {
  duration = SOURCE_FADE_DURATION
  readonly states = new Map<T, FadeState>()
  lastTick = -1
  onComplete?: (object: T, visible: boolean) => void

  get fadeCount(): number {
    return this.states.size
  }

  fadeIn(object: T): void {
    const state = this.guaranteeState(object)
    state.fadeInTarget = 1
    state.fadeOutTarget = 0
    state.fadeOut = 0
  }

  fadeOut(object: T): void {
    const noState = !this.states.has(object)
    const state = this.guaranteeState(object)
    state.fadeOutTarget = 1
    if (noState) {
      state.fadeInTarget = 1
      state.fadeIn = 1
    }
  }

  isFading(object: T): boolean {
    return this.states.has(object)
  }

  isFadingOut(object: T): boolean {
    return this.states.get(object)?.fadeOutTarget === 1
  }

  deleteObject(object: T): void {
    this.completeFade(object)
  }

  completeFade(object: T): void {
    const state = this.states.get(object)
    if (state == null) return
    const visible = state.fadeOutTarget === 0
    this.states.delete(object)
    this.onComplete?.(object, visible)
  }

  completeAllFades(): void {
    for (const object of [...this.states.keys()]) this.completeFade(object)
  }

  update(): void {
    const time = performance.now()
    if (this.lastTick === -1) this.lastTick = time
    const delta = Math.min(Math.max((time - this.lastTick) / this.duration, 0), 1)
    this.lastTick = time
    for (const [object, state] of [...this.states]) {
      const fadeInSign = Math.sign(state.fadeInTarget - state.fadeIn)
      state.fadeIn = Math.min(Math.max(state.fadeIn + fadeInSign * delta, 0), 1)
      const fadeOutSign = Math.sign(state.fadeOutTarget - state.fadeOut)
      state.fadeOut = Math.min(Math.max(state.fadeOut + fadeOutSign * delta, 0), 1)
      const fadeOutComplete = state.fadeOut === 1 || state.fadeOut === 0
      const fadeInComplete = state.fadeIn === 1 || state.fadeIn === 0
      if ((fadeOutComplete && fadeInComplete) || state.fadeOut >= state.fadeIn) {
        this.completeFade(object)
      }
    }
  }

  private guaranteeState(object: T): FadeState {
    let state = this.states.get(object)
    if (state == null) {
      state = { fadeInTarget: 0, fadeOutTarget: 0, fadeIn: 0, fadeOut: 0 }
      this.states.set(object, state)
    }
    return state
  }
}

interface TileResources {
  shaders: Map<any, CustomShader>
  shaderInstallation: CesiumTileContentShaderInstallation
  generation: number
  processed: boolean
}

interface WorkerResult {
  id: number
  normals?: Float32Array
  error?: string
}

/**
 * Cesium carrier for the two plugins installed by the pinned WebGL Globe.tsx:
 * 3d-tiles-renderer@0.4.24 TilesFadePlugin and TileCreasedNormalsPlugin(30°).
 * All mesh/fade math remains source code; this class only adapts tile events,
 * Cesium model buffers, CustomShader uniforms and command scheduling.
 */
export class SourceTilesRendererPlugins {
  readonly show = true

  private readonly scene: Scene
  private readonly context
  private readonly fadeManager = new SourceFadeManager<any>()
  private readonly resources = new Map<any, TileResources>()
  private readonly visibleThisFrame = new Set<any>()
  private visibleLastFrame = new Set<any>()
  private readonly poppedIn = new WeakSet<object>()
  private readonly quickFadeTiles = new Set<any>()
  private readonly previousCameraMatrix = Matrix4.clone(Matrix4.IDENTITY)
  private readonly currentCameraMatrix = new Matrix4()
  private readonly decomposeScratch = new Matrix4()
  private readonly fromPosition = new Cartesian3()
  private readonly toPosition = new Cartesian3()
  private readonly fromQuaternion = new Quaternion()
  private readonly toQuaternion = new Quaternion()
  private readonly scale = new Cartesian3()
  private readonly worker: Worker
  private readonly workerRequests = new Map<
    number,
    { resolve: (normal: Float32Array) => void; reject: (error: Error) => void }
  >()
  private workerRequestId = 0
  private fadingOutCount = 0
  private processedTiles = 0
  private processedPrimitives = 0
  private destroyed = false

  private readonly removeTileLoad: () => void
  private readonly removeTileUnload: () => void
  private readonly removeTileVisible: () => void

  constructor(
    private readonly viewer: Viewer,
    private readonly tileset: Cesium3DTileset
  ) {
    this.scene = viewer.scene
    this.context = getCesiumContext(this.scene)
    this.worker = new CreasedNormalsWorker()
    this.worker.onmessage = event => this.handleWorkerResult(event.data as WorkerResult)
    this.worker.onerror = event => this.fail(new Error(event.message))
    this.fadeManager.onComplete = (tile, visible) => {
      this.setTileFade(tile, 1, 0)
      if (!visible) this.fadingOutCount = Math.max(0, this.fadingOutCount - 1)
    }
    this.removeTileLoad = tileset.tileLoad.addEventListener(tile => this.loadTile(tile))
    this.removeTileUnload = tileset.tileUnload.addEventListener(tile => this.unloadTile(tile))
    this.removeTileVisible = tileset.tileVisible.addEventListener(tile => this.showTile(tile))
    this.publishDiagnostics()
  }

  update(frameState: any): void {
    if (this.destroyed || !frameState.passes.render) return

    for (const tile of this.visibleLastFrame) {
      if (!this.visibleThisFrame.has(tile)) {
        if (this.fadeManager.isFadingOut(tile)) this.fadingOutCount -= 1
        this.fadingOutCount += 1
        this.fadeManager.fadeOut(tile)
      }
    }

    this.fadeManager.update()
    if (this.fadingOutCount > SOURCE_MAXIMUM_FADE_OUT_TILES && this.isCameraMovingFast()) {
      this.fadeManager.completeAllFades()
    }
    this.storeCameraTransform()

    for (const [tile, state] of this.fadeManager.states) {
      markCesiumTileUsed(this.tileset, tile)
      this.setTileFade(tile, state.fadeIn, state.fadeOut)
      if (this.fadeManager.isFadingOut(tile)) {
        renderCesiumFadingTile(this.tileset, tile, frameState)
      }
    }

    this.visibleLastFrame = new Set(this.visibleThisFrame)
    this.visibleThisFrame.clear()
    this.publishDiagnostics()
  }

  isDestroyed(): boolean {
    return this.destroyed
  }

  destroy(): void {
    if (this.destroyed) return
    this.destroyed = true
    this.removeTileLoad()
    this.removeTileUnload()
    this.removeTileVisible()
    this.fadeManager.completeAllFades()
    for (const resources of this.resources.values()) resources.shaderInstallation.destroy()
    this.resources.clear()
    this.visibleThisFrame.clear()
    this.visibleLastFrame.clear()
    this.quickFadeTiles.clear()
    this.worker.terminate()
    for (const request of this.workerRequests.values()) {
      request.reject(new Error('[CesiumEffects] source creased-normal worker destroyed'))
    }
    this.workerRequests.clear()
    this.viewer.container.removeAttribute('data-source-tiles-plugins')
  }

  private loadTile(tile: any): void {
    if (this.destroyed || this.resources.has(tile)) return
    const shaders = new Map<any, CustomShader>()
    for (const model of getCesiumTileModels(tile)) shaders.set(model, this.createFadeShader())
    const resources: TileResources = {
      shaders,
      shaderInstallation: installCesiumTileContentShader(tile, model => {
        const shader = shaders.get(model)
        if (shader == null) throw new Error('[CesiumEffects] missing source tile fade shader')
        return shader
      }),
      generation: 1,
      processed: false
    }
    this.resources.set(tile, resources)
    setCesiumTileModelsShow(tile, false)
    void this.processCreasedNormals(tile, resources).catch(error => this.fail(error))
  }

  private unloadTile(tile: any): void {
    const wasVisible = this.visibleThisFrame.has(tile) || this.visibleLastFrame.has(tile)
    const resources = this.resources.get(tile)
    if (resources != null) {
      resources.generation += 1
      resources.shaderInstallation.destroy()
      this.resources.delete(tile)
    }
    this.fadeManager.deleteObject(tile)
    this.visibleThisFrame.delete(tile)
    this.visibleLastFrame.delete(tile)
    if (wasVisible && tile.parent != null) this.quickFadeTiles.add(tile.parent)
  }

  private showTile(tile: any): void {
    if (!this.resources.has(tile)) this.loadTile(tile)
    if (!this.resources.get(tile)?.processed) return

    // Cesium reports tileVisible on every rendered frame; the source invokes
    // setTileVisible only when traversal.wasSetVisible changes. Pending normal
    // jobs are not visible yet and must not consume the first-appearance edge.
    const alreadyVisible = this.visibleLastFrame.has(tile) || this.visibleThisFrame.has(tile)
    this.visibleThisFrame.add(tile)
    if (alreadyVisible) return

    const wasFading = this.fadeManager.isFading(tile)
    if (this.fadeManager.isFadingOut(tile)) this.fadingOutCount -= 1
    const isRootRenderableTile = getCesiumDepthFromRenderedParent(tile) === 1
    if (isRootRenderableTile) {
      if (this.poppedIn.has(tile)) this.fadeManager.fadeIn(tile)
      this.poppedIn.add(tile)
    } else {
      this.fadeManager.fadeIn(tile)
    }
    if (this.quickFadeTiles.has(tile)) {
      this.fadeManager.completeFade(tile)
      this.quickFadeTiles.delete(tile)
    }
    if (!wasFading && !this.fadeManager.isFading(tile)) this.setTileFade(tile, 1, 0)
  }

  private async processCreasedNormals(tile: any, resources: TileResources): Promise<void> {
    const generation = resources.generation
    const jobs: Array<{
      model: any
      snapshot: CesiumTilePrimitiveSnapshot
      promise: Promise<Float32Array>
    }> = []
    for (const model of getCesiumTileModels(tile)) {
      for (const primitive of getCesiumModelTrianglePrimitives(model)) {
        const snapshot = readCesiumTilePrimitive(primitive)
        jobs.push({
          model,
          snapshot,
          promise: this.requestCreasedNormals(snapshot.expandedPositions)
        })
      }
    }
    const normals = await Promise.all(jobs.map(job => job.promise))
    if (
      this.destroyed ||
      this.resources.get(tile) !== resources ||
      resources.generation !== generation
    ) return
    jobs.forEach((job, index) => {
      commitCesiumCreasedNormals(this.context, job.model, job.snapshot, normals[index])
    })
    resources.processed = true
    this.processedTiles += 1
    this.processedPrimitives += jobs.length
    setCesiumTileModelsShow(tile, true)
    this.scene.requestRender()
    this.publishDiagnostics()
  }

  private requestCreasedNormals(positions: Float32Array): Promise<Float32Array> {
    const id = ++this.workerRequestId
    return new Promise((resolve, reject) => {
      this.workerRequests.set(id, { resolve, reject })
      this.worker.postMessage(
        { id, positions, creaseAngle: SOURCE_CREASE_ANGLE },
        [positions.buffer]
      )
    })
  }

  private handleWorkerResult(result: WorkerResult): void {
    const request = this.workerRequests.get(result.id)
    if (request == null) return
    this.workerRequests.delete(result.id)
    if (result.error != null) request.reject(new Error(result.error))
    else if (result.normals != null) request.resolve(result.normals)
    else request.reject(new Error('[CesiumEffects] empty source creased-normal worker result'))
  }

  private createFadeShader(): CustomShader {
    return new CustomShader({
      uniforms: {
        u_sourceFadeIn: { type: UniformType.FLOAT, value: 1 },
        u_sourceFadeOut: { type: UniformType.FLOAT, value: 0 }
      },
      fragmentShaderText: SOURCE_FADE_FRAGMENT
    })
  }

  private setTileFade(tile: any, fadeIn: number, fadeOut: number): void {
    const resources = this.resources.get(tile)
    if (resources == null) return
    for (const shader of resources.shaders.values()) {
      shader.setUniform('u_sourceFadeIn', fadeIn)
      shader.setUniform('u_sourceFadeOut', fadeOut)
    }
  }

  private isCameraMovingFast(): boolean {
    this.readCameraMatrix(this.currentCameraMatrix)
    decomposeSourceTransform(this.currentCameraMatrix, this.toPosition, this.toQuaternion, this.scale, this.decomposeScratch)
    decomposeSourceTransform(this.previousCameraMatrix, this.fromPosition, this.fromQuaternion, this.scale, this.decomposeScratch)
    // r184 Quaternion.angleTo: keep absolute/clamped dot and the source thresholds.
    const dot = Quaternion.dot(this.toQuaternion, this.fromQuaternion)
    const angleTo = 2 * Math.acos(Math.abs(Math.max(-1, Math.min(1, dot))))
    const positionTo = Cartesian3.distance(this.toPosition, this.fromPosition)
    return angleTo > 0.25 || positionTo > 0.1
  }

  private storeCameraTransform(): void {
    this.readCameraMatrix(this.previousCameraMatrix)
  }

  private readCameraMatrix(target: Matrix4): void {
    Matrix4.clone(this.scene.camera.inverseViewMatrix, target)
  }

  private fail(error: unknown): void {
    if (this.destroyed) return
    const message = error instanceof Error ? error.message : String(error)
    this.scene.canvas.dispatchEvent(
      new CustomEvent(CESIUM_EFFECTS_RUNTIME_FATAL_EVENT, { detail: { message } })
    )
  }

  private publishDiagnostics(): void {
    this.viewer.container.setAttribute(
      'data-source-tiles-plugins',
      JSON.stringify({
        source: '3d-tiles-renderer@0.4.24+three-geospatial-pinned',
        creaseAngle: SOURCE_CREASE_ANGLE,
        fadeDuration: SOURCE_FADE_DURATION,
        maximumFadeOutTiles: SOURCE_MAXIMUM_FADE_OUT_TILES,
        processedTiles: this.processedTiles,
        processedPrimitives: this.processedPrimitives,
        pendingTiles: [...this.resources.values()].filter(resource => !resource.processed).length,
        pendingWorkers: this.workerRequests.size,
        fadingTiles: this.fadeManager.fadeCount,
        lodPolicy: {
          maximumScreenSpaceError: this.tileset.maximumScreenSpaceError,
          dynamicScreenSpaceError: this.tileset.dynamicScreenSpaceError,
          foveatedScreenSpaceError: this.tileset.foveatedScreenSpaceError,
          tilesLoaded: this.tileset.tilesLoaded
        }
      })
    )
  }
}
