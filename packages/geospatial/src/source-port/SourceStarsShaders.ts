import { assembleSourceShader } from './SourceShaderAssembler'

const SOURCE_ATMOSPHERE_DEFINES = `
#define PI 3.141592653589793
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

function replaceExpected(source: string, from: string, to: string, label: string): string {
  const count = source.split(from).length - 1
  if (count !== 1) {
    throw new Error(`[CesiumEffects] ${label} source signature mismatch: ${count}`)
  }
  return source.replace(from, to)
}

/**
 * Direct assembly of the pinned `StarsMaterial` shaders. Only the background
 * projection is expressed camera-relative for ECEF precision. Foreground keeps
 * the original finite object/model-view projection; MRT hooks are empty here.
 */
export function createSourceStarsShaders(background: boolean, perspectiveCamera = true, combinedScattering = false): {
  vertexShader: string
  fragmentShader: string
} {
  const variantDefines = `${SOURCE_ATMOSPHERE_DEFINES}
${combinedScattering ? '#define COMBINED_SCATTERING_TEXTURES 1' : ''}
${perspectiveCamera ? '#define PERSPECTIVE_CAMERA 1' : ''}
${background ? '#define BACKGROUND 1\n#define GROUND 1' : ''}`
  let vertexShader = assembleSourceShader({
    entry: 'atmosphere/shaders/stars.vert',
    prefix: variantDefines
  })
  // viewMatrix * vec4(cameraPosition, 1) is the eye-space origin. Cancel it
  // algebraically before the float shader for the BACKGROUND branch only.
  // Preserve source worldDirection (including its vec4 normalization), cameraFar
  // and clip depth: no arbitrary near/far scaling or foreground substitution.
  vertexShader = replaceExpected(
    vertexShader,
    `gl_Position =
    projectionMatrix * viewMatrix * vec4(cameraPosition + worldDirection * cameraFar, 1.0);`,
    `gl_Position = projectionMatrix *
    vec4(mat3(viewMatrix) * worldDirection * cameraFar, 1.0);`,
    'StarsMaterial Cesium background projection'
  )
  let fragmentShader = assembleSourceShader({
    entry: 'atmosphere/shaders/stars.frag',
    prefix: variantDefines
  })
  fragmentShader = replaceExpected(
    fragmentShader,
    '#include <mrt_layout>',
    '',
    'StarsMaterial mrt_layout'
  )
  fragmentShader = replaceExpected(
    fragmentShader,
    '#include <mrt_output>',
    '',
    'StarsMaterial mrt_output'
  )
  return { vertexShader, fragmentShader }
}

/** Cesium FBO interface adapter; star pixels already contain source sky radiance. */
export const SOURCE_STARS_COMPOSITE_SHADER = /* glsl */ `
uniform sampler2D environmentBuffer;
uniform sampler2D starsBuffer;
uniform sampler2D distanceBuffer;
uniform float geometryMaskEnabled;
in vec2 v_textureCoordinates;
void main() {
  vec4 environment = texture(environmentBuffer, v_textureCoordinates);
  vec4 stars = texture(starsBuffer, v_textureCoordinates);
  float hasGeometry = step(1e-6, texture(distanceBuffer, v_textureCoordinates).r);
  float visibility = mix(1.0, 1.0 - hasGeometry, geometryMaskEnabled);
  out_FragColor = mix(environment, vec4(stars.rgb, environment.a), stars.a * visibility);
}
`
