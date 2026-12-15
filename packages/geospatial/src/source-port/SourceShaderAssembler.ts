const SOURCE_ROOT = '../vendor/three-geospatial/'

const sourceModules = import.meta.glob(
  '../vendor/three-geospatial/**/shaders/**/*.{glsl,frag,vert}',
  { eager: true, query: '?raw', import: 'default' }
) as Record<string, string>

const includePattern = /^[ \t]*#include +"([\w\d./]+)"/gm
const unrollLoopPattern =
  /#pragma unroll_loop_start\s+for\s*\(\s*int\s+i\s*=\s*(\d+)\s*;\s*i\s*<\s*(\d+)\s*;\s*(?:i\s*\+\+|\+\+\s*i)\s*\)\s*{([\s\S]+?)}\s+#pragma unroll_loop_end/g

const atmosphereUniformDeclaration = 'uniform AtmosphereParameters ATMOSPHERE;'
const cesiumAtmosphereUniformInterface = /* glsl */ `
uniform vec3 cesiumAtmosphereSolarIrradiance;
uniform float cesiumAtmosphereSunAngularRadius;
uniform float cesiumAtmosphereBottomRadius;
uniform float cesiumAtmosphereTopRadius;
uniform vec3 cesiumAtmosphereRayleighScattering;
uniform vec3 cesiumAtmosphereMieScattering;
uniform vec3 cesiumAtmosphereMieExtinction;
uniform float cesiumAtmosphereMiePhaseFunctionG;
uniform vec3 cesiumAtmosphereAbsorptionExtinction;
uniform vec3 cesiumAtmosphereGroundAlbedo;
uniform float cesiumAtmosphereMuSMin;

uniform vec4 cesiumAtmosphereRayleighLayer0;
uniform float cesiumAtmosphereRayleighLayer0Constant;
uniform vec4 cesiumAtmosphereRayleighLayer1;
uniform float cesiumAtmosphereRayleighLayer1Constant;
uniform vec4 cesiumAtmosphereMieLayer0;
uniform float cesiumAtmosphereMieLayer0Constant;
uniform vec4 cesiumAtmosphereMieLayer1;
uniform float cesiumAtmosphereMieLayer1Constant;
uniform vec4 cesiumAtmosphereAbsorptionLayer0;
uniform float cesiumAtmosphereAbsorptionLayer0Constant;
uniform vec4 cesiumAtmosphereAbsorptionLayer1;
uniform float cesiumAtmosphereAbsorptionLayer1Constant;

DensityProfileLayer cesiumAtmosphereLayer(vec4 values, float constantTerm) {
  DensityProfileLayer layer;
  layer.width = values.x;
  layer.exp_term = values.y;
  layer.exp_scale = values.z;
  layer.linear_term = values.w;
  layer.constant_term = constantTerm;
  return layer;
}

AtmosphereParameters cesiumCreateAtmosphereParameters() {
  AtmosphereParameters atmosphere;
  atmosphere.solar_irradiance = cesiumAtmosphereSolarIrradiance;
  atmosphere.sun_angular_radius = cesiumAtmosphereSunAngularRadius;
  atmosphere.bottom_radius = cesiumAtmosphereBottomRadius;
  atmosphere.top_radius = cesiumAtmosphereTopRadius;
  atmosphere.rayleigh_density.layers[0] = cesiumAtmosphereLayer(
    cesiumAtmosphereRayleighLayer0,
    cesiumAtmosphereRayleighLayer0Constant
  );
  atmosphere.rayleigh_density.layers[1] = cesiumAtmosphereLayer(
    cesiumAtmosphereRayleighLayer1,
    cesiumAtmosphereRayleighLayer1Constant
  );
  atmosphere.rayleigh_scattering = cesiumAtmosphereRayleighScattering;
  atmosphere.mie_density.layers[0] = cesiumAtmosphereLayer(
    cesiumAtmosphereMieLayer0,
    cesiumAtmosphereMieLayer0Constant
  );
  atmosphere.mie_density.layers[1] = cesiumAtmosphereLayer(
    cesiumAtmosphereMieLayer1,
    cesiumAtmosphereMieLayer1Constant
  );
  atmosphere.mie_scattering = cesiumAtmosphereMieScattering;
  atmosphere.mie_extinction = cesiumAtmosphereMieExtinction;
  atmosphere.mie_phase_function_g = cesiumAtmosphereMiePhaseFunctionG;
  atmosphere.absorption_density.layers[0] = cesiumAtmosphereLayer(
    cesiumAtmosphereAbsorptionLayer0,
    cesiumAtmosphereAbsorptionLayer0Constant
  );
  atmosphere.absorption_density.layers[1] = cesiumAtmosphereLayer(
    cesiumAtmosphereAbsorptionLayer1,
    cesiumAtmosphereAbsorptionLayer1Constant
  );
  atmosphere.absorption_extinction = cesiumAtmosphereAbsorptionExtinction;
  atmosphere.ground_albedo = cesiumAtmosphereGroundAlbedo;
  atmosphere.mu_s_min = cesiumAtmosphereMuSMin;
  return atmosphere;
}

#define ATMOSPHERE cesiumCreateAtmosphereParameters()
`

