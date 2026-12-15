import type { CapabilityReport } from '../../runtime/types'
import { VERSION } from './privateExports'
import type { CesiumPrivateContext } from './privateTypes'

export function inspectCapabilities(context: CesiumPrivateContext, minimum3DTextureSize = 256): CapabilityReport {
  if (!Number.isInteger(minimum3DTextureSize) || minimum3DTextureSize < 256) {
    throw new Error('[CesiumEffects] invalid required 3D texture size')
  }
  const gl = context._gl
  const webgl2 =
    context.webgl2 &&
    typeof WebGL2RenderingContext !== 'undefined' &&
    gl instanceof WebGL2RenderingContext
  const maxDrawBuffers = webgl2 ? Number(gl.getParameter(gl.MAX_DRAW_BUFFERS)) : 0
  const max3DTextureSize = webgl2 ? Number(gl.getParameter(gl.MAX_3D_TEXTURE_SIZE)) : 0
  const maxTextureImageUnits = webgl2 ? Number(gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS)) : 0
  const maxCombinedTextureImageUnits = webgl2
    ? Number(gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS))
    : 0
  const colorBufferFloat = webgl2 && gl.getExtension('EXT_color_buffer_float') != null
  const floatLinear = webgl2 && gl.getExtension('OES_texture_float_linear') != null
  const rendererInfo = webgl2 ? gl.getExtension('WEBGL_debug_renderer_info') : null
  const renderer =
    rendererInfo == null
      ? ''
      : String(gl.getParameter((rendererInfo as { UNMASKED_RENDERER_WEBGL: number }).UNMASKED_RENDERER_WEBGL))
  const report: CapabilityReport = {
    supported: false,
    cesiumVersion: VERSION,
    webgl2,
    depthTexture: context.depthTexture,
    mrt: maxDrawBuffers >= 5,
    maxDrawBuffers,
    floatTexture: context.floatingPointTexture,
    halfFloatTexture: context.halfFloatingPointTexture,
    floatLinear,
    halfFloatLinear: floatLinear,
    colorBufferFloat,
    texture3D: max3DTextureSize >= minimum3DTextureSize,
    max3DTextureSize,
    maxTextureImageUnits,
    maxCombinedTextureImageUnits,
    renderer,
    failures: []
  }

  if (VERSION !== '1.133.1') report.failures.push(`Cesium ${VERSION} != 1.133.1`)
  if (!report.webgl2) report.failures.push('WebGL2')
  if (!report.depthTexture) report.failures.push('depth texture')
  if (!report.mrt) report.failures.push('MRT (>= 5 draw buffers)')
  if (!report.floatTexture) report.failures.push('float texture')
  if (!report.halfFloatTexture) report.failures.push('half-float texture')
  if (!report.floatLinear) report.failures.push('OES_texture_float_linear')
  if (!report.colorBufferFloat) report.failures.push('EXT_color_buffer_float')
  if (report.maxTextureImageUnits < 16) report.failures.push('fragment texture units (>= 16)')
  if (report.maxCombinedTextureImageUnits < 32) {
    report.failures.push('combined texture units (>= 32)')
  }
  if (!report.texture3D) report.failures.push(`Texture3D (>= ${minimum3DTextureSize})`)
  report.supported = report.failures.length === 0
  return report
}
