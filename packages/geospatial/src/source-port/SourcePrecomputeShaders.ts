import { assembleSourceShader } from './SourceShaderAssembler'

export const SOURCE_LUT_DIMENSIONS = Object.freeze({
  transmittanceWidth: 256,
  transmittanceHeight: 64,
  irradianceWidth: 64,
  irradianceHeight: 16,
  scatteringWidth: 8 * 32,
  scatteringHeight: 128,
  scatteringDepth: 32,
  scatteringRSize: 32,
  scatteringMuSize: 128,
  scatteringMuSSize: 32,
  scatteringNuSize: 8
})

const aliases = {
  'bruneton/definitions': 'atmosphere/shaders/bruneton/definitions.glsl',
  'bruneton/common': 'atmosphere/shaders/bruneton/common.glsl',
  'bruneton/precompute': 'atmosphere/shaders/bruneton/precompute.glsl'
} as const

const sizeDefines = /* glsl */ `
#define TRANSMITTANCE_TEXTURE_WIDTH 256
#define TRANSMITTANCE_TEXTURE_HEIGHT 64
#define SCATTERING_TEXTURE_R_SIZE 32
#define SCATTERING_TEXTURE_MU_SIZE 128
#define SCATTERING_TEXTURE_MU_S_SIZE 32
#define SCATTERING_TEXTURE_NU_SIZE 8
#define IRRADIANCE_TEXTURE_WIDTH 64
#define IRRADIANCE_TEXTURE_HEIGHT 16
`

function create(entry: string, defines = ''): string {
  return assembleSourceShader({
    entry: `atmosphere/shaders/precompute/${entry}.frag`,
    aliases,
    prefix: `${sizeDefines}\n${defines}`
  })
}

function precisionDefine(enabled: boolean): string {
  return enabled ? '#define TRANSMITTANCE_PRECISION_LOG 1' : ''
}

export const SOURCE_TRANSMITTANCE_PRECOMPUTE_SHADER = create('transmittance')
export const SOURCE_TRANSMITTANCE_OPTICAL_DEPTH_SHADER = create(
  'transmittance',
  precisionDefine(true)
)

function createAtmosphereUniformProbe(body: string): string {
  return SOURCE_TRANSMITTANCE_PRECOMPUTE_SHADER.replace(
    /layout\(location = 0\) out vec4 transmittance;[\s\S]*$/u,
    `layout(location = 0) out vec4 probe;
void main() {
  probe = vec4(${body});
}`
  )
}

export const SOURCE_ATMOSPHERE_DENSITY_UNIFORM_PROBE_SHADER =
  createAtmosphereUniformProbe(`
    ATMOSPHERE.rayleigh_density.layers[1].exp_term,
    -ATMOSPHERE.rayleigh_density.layers[1].exp_scale,
    ATMOSPHERE.bottom_radius / 6360.0,
    ATMOSPHERE.top_radius / 6420.0
  `)

export const SOURCE_ATMOSPHERE_HIGHER_ORDER_UNIFORM_PROBE_SHADER =
  createAtmosphereUniformProbe(`
    ATMOSPHERE.ground_albedo.r * 10.0,
    ATMOSPHERE.solar_irradiance.r / 1.474,
    ATMOSPHERE.sun_angular_radius / 0.004675,
    ATMOSPHERE.mu_s_min / -0.5
  `)

/* Kept as a named export for bridge-side shader signature audits. */
export const SOURCE_ATMOSPHERE_UNIFORM_PROBE_SHADER =
  SOURCE_TRANSMITTANCE_PRECOMPUTE_SHADER.replace(
    /layout\(location = 0\) out vec4 transmittance;[\s\S]*$/u,
    `layout(location = 0) out vec4 probe;
void main() {
  probe = vec4(
    ATMOSPHERE.rayleigh_density.layers[1].exp_term,
    -ATMOSPHERE.rayleigh_density.layers[1].exp_scale,
    ATMOSPHERE.bottom_radius / 6360.0,
    ATMOSPHERE.top_radius / 6420.0
  );
}`
  )

export function createSourceDirectIrradianceShader(
  output: 'deltaIrradiance' | 'irradiance',
  logarithmicTransmittance = false
): string {
  return create(
    'directIrradiance',
    `#define OUTPUT ${output}\n${precisionDefine(logarithmicTransmittance)}`
  )
}

export function createSourceSingleScatteringShader(
  output: 'deltaRayleigh' | 'deltaMie' | 'scattering' | 'singleMieScattering',
  logarithmicTransmittance = false
): string {
  return create(
    'singleScattering',
    `#define OUTPUT ${output}\n${precisionDefine(logarithmicTransmittance)}`
  )
}

export const SOURCE_SCATTERING_DENSITY_SHADER = create('scatteringDensity')
export const SOURCE_SCATTERING_DENSITY_LOG_SHADER = create(
  'scatteringDensity',
  precisionDefine(true)
)

export function createSourceIndirectIrradianceShader(
  output: 'deltaIrradiance' | 'irradiance'
): string {
  return create('indirectIrradiance', `#define OUTPUT ${output}`)
}

export function createSourceMultipleScatteringShader(
  output: 'deltaMultipleScattering' | 'scattering',
  logarithmicTransmittance = false
): string {
  return create(
    'multipleScattering',
    `#define OUTPUT ${output}\n${precisionDefine(logarithmicTransmittance)}`
  )
}