/** three-geospatial 固定提交中原始 shader 的只读索引。 */
export interface SourceShaderLibrary {
  /** 读取 vendor 内原始源文件，路径以包名开头。 */
  get(path: string): string
  /** 展开 three-geospatial 的字符串 include，不处理引擎尖括号 chunk。 */
  resolve(source: string, aliases?: Readonly<Record<string, string>>): string
  /** 按来源实现展开带 UNROLLED_LOOP_INDEX 的固定循环。 */
  unroll(source: string): string
}

function normalizeModulePath(path: string): string {
  const start = path.indexOf(SOURCE_ROOT)
  if (start < 0) return path
  return path.slice(start + SOURCE_ROOT.length).replace('/shaders/', '/shaders/')
}

const byPath = new Map<string, string>()
for (const [path, source] of Object.entries(sourceModules)) {
  // Match multiline adapter signatures identically on LF and CRLF checkouts.
  byPath.set(normalizeModulePath(path), source.replace(/\r\n/g, '\n'))
}

function findIncludePath(include: string): string | undefined {
  const candidates = [
    `core/shaders/${include.replace(/^core\//u, '')}.glsl`,
    `atmosphere/shaders/${include.replace(/^atmosphere\//u, '')}.glsl`,
    `clouds/shaders/${include}.glsl`
  ]
  return candidates.find(candidate => byPath.has(candidate))
}

function resolveIncludes(
  source: string,
  aliases: Readonly<Record<string, string>>,
  stack: readonly string[] = []
): string {
  return source.replace(includePattern, (_match, include: string) => {
    const alias = aliases[include]
    const path = alias ?? findIncludePath(include)
    if (path == null) throw new Error(`[CesiumEffects] source include not found: ${include}`)
    if (stack.includes(path)) {
      throw new Error(`[CesiumEffects] cyclic source include: ${[...stack, path].join(' -> ')}`)
    }
    const included = byPath.get(path)
    if (included == null) throw new Error(`[CesiumEffects] source shader not found: ${path}`)
    return resolveIncludes(included, aliases, [...stack, path])
  })
}

function unrollLoops(source: string): string {
  return source.replace(
    unrollLoopPattern,
    (_match, startText: string, endText: string, snippet: string) => {
      let output = ''
      for (let index = Number(startText); index < Number(endText); index += 1) {
        output += snippet
          .replace(/\[\s*i\s*\]/g, `[${index}]`)
          .replace(/UNROLLED_LOOP_INDEX/g, `${index}`)
      }
      return output
    }
  )
}

function adaptAtmosphereUniform(source: string): string {
  if (!source.includes(atmosphereUniformDeclaration)) return source
  return source.replace(atmosphereUniformDeclaration, cesiumAtmosphereUniformInterface)
}

/** 创建只做 include/固定循环展开的来源 shader 读取器，不改写算法正文。 */
export function createSourceShaderLibrary(): SourceShaderLibrary {
  return {
    get(path: string): string {
      const source = byPath.get(path)
      if (source == null) throw new Error(`[CesiumEffects] source shader not found: ${path}`)
      return source
    },
    resolve(source: string, aliases: Readonly<Record<string, string>> = {}): string {
      return resolveIncludes(source, aliases)
    },
    unroll: unrollLoops
  }
}

/** 组装来源 shader，并把 Cesium 前后缀限制在算法正文之外。 */
export function assembleSourceShader(options: {
  /** vendor 内入口路径。 */
  entry: string
  /** Cesium uniform、宏和引擎 chunk 兼容声明。 */
  prefix?: string
  /** Cesium viewport main 包装或 MRT 写出适配。 */
  suffix?: string
  /** include 名到 vendor 路径的显式别名。 */
  aliases?: Readonly<Record<string, string>>
  /** 是否执行来源同款固定循环展开。 */
  unroll?: boolean
}): string {
  const library = createSourceShaderLibrary()
  const original = library.get(options.entry)
  const resolved = library.resolve(original, options.aliases)
  const expanded = options.unroll === true ? library.unroll(resolved) : resolved
  const body = adaptAtmosphereUniform(expanded)
  return `${options.prefix ?? ''}\n#line 1\n${body}\n${options.suffix ?? ''}`
}
