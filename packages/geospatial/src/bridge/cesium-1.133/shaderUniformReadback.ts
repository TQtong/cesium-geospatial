import type { CesiumPrivateContext, CesiumPrivateDrawCommand } from './privateTypes'
import type { Texture } from './privateExports'

/** Inspect actual GL sampler parameters, not only the requested Cesium Sampler. */
export function readCesiumTextureSampler(context: CesiumPrivateContext, texture: Texture) {
  const gl = context._gl
  const target = texture._target as number
  const binding = target === gl.TEXTURE_3D ? gl.TEXTURE_BINDING_3D : gl.TEXTURE_BINDING_2D
  if (target !== gl.TEXTURE_3D && target !== gl.TEXTURE_2D) throw new Error('Unsupported diagnostic texture target')
  const previous = gl.getParameter(binding) as WebGLTexture | null
  try {
    gl.bindTexture(target, texture._texture)
    return {
      target, min: gl.getTexParameter(target, gl.TEXTURE_MIN_FILTER), mag: gl.getTexParameter(target, gl.TEXTURE_MAG_FILTER),
      wrapS: gl.getTexParameter(target, gl.TEXTURE_WRAP_S), wrapT: gl.getTexParameter(target, gl.TEXTURE_WRAP_T),
      wrapR: target === gl.TEXTURE_3D ? gl.getTexParameter(target, gl.TEXTURE_WRAP_R) : undefined,
      floatLinear: Boolean((context as any).textureFloatLinear), halfFloatLinear: Boolean((context as any).textureHalfFloatLinear)
    }
  } finally {
    gl.bindTexture(target, previous != null && gl.isTexture(previous) ? previous : null)
  }
}

/** Read the values actually uploaded to this linked program, without binding it
 * or changing Cesium state. Diagnostic callers must supply an already drawn command.
 */
export function readCesiumCommandUniforms(context:CesiumPrivateContext,command:CesiumPrivateDrawCommand,names:readonly string[]):Record<string,number[]> {
  const program=(command.shaderProgram as { _program?:WebGLProgram } | undefined)?._program
  if (program==null) throw new Error('Uniform readback requires a linked Cesium command')
  const gl=context._gl
  return Object.fromEntries(names.map(name=>{
    const location=gl.getUniformLocation(program,name)
    if (location==null) throw new Error(`Inactive uniform in Cesium command: ${name}`)
    const value=gl.getUniform(program,location) as number | boolean | ArrayLike<number> | null
    if (value==null) throw new Error(`Uniform readback unavailable: ${name}`)
    return [name,typeof value==='number'||typeof value==='boolean'?[Number(value)]:Array.from(value)]
  }))
}

/** Enumerate uploaded values for an independent renderer comparison. Read-only:
 * no program binding, draw, or uniform update is performed. Expand active basic
 * arrays: getUniform at [0] returns one element, not the whole uploaded array.
 * Struct members are independently enumerated by WebGL and retain their names. */
export function readCesiumActiveCommandUniforms(context: CesiumPrivateContext, command: CesiumPrivateDrawCommand) {
  const gl = context._gl
  const program = (command.shaderProgram as { _program?: WebGLProgram } | undefined)?._program
  if (program == null) throw new Error('Uniform readback requires a linked Cesium command')
  const result: Record<string, { type: number; size: number; value: number[] }> = {}
  for (let i = 0; i < gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS); i++) {
    const info = gl.getActiveUniform(program, i)
    if (info == null) throw new Error(`Active uniform unavailable: ${i}`)
    const count = info.name.endsWith('[0]') ? info.size : 1
    for (let element = 0; element < count; element++) {
      const name = count > 1 ? info.name.replace(/\[0\]$/u, `[${element}]`) : info.name
      const value = readCesiumCommandUniforms(context, command, [name])[name]
      result[name] = { type: info.type, size: count > 1 ? 1 : info.size, value }
    }
  }
  return result
}
