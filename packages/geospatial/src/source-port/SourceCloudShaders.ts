import { assembleSourceShader } from './SourceShaderAssembler'

/** Preserve the source shadow ray origins and history UV interpolation. */
export function createSourceCloudShadowVertexShader(): string {
  return assembleSourceShader({ entry: 'clouds/shaders/shadow.vert' })
}

export function createSourceCloudShadowResolveVertexShader(): string {
  return assembleSourceShader({ entry: 'clouds/shaders/shadowResolve.vert' })
}

export function createSourceCloudResolveShader(options: {
  temporalUpscale: boolean
  shadowLength: boolean
  debugShowShadowLength?: boolean
  debugShowVelocity?: boolean
}): string {
  const defines = [
    options.temporalUpscale ? '#define TEMPORAL_UPSCALE 1' : '',
    options.shadowLength ? '#define SHADOW_LENGTH 1' : '',
    options.debugShowShadowLength ? '#define DEBUG_SHOW_SHADOW_LENGTH 1' : '',
    options.debugShowVelocity ? '#define DEBUG_SHOW_VELOCITY 1' : ''
  ]
    .filter(Boolean)
    .join('\n')
  const source = assembleSourceShader({
    entry: 'clouds/shaders/cloudsResolve.frag',
    prefix: defines,
    unroll: true
  })
  return source
}

/** Preserve source interpolation for history/variance sampling, not Cesium's two-triangle quad. */
export function createSourceCloudResolveVertexShader(): string {
  return assembleSourceShader({ entry: 'clouds/shaders/cloudsResolve.vert' })
}

export const SOURCE_THREE_ENGINE_CHUNKS = `
#define PI 3.141592653589793
#define PI2 6.283185307179586
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535
#define EPSILON 1e-6

float orthographicDepthToViewZ(const in float depth, const in float near, const in float far) {
  return depth * (near - far) - near;
}

float viewZToOrthographicDepth(const in float viewZ, const in float near, const in float far) {
  return (viewZ + near) / (near - far);
}

float perspectiveDepthToViewZ(const in float depth, const in float near, const in float far) {
  return (near * far) / ((far - near) * depth - far);
}

float sourceReadCesiumDepth(const sampler2D depthBuffer, const vec2 uv) {
  float depth = czm_readDepth(depthBuffer, uv);
  return depth <= 1e-7 ? 1.0 : depth;
}
`

const SOURCE_CLOUD_ATMOSPHERE_DEFINES = `
#define TRANSMITTANCE_TEXTURE_WIDTH 256
#define TRANSMITTANCE_TEXTURE_HEIGHT 64
#define SCATTERING_TEXTURE_R_SIZE 32
#define SCATTERING_TEXTURE_MU_SIZE 128
#define SCATTERING_TEXTURE_MU_S_SIZE 32
#define SCATTERING_TEXTURE_NU_SIZE 8
#define IRRADIANCE_TEXTURE_WIDTH 64
#define IRRADIANCE_TEXTURE_HEIGHT 16
#define METER_TO_LENGTH_UNIT 0.0010000
#define HAS_HIGHER_ORDER_SCATTERING_TEXTURE 1
`

/** Execute the original CloudsMaterial vertex stage on the source fullscreen triangle. */
export function createSourceCloudMainVertexShader(): string {
  return assembleSourceShader({
    entry: 'clouds/shaders/clouds.vert',
    prefix: SOURCE_CLOUD_ATMOSPHERE_DEFINES
  })
}

function replaceExactlyOnce(source: string, from: string, to: string, label: string): string {
  const occurrences = source.split(from).length - 1
  if (occurrences !== 1) {
    throw new Error(`[CesiumEffects] ${label} 来源接口签名不符: ${occurrences}`)
  }
  return source.replace(from, to)
}

/** Same source cloud-front reprojection in the rigid Cesium camera's eye frame.
 * Pprev * Vprev * (camera + depth * ray) equals
 * (Pprev * Vprev * inverse(Vcurrent)) * (depth * eyeRay).
 * Keep ECEF for scattering, but avoid losing sub-metre motion to float ECEF
 * addition/subtraction at the temporal input boundary. No new temporal filter.
 */
export function adaptSourceCloudReprojectionToEye(source: string): string {
  return replaceExactlyOnce(source,
    'vec3 frontPositionWorld = ecefToWorld(frontPosition);\n      vec4 prevClip = reprojectionMatrix * vec4(frontPositionWorld, 1.0);',
    'vec3 sourceFrontPositionEC = normalize(vViewPosition) * frontDepth;\n      vec4 prevClip = viewReprojectionMatrix * vec4(sourceFrontPositionEC, 1.0);',
    'clouds.frag cloud-front eye-space reprojection')
}

function replaceExpected(
  source: string,
  from: string,
  to: string,
  expected: number,
  label: string
): string {
  const occurrences = source.split(from).length - 1
  if (occurrences !== expected) {
    throw new Error(`[CesiumEffects] ${label} 来源接口签名不符: ${occurrences}`)
  }
  return source.split(from).join(to)
}

