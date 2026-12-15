import type { Scene } from 'cesium'

import type { Framebuffer, Texture } from './privateExports'

export interface CesiumPrivateContext {
  _gl: WebGL2RenderingContext
  webgl2: boolean
  depthTexture: boolean
  floatingPointTexture: boolean
  halfFloatingPointTexture: boolean
  drawingBufferWidth: number
  drawingBufferHeight: number
  createViewportQuadCommand: (
    fragmentShader: string,
    options: {
      uniformMap?: Record<string, () => unknown>
      framebuffer?: Framebuffer
      owner?: unknown
      renderState?: unknown
    }
  ) => CesiumPrivateDrawCommand
  uniformState: any
  shaderCache: any
}

export interface CesiumPrivateDrawCommand {
  framebuffer?: Framebuffer
  renderState?: unknown
  execute: (context: CesiumPrivateContext, passState?: unknown) => void
  shaderProgram?: { destroy?: () => void }
}

export interface CesiumPostProcessCollectionPrivate {
  execute: (
    context: CesiumPrivateContext,
    colorTexture: Texture,
    depthTexture: Texture,
    idTexture: Texture
  ) => void
  copy: (context: CesiumPrivateContext, framebuffer?: Framebuffer) => void
  add: (stage: unknown) => unknown
  remove: (stage: unknown) => boolean
  getStageByName: (name: string) => unknown
  fxaa: { enabled: boolean }
  bloom: { enabled: boolean }
  ambientOcclusion: { enabled: boolean }
  _tonemapping?: { enabled: boolean }
  _autoExposureEnabled?: boolean
}

export interface CesiumScenePrivate extends Scene {
  _context: CesiumPrivateContext
  _frameState: any
  _hdr: boolean
  opaqueFrustumNearOffset: number
  _view: {
    viewport: { x: number; y: number; width: number; height: number }
    passState: any
    frustumCommandsList: any[]
  }
  postProcessStages: CesiumPostProcessCollectionPrivate & Scene['postProcessStages']
}
