import { PrimitiveType } from 'cesium'

import { Buffer, BufferUsage, ComponentDatatype, DrawCommand, ShaderProgram, VertexArray } from './privateExports'
import type { CesiumPrivateContext, CesiumPrivateDrawCommand } from './privateTypes'

/** PP 6.39.1 Pass.fullscreenGeometry, carried by Cesium-owned buffers and commands. */
export class SourceFullscreenTriangle {
  readonly cleanupFailures: unknown[] = []
  command?: CesiumPrivateDrawCommand
  private buffer?: any
  private vertexArray?: any
  private program?: any

  constructor(context: CesiumPrivateContext, vertexShader: string, fragmentShader: string,
    options: Parameters<CesiumPrivateContext['createViewportQuadCommand']>[1]) {
    try {
      this.buffer = Buffer.createVertexBuffer({ context, usage: BufferUsage.STATIC_DRAW,
        typedArray: new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]) })
      this.vertexArray = new VertexArray({ context, attributes: [{ index: 0, vertexBuffer: this.buffer,
        componentDatatype: ComponentDatatype.FLOAT, componentsPerAttribute: 3 }] })
      this.program = ShaderProgram.fromCache({ context, vertexShaderSource: vertexShader,
        fragmentShaderSource: fragmentShader, attributeLocations: { position: 0 } })
      this.command = new DrawCommand({ ...options, vertexArray: this.vertexArray,
        shaderProgram: this.program, primitiveType: PrimitiveType.TRIANGLES, count: 3 })
    } catch (error) {
      try { this.destroy() } catch { /* Preserve allocation failure; cleanup failures remain available. */ }
      throw error
    }
  }

  destroy(): void {
    const program = this.program, vertexArray = this.vertexArray, buffer = this.buffer
    this.command = this.program = this.vertexArray = this.buffer = undefined
    const start = this.cleanupFailures.length
    const release = (action: () => void) => {
      try { action() } catch (error) { this.cleanupFailures.push(error) }
    }
    release(() => program?.destroy())
    // A constructed VertexArray owns the Buffer. Do not double-release it.
    release(() => vertexArray != null ? vertexArray.destroy() : buffer?.destroy())
    if (this.cleanupFailures.length > start) throw this.cleanupFailures[start]
  }
}