function adaptShadowArrayToCesiumTexture3D(source: string, cascadeCount: number): string {
  let result = replaceExactlyOnce(
    source,
    'uniform sampler2DArray shadowBuffer;',
    `uniform sampler3D shadowBuffer;\n\nvec4 sourceSampleShadowBuffer(const vec2 uv, const float layer) {\n  return texture(shadowBuffer, vec3(uv, (layer + 0.5) / ${cascadeCount}.0));\n}`,
    'clouds.frag shadow sampler'
  )
  const replacements: ReadonlyArray<readonly [string, string]> = [
    ['texture(shadowBuffer, vec3(uv, float(cascadeIndex)))', 'sourceSampleShadowBuffer(uv, float(cascadeIndex))'],
    ['texture(shadowBuffer, vec3(coord.xw, 0.0))', 'sourceSampleShadowBuffer(coord.xw, 0.0)'],
    ['texture(shadowBuffer, vec3(coord.zw, 1.0))', 'sourceSampleShadowBuffer(coord.zw, 1.0)'],
    ['texture(shadowBuffer, vec3(coord.xy, 2.0))', 'sourceSampleShadowBuffer(coord.xy, 2.0)'],
    ['texture(shadowBuffer, vec3(coord.zy, 3.0))', 'sourceSampleShadowBuffer(coord.zy, 3.0)']
  ]
  for (const [from, to] of replacements) {
    result = replaceExactlyOnce(result, from, to, 'clouds.frag shadow texture call')
  }
  return result
}

function adaptCesiumDepthRead(source: string): string {
  return replaceExactlyOnce(
    source,
    'readDepthValue(depthBuffer, vUv * targetUvScale + temporalJitter)',
    'sourceReadCesiumDepth(depthBuffer, vUv * targetUvScale + temporalJitter)',
    'clouds.frag Cesium depth read'
  )
}

/**
 * 组装参考提交的 `clouds.frag`。vertex varying 由原始 `clouds.vert` 提供，
 * 这里只处理 three chunk、Cesium depth 与 shadow texture 的资源接口。
 */
export function createSourceCloudMainShader(options: {
  combinedScattering?: boolean
  /** The carrier has reconstructed ordinary, full-camera projection depth. */
  projectedSceneDepth?: boolean
  cascadeCount: number
  localWeatherChannels: string
  shapeDetail: boolean
  turbulence: boolean
  shadowLength: boolean
  haze: boolean
  accurateSunSkyLight: boolean
  accuratePhaseFunction: boolean
  multiScatteringOctaves: number
  scatterAnisotropy1: number
  scatterAnisotropy2: number
  scatterAnisotropyMix: number
  powder: boolean
  groundBounce: boolean
  debugShowSampleCount?: boolean
  debugMarchIntervals?: boolean
  debugShowFrontDepth?: boolean
  debugShowShadowMap?: boolean
  debugShowCascades?: boolean
  debugShowUv?: boolean
}): string {
  if (!/^[rgba]{4}$/u.test(options.localWeatherChannels)) {
    throw new Error('[CesiumEffects] source cloud local-weather channel swizzle')
  }
  const defines = [
    '#define DEPTH_PACKING 0',
    '#define PERSPECTIVE_CAMERA 1',
    `#define LOCAL_WEATHER_CHANNELS ${options.localWeatherChannels}`,
    `#define MULTI_SCATTERING_OCTAVES ${options.multiScatteringOctaves}`,
    `#define SHADOW_CASCADE_COUNT ${options.cascadeCount}`,
    '#define SHADOW_SAMPLE_COUNT 8',
    `#define SCATTER_ANISOTROPY_1 ${options.scatterAnisotropy1}`,
    `#define SCATTER_ANISOTROPY_2 ${options.scatterAnisotropy2}`,
    `#define SCATTER_ANISOTROPY_MIX ${options.scatterAnisotropyMix}`,
    SOURCE_CLOUD_ATMOSPHERE_DEFINES,
    options.combinedScattering ? '#define COMBINED_SCATTERING_TEXTURES 1' : '',
    options.powder ? '#define POWDER 1' : '',
    options.groundBounce ? '#define GROUND_BOUNCE 1' : '',
    options.shapeDetail ? '#define SHAPE_DETAIL 1' : '',
    options.turbulence ? '#define TURBULENCE 1' : '',
    options.shadowLength ? '#define SHADOW_LENGTH 1' : '',
    options.haze ? '#define HAZE 1' : '',
    options.accurateSunSkyLight ? '#define ACCURATE_SUN_SKY_LIGHT 1' : '',
    options.accuratePhaseFunction ? '#define ACCURATE_PHASE_FUNCTION 1' : '',
    options.debugShowSampleCount ? '#define DEBUG_SHOW_SAMPLE_COUNT 1' : '',
    options.debugMarchIntervals ? '#define DEBUG_MARCH_INTERVALS 1' : '',
    options.debugShowFrontDepth ? '#define DEBUG_SHOW_FRONT_DEPTH 1' : '',
    options.debugShowShadowMap ? '#define DEBUG_SHOW_SHADOW_MAP 1' : '',
    options.debugShowCascades ? '#define DEBUG_SHOW_CASCADES 1' : '',
    options.debugShowUv ? '#define DEBUG_SHOW_UV 1' : ''
  ]
    .filter(Boolean)
    .join('\n')

  let source = assembleSourceShader({
    entry: 'clouds/shaders/clouds.frag',
    prefix: defines,
    unroll: true
  })
  source = replaceExactlyOnce(
    source,
    '#include <common>\n#include <packing>',
    SOURCE_THREE_ENGINE_CHUNKS,
    'clouds.frag three chunks'
  )
  source = adaptShadowArrayToCesiumTexture3D(source, options.cascadeCount)
  source = adaptSourceCloudReprojectionToEye(source)
  if (!options.projectedSceneDepth) source = adaptCesiumDepthRead(source)
  return source
}

/**
 * 组装参考提交的 `shadow.frag`。Cesium 适配层把来源数组 render target
 * 的一个 cascade 拆成一个 MRT（光学深度 + depth/velocity）；march、SVS、
 * temporal jitter 与光学深度尾部估计均保持来源正文。
 */
export function createSourceCloudShadowShader(options: {
  localWeatherChannels: string
  shapeDetail: boolean
  turbulence: boolean
  temporalPass?: boolean
  temporalJitter?: boolean
  debugMarchIntervals?: boolean
}): string {
  if (!/^[rgba]{4}$/u.test(options.localWeatherChannels)) {
    throw new Error('[CesiumEffects] source shadow local-weather channel swizzle')
  }
  const defines = [
    '#define SHADOW 1',
    options.temporalPass !== false ? '#define TEMPORAL_PASS 1' : '',
    options.temporalJitter !== false ? '#define TEMPORAL_JITTER 1' : '',
    `#define LOCAL_WEATHER_CHANNELS ${options.localWeatherChannels}`,
    '#define CASCADE_COUNT 1',
    options.shapeDetail ? '#define SHAPE_DETAIL 1' : '',
    options.turbulence ? '#define TURBULENCE 1' : '',
    options.debugMarchIntervals ? '#define DEBUG_MARCH_INTERVALS 1' : ''
  ]
    .filter(Boolean)
    .join('\n')
  let source = assembleSourceShader({
    entry: 'clouds/shaders/shadow.frag',
    prefix: defines,
    unroll: true
  })
  source = replaceExactlyOnce(
    source,
    '#include <common>',
    SOURCE_THREE_ENGINE_CHUNKS,
    'shadow.frag three common chunk'
  )
  // A split MRT binds one cascade's matrices at local slot zero. The source
  // weather/detail mip table still uses that cascade's global index.
  source = replaceExactlyOnce(
    source,
    'cascade(0, mipLevels[0], outputColor[0], outputDepthVelocity[0]);',
    'cascade(0, mipLevels[sourceCascadeIndex], outputColor[0], outputDepthVelocity[0]);',
    'shadow.frag global cascade mip input'
  )
  source = `uniform int sourceCascadeIndex;\n${source}`
  return source
}

/**
 * 组装参考提交的 `shadowResolve.frag`。来源的 array target 每个 cascade
 * 在 Cesium 中是独立 2D attachment；这里只改 sampler/坐标接口，方差裁剪、
 * 最近深度速度、越界拒绝与 temporalAlpha 算法正文不变。
 */
export function createSourceCloudShadowResolveShader(): string {
  let source = assembleSourceShader({
    entry: 'clouds/shaders/shadowResolve.frag',
    prefix: '#define CASCADE_COUNT 1',
    unroll: true
  })
  source = replaceExactlyOnce(
    source,
    '#define VARIANCE_SAMPLER_ARRAY 1',
    '',
    'shadowResolve.frag variance sampler interface'
  )
  source = replaceExactlyOnce(
    source,
    'uniform sampler2DArray inputBuffer;\nuniform sampler2DArray historyBuffer;',
    'uniform sampler2D inputBuffer;\nuniform sampler2D inputDepthVelocityBuffer;\nuniform sampler2D historyBuffer;',
    'shadowResolve.frag texture interfaces'
  )
  source = replaceExactlyOnce(
    source,
    'vec4 getClosestFragment(const ivec3 coord)',
    'vec4 getClosestFragment(const ivec2 coord)',
    'shadowResolve closest coord type'
  )
  source = replaceExpected(
    source,
    'inputBuffer,\n      coord + ivec3(0, 0, CASCADE_COUNT),',
    'inputDepthVelocityBuffer,\n      coord,',
    9,
    'shadowResolve depth velocity attachment'
  )
  source = replaceExactlyOnce(
    source,
    'ivec3 coord = ivec3(gl_FragCoord.xy, cascadeIndex);',
    'ivec2 coord = ivec2(gl_FragCoord.xy);',
    'shadowResolve cascade coordinate'
  )
  source = replaceExactlyOnce(
    source,
    'texture(historyBuffer, vec3(prevUv, float(cascadeIndex)))',
    'texture(historyBuffer, prevUv)',
    'shadowResolve history texture interface'
  )
  return source
}
