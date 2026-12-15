import sourceChunks from './source-postprocess-chunks.json'
import sourceLensMaterials from './postprocessing-6.39.1-lens-shaders.json'
import sourceLensComposite from './source-lens-composite-program.json'
import sourceSmaaPrograms from './source-smaa-programs.json'
import { createSourceShaderLibrary } from './SourceShaderAssembler'

function replaceExactlyOnce(source: string, from: string, to: string, label: string): string {
  const count = source.split(from).length - 1
  if (count !== 1) throw new Error(`[CesiumEffects] ${label} 来源接口签名不符: ${count}`)
  return source.replace(from, to)
}

const SOURCE_COMMON = `
#define PI 3.141592653589793
#ifndef saturate
#define saturate(a) clamp(a, 0.0, 1.0)
#endif
float luminance(const in vec3 rgb) {
  const vec3 weights = vec3(0.2126, 0.7152, 0.0722);
  return dot(weights, rgb);
}
`

/** Original threshold stages; coordinates remain in the vertex shader. */
export function createSourceLensThresholdShader(): string {
  const source = createSourceShaderLibrary().get('effects/shaders/downsampleThreshold.frag')
  return 'precision highp sampler2D;\n' + replaceExactlyOnce(source, '#include <common>', SOURCE_COMMON, 'lens threshold common')
    .split('gl_FragColor').join('out_FragColor')
}

export function createSourceLensThresholdVertexShader(): string {
  return `in vec3 position;\n${createSourceShaderLibrary().get('effects/shaders/downsampleThreshold.vert')}`
}

/** Direct port of effects/lensFlareFeatures.{vert,frag}. */
export function createSourceLensFeaturesShader(): string {
  const library = createSourceShaderLibrary()
  let source = library.get('effects/shaders/lensFlareFeatures.frag')
  source = replaceExactlyOnce(source, '#include <common>', SOURCE_COMMON, 'lens features common')
  source = source.split('gl_FragColor').join('out_FragColor')
  return source
}

/** The source material computes UV/aspect in the vertex stage, not the fragment. */
export function createSourceLensFeaturesVertexShader(): string {
  return `in vec3 position;\n${createSourceShaderLibrary().get('effects/shaders/lensFlareFeatures.vert')}`
}

/** Original EffectPass wrapper, including sampler precision, NORMAL blend and
 * alpha clamp. Only effect-prefixed uniform names adapt to the carrier API. */
export function createSourceLensCompositeShader(): string {
  return sourceLensComposite.fragment
    .replace(/\be0BloomBuffer\b/g, 'bloomBuffer')
    .replace(/\be0FeaturesBuffer\b/g, 'featuresBuffer')
    .replace(/\be0Intensity\b/g, 'intensity')
}

export function createSourceLensCompositeVertexShader(): string {
  return sourceLensComposite.vertex
}

/** Raw PP 6.39.1 stages after its original HalfFloat initialization. */
export function createSourcePostprocessingLensProgram(name: keyof typeof sourceLensMaterials.materials) {
  const material = sourceLensMaterials.materials[name]
  const chunks = sourceChunks.chunks as Record<string, string>
  const expand = (source: string): string => source.replace(/#include <(\w+)>/g, (_, key: string) => {
    if (chunks[key] == null) throw new Error(`[CesiumEffects] unknown source shader chunk: ${key}`)
    return expand(chunks[key])
  })
  const defines = Object.entries(material.defines).map(([key, value]) => `#define ${key} ${value}`).join('\n')
  return {
    vertexShader: 'in vec3 position;\n' + material.vertex.replace(/\bvarying\b/g, 'out'),
    // Ordinary source targets use LinearSRGB working/output space. This is the
    // upstream LinearTransferOETF, not a second tone map or screen sRGB encode.
    fragmentShader: `precision highp sampler2D;
${defines}
${chunks.colorspace_pars_fragment}
#define linearToOutputTexel LinearTransferOETF
${expand(material.fragment).replace(/\bvarying\b/g, 'in').replace(/\btexture2D\b/g, 'texture').replace(/\bgl_FragColor\b/g, 'out_FragColor')}`
  }
}

export function createSourceMipmapDownsampleShader(): string {
  return createSourcePostprocessingLensProgram('DownsamplingMaterial').fragmentShader
}

export function createSourceMipmapDownsampleVertexShader(): string {
  return createSourcePostprocessingLensProgram('DownsamplingMaterial').vertexShader
}

export function createSourceMipmapUpsampleShader(): string {
  return createSourcePostprocessingLensProgram('UpsamplingMaterial').fragmentShader
}

export function createSourceMipmapUpsampleVertexShader(): string {
  return createSourcePostprocessingLensProgram('UpsamplingMaterial').vertexShader
}

export function createSourceKawaseBlurShader(): string {
  return createSourcePostprocessingLensProgram('KawaseBlurMaterial').fragmentShader
}

export function createSourceKawaseBlurVertexShader(): string {
  return createSourcePostprocessingLensProgram('KawaseBlurMaterial').vertexShader
}

export function createSourceLensCopyShader(): string {
  return createSourcePostprocessingLensProgram('CopyMaterial').fragmentShader
}

export function createSourceLensCopyVertexShader(): string {
  return createSourcePostprocessingLensProgram('CopyMaterial').vertexShader
}

/**
 * Exact AgX implementation from Three 0.184.0's
 * `tonemapping_pars_fragment.glsl.js`, selected by postprocessing 6.39.1
 * ToneMappingEffect for ToneMappingMode.AGX.
 */
export function createSourceAgXToneMappingShader(): string {
  return `
precision highp float;
uniform sampler2D inputBuffer;
uniform float toneMappingExposure;
uniform float enabled;
in vec2 v_textureCoordinates;

const mat3 LINEAR_REC2020_TO_LINEAR_SRGB = mat3(
  vec3(1.6605, -0.1246, -0.0182),
  vec3(-0.5876, 1.1329, -0.1006),
  vec3(-0.0728, -0.0083, 1.1187)
);
const mat3 LINEAR_SRGB_TO_LINEAR_REC2020 = mat3(
  vec3(0.6274, 0.0691, 0.0164),
  vec3(0.3293, 0.9195, 0.0880),
  vec3(0.0433, 0.0113, 0.8956)
);
vec3 agxDefaultContrastApprox(vec3 x) {
  vec3 x2 = x * x;
  vec3 x4 = x2 * x2;
  return +15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4
    - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
}
vec3 AgXToneMapping(vec3 color) {
  const mat3 AgXInsetMatrix = mat3(
    vec3(0.856627153315983, 0.137318972929847, 0.11189821299995),
    vec3(0.0951212405381588, 0.761241990602591, 0.0767994186031903),
    vec3(0.0482516061458583, 0.101439036467562, 0.811302368396859)
  );
  const mat3 AgXOutsetMatrix = mat3(
    vec3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826),
    vec3(-0.11060664309660323, 1.157823702216272, -0.11060664309660294),
    vec3(-0.016493938717834573, -0.016493938717834257, 1.2519364065950405)
  );
  const float AgxMinEv = -12.47393;
  const float AgxMaxEv = 4.026069;
  color *= toneMappingExposure;
  color = LINEAR_SRGB_TO_LINEAR_REC2020 * color;
  color = AgXInsetMatrix * color;
  color = max(color, 1e-10);
  color = log2(color);
  color = (color - AgxMinEv) / (AgxMaxEv - AgxMinEv);
  color = clamp(color, 0.0, 1.0);
  color = agxDefaultContrastApprox(color);
  color = AgXOutsetMatrix * color;
  color = pow(max(vec3(0.0), color), vec3(2.2));
  color = LINEAR_REC2020_TO_LINEAR_SRGB * color;
  return clamp(color, 0.0, 1.0);
}
void main() {
  vec4 inputColor = texture(inputBuffer, v_textureCoordinates);
  out_FragColor = vec4(
    enabled > 0.5 ? AgXToneMapping(inputColor.rgb) : inputColor.rgb,
    inputColor.a
  );
}`
}

/** Direct port of Three's ACESFilmicToneMapping used by LensFlare-Basic. */
export function createSourceAcesFilmicToneMappingShader(): string {
  return `
precision highp float;
uniform sampler2D inputBuffer;
uniform float toneMappingExposure;
uniform float enabled;
in vec2 v_textureCoordinates;
vec3 RRTAndODTFit(vec3 v) {
  vec3 a = v * (v + 0.0245786) - 0.000090537;
  vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
  return a / b;
}
vec3 ACESFilmicToneMapping(vec3 color) {
  const mat3 ACESInputMat = mat3(
    vec3(0.59719, 0.07600, 0.02840),
    vec3(0.35458, 0.90834, 0.13383),
    vec3(0.04823, 0.01566, 0.83777)
  );
  const mat3 ACESOutputMat = mat3(
    vec3(1.60475, -0.10208, -0.00327),
    vec3(-0.53108, 1.10813, -0.07276),
    vec3(-0.07367, -0.00605, 1.07602)
  );
  color *= toneMappingExposure / 0.6;
  color = ACESInputMat * color;
  color = RRTAndODTFit(color);
  color = ACESOutputMat * color;
  return clamp(color, 0.0, 1.0);
}
void main() {
  vec4 inputColor = texture(inputBuffer, v_textureCoordinates);
  out_FragColor = vec4(
    enabled > 0.5 ? ACESFilmicToneMapping(inputColor.rgb) : inputColor.rgb,
    inputColor.a
  );
}`
}

/** Direct port of Three 0.184.0's LinearToneMapping. */
export function createSourceLinearToneMappingShader(): string {
  return `
precision highp float;
uniform sampler2D inputBuffer;
uniform float toneMappingExposure;
uniform float enabled;
in vec2 v_textureCoordinates;
vec3 LinearToneMapping(vec3 color) {
  return clamp(toneMappingExposure * color, 0.0, 1.0);
}
void main() {
  vec4 inputColor = texture(inputBuffer, v_textureCoordinates);
  out_FragColor = vec4(
    enabled > 0.5 ? LinearToneMapping(inputColor.rgb) : inputColor.rgb,
    inputColor.a
  );
}`
}

/** Direct port of Three 0.184.0's ReinhardToneMapping. */
export function createSourceReinhardToneMappingShader(): string {
  return `
precision highp float;
uniform sampler2D inputBuffer;
uniform float toneMappingExposure;
uniform float enabled;
in vec2 v_textureCoordinates;
vec3 ReinhardToneMapping(vec3 color) {
  color *= toneMappingExposure;
  return clamp(color / (vec3(1.0) + color), 0.0, 1.0);
}
void main() {
  vec4 inputColor = texture(inputBuffer, v_textureCoordinates);
  out_FragColor = vec4(
    enabled > 0.5 ? ReinhardToneMapping(inputColor.rgb) : inputColor.rgb,
    inputColor.a
  );
}`
}

/** Direct port of Three 0.184.0's CineonToneMapping. */
export function createSourceCineonToneMappingShader(): string {
  return `
precision highp float;
uniform sampler2D inputBuffer;
uniform float toneMappingExposure;
uniform float enabled;
in vec2 v_textureCoordinates;
vec3 CineonToneMapping(vec3 color) {
  color *= toneMappingExposure;
  color = max(vec3(0.0), color - 0.004);
  return pow(
    (color * (6.2 * color + 0.5)) / (color * (6.2 * color + 1.7) + 0.06),
    vec3(2.2)
  );
}
void main() {
  vec4 inputColor = texture(inputBuffer, v_textureCoordinates);
  out_FragColor = vec4(
    enabled > 0.5 ? CineonToneMapping(inputColor.rgb) : inputColor.rgb,
    inputColor.a
  );
}`
}

const SOURCE_SRGB_TRANSFER_OETF = `
vec4 sRGBTransferOETF(in vec4 value) {
  return vec4(mix(
    pow(value.rgb, vec3(0.41666)) * 1.055 - vec3(0.055),
    value.rgb * 12.92,
    vec3(lessThanEqual(value.rgb, vec3(0.0031308)))
  ), value.a);
}`

/** Final EffectPass encoding, without introducing a DitheringEffect owner. */
export function withSourceSrgbOutput(fragmentShader: string): string {
  return `${replaceExactlyOnce(fragmentShader, 'void main()', 'void sourceOutputMain()', 'final EffectPass')}
${SOURCE_SRGB_TRANSFER_OETF}
void main() {
  sourceOutputMain();
  out_FragColor = sRGBTransferOETF(out_FragColor);
}`
}

/** Source DitheringEffect + EffectMaterial output boundary (NORMAL opacity=1).
 * The inline DITHERING macro also enables r184's encoded-domain tail call.
 */
export function createSourceDitheringShader(): string {
  return `
precision highp float;
#define PI 3.141592653589793
uniform sampler2D inputBuffer;
uniform float enabled;
in vec2 v_textureCoordinates;
highp float rand(const in vec2 uv) {
  const highp float a = 12.9898, b = 78.233, c = 43758.5453;
  highp float dt = dot(uv.xy, vec2(a, b)), sn = mod(dt, PI);
  return fract(sin(sn) * c);
}
vec3 dithering(vec3 color) {
  float grid_position = rand(gl_FragCoord.xy);
  vec3 dither_shift_RGB = vec3(0.25 / 255.0, -0.25 / 255.0, 0.25 / 255.0);
  dither_shift_RGB = mix(2.0 * dither_shift_RGB, -2.0 * dither_shift_RGB, grid_position);
  return color + dither_shift_RGB;
}
${SOURCE_SRGB_TRANSFER_OETF}
void main() {
  vec4 color = texture(inputBuffer, v_textureCoordinates);
  if (enabled > 0.5) color.rgb = clamp(dithering(color.rgb), 0.0, 1.0);
  color.a = clamp(color.a, 0.0, 1.0);
  out_FragColor = sRGBTransferOETF(color);
  if (enabled > 0.5) out_FragColor.rgb = dithering(out_FragColor.rgb);
}`
}

/** postprocessing 6.39.1 SMAA MEDIUM: COLOR edge mode, threshold .1. */
export function createSourceSmaaEdgeShader(): string {
  return `
precision highp float;
uniform sampler2D inputBuffer;
uniform vec2 texelSize;
in vec2 v_textureCoordinates;
void main() {
  vec2 vUv = v_textureCoordinates;
  vec2 vUv0 = vUv + texelSize * vec2(-1.0, 0.0);
  vec2 vUv1 = vUv + texelSize * vec2(0.0, -1.0);
  vec2 vUv2 = vUv + texelSize * vec2(1.0, 0.0);
  vec2 vUv3 = vUv + texelSize * vec2(0.0, 1.0);
  vec2 vUv4 = vUv + texelSize * vec2(-2.0, 0.0);
  vec2 vUv5 = vUv + texelSize * vec2(0.0, -2.0);
  vec4 delta;
  vec3 c = texture(inputBuffer, vUv).rgb;
  vec3 cLeft = texture(inputBuffer, vUv0).rgb;
  vec3 t = abs(c - cLeft);
  delta.x = max(max(t.r, t.g), t.b);
  vec3 cTop = texture(inputBuffer, vUv1).rgb;
  t = abs(c - cTop);
  delta.y = max(max(t.r, t.g), t.b);
  vec2 edges = step(vec2(0.1), delta.xy);
  if (dot(edges, vec2(1.0)) == 0.0) {
    out_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }
  vec3 cRight = texture(inputBuffer, vUv2).rgb;
  t = abs(c - cRight);
  delta.z = max(max(t.r, t.g), t.b);
  vec3 cBottom = texture(inputBuffer, vUv3).rgb;
  t = abs(c - cBottom);
  delta.w = max(max(t.r, t.g), t.b);
  vec2 maxDelta = max(delta.xy, delta.zw);
  vec3 cLeftLeft = texture(inputBuffer, vUv4).rgb;
  t = abs(c - cLeftLeft);
  delta.z = max(max(t.r, t.g), t.b);
  vec3 cTopTop = texture(inputBuffer, vUv5).rgb;
  t = abs(c - cTopTop);
  delta.w = max(max(t.r, t.g), t.b);
  maxDelta = max(maxDelta.xy, delta.zw);
  float finalDelta = max(maxDelta.x, maxDelta.y);
  edges.xy *= step(finalDelta, 2.0 * delta.xy);
  out_FragColor = vec4(edges, 0.0, 1.0);
}`
}

/**
 * postprocessing 6.39.1 SMAAWeightsMaterial after applying SMAAPreset.MEDIUM:
 * 8 orthogonal search steps, diagonal and corner detection disabled.
 */
export function createSourceSmaaWeightsShader(): string {
  return `
precision highp float;
uniform sampler2D inputBuffer;
uniform sampler2D areaTexture;
uniform sampler2D searchTexture;
uniform vec2 texelSize;
uniform vec2 resolution;
in vec2 v_textureCoordinates;

const vec2 SEARCHTEX_SIZE = vec2(66.0, 33.0);
const vec2 SEARCHTEX_PACKED_SIZE = vec2(64.0, 16.0);
const vec2 AREATEX_PIXEL_SIZE = 1.0 / vec2(160.0, 560.0);
const float AREATEX_SUBTEX_SIZE = 1.0 / 7.0;
const float AREATEX_MAX_DISTANCE = 16.0;

float searchLength(const in vec2 e, const in float offset) {
  vec2 scale = SEARCHTEX_SIZE * vec2(0.5, -1.0);
  vec2 bias = SEARCHTEX_SIZE * vec2(offset, 1.0);
  scale += vec2(-1.0, 1.0);
  bias += vec2(0.5, -0.5);
  scale *= 1.0 / SEARCHTEX_PACKED_SIZE;
  bias *= 1.0 / SEARCHTEX_PACKED_SIZE;
  return texture(searchTexture, scale * e + bias).r;
}
float searchXLeft(in vec2 texCoord, const in float end) {
  vec2 e = vec2(0.0, 1.0);
  for (int i = 0; i < 8; ++i) {
    if (!(texCoord.x > end && e.g > 0.8281 && e.r == 0.0)) break;
    e = texture(inputBuffer, texCoord).rg;
    texCoord = vec2(-2.0, 0.0) * texelSize + texCoord;
  }
  float offset = -(255.0 / 127.0) * searchLength(e, 0.0) + 3.25;
  return texelSize.x * offset + texCoord.x;
}
float searchXRight(vec2 texCoord, const in float end) {
  vec2 e = vec2(0.0, 1.0);
  for (int i = 0; i < 8; ++i) {
    if (!(texCoord.x < end && e.g > 0.8281 && e.r == 0.0)) break;
    e = texture(inputBuffer, texCoord).rg;
    texCoord = vec2(2.0, 0.0) * texelSize.xy + texCoord;
  }
  float offset = -(255.0 / 127.0) * searchLength(e, 0.5) + 3.25;
  return -texelSize.x * offset + texCoord.x;
}
float searchYUp(vec2 texCoord, const in float end) {
  vec2 e = vec2(1.0, 0.0);
  for (int i = 0; i < 8; ++i) {
    if (!(texCoord.y > end && e.r > 0.8281 && e.g == 0.0)) break;
    e = texture(inputBuffer, texCoord).rg;
    texCoord = -vec2(0.0, 2.0) * texelSize.xy + texCoord;
  }
  float offset = -(255.0 / 127.0) * searchLength(e.gr, 0.0) + 3.25;
  return texelSize.y * offset + texCoord.y;
}
float searchYDown(vec2 texCoord, const in float end) {
  vec2 e = vec2(1.0, 0.0);
  for (int i = 0; i < 8; ++i) {
    if (!(texCoord.y < end && e.r > 0.8281 && e.g == 0.0)) break;
    e = texture(inputBuffer, texCoord).rg;
    texCoord = vec2(0.0, 2.0) * texelSize.xy + texCoord;
  }
  float offset = -(255.0 / 127.0) * searchLength(e.gr, 0.5) + 3.25;
  return -texelSize.y * offset + texCoord.y;
}
vec2 area(const in vec2 dist, const in float e1, const in float e2, const in float offset) {
  vec2 texCoord = vec2(AREATEX_MAX_DISTANCE) * round(4.0 * vec2(e1, e2)) + dist;
  texCoord = AREATEX_PIXEL_SIZE * texCoord + 0.5 * AREATEX_PIXEL_SIZE;
  texCoord.y = AREATEX_SUBTEX_SIZE * offset + texCoord.y;
  return texture(areaTexture, texCoord).rg;
}
vec4 sampleLevelZeroOffset(const vec2 coord, const ivec2 offset) {
  return texture(inputBuffer, coord + vec2(offset) * texelSize);
}
void main() {
  vec2 vUv = v_textureCoordinates;
  vec2 vPixCoord = vUv * resolution;
  vec4 vOffset0 = vUv.xyxy + texelSize.xyxy * vec4(-0.25, -0.125, 1.25, -0.125);
  vec4 vOffset1 = vUv.xyxy + texelSize.xyxy * vec4(-0.125, -0.25, -0.125, 1.25);
  vec4 vOffset2 = vec4(vOffset0.xz, vOffset1.yw)
    + vec4(-2.0, 2.0, -2.0, 2.0) * texelSize.xxyy * 8.0;
  vec4 weights = vec4(0.0);
  vec4 subsampleIndices = vec4(0.0);
  vec2 e = texture(inputBuffer, vUv).rg;
  if (e.g > 0.0) {
    vec2 d;
    vec3 coords;
    coords.x = searchXLeft(vOffset0.xy, vOffset2.x);
    coords.y = vOffset1.y;
    d.x = coords.x;
    float e1 = texture(inputBuffer, coords.xy).r;
    coords.z = searchXRight(vOffset0.zw, vOffset2.y);
    d.y = coords.z;
    d = round(resolution.xx * d + -vPixCoord.xx);
    vec2 sqrtD = sqrt(abs(d));
    float e2 = sampleLevelZeroOffset(coords.zy, ivec2(1, 0)).r;
    weights.rg = area(sqrtD, e1, e2, subsampleIndices.y);
    coords.y = vUv.y;
  }
  if (e.r > 0.0) {
    vec2 d;
    vec3 coords;
    coords.y = searchYUp(vOffset1.xy, vOffset2.z);
    coords.x = vOffset0.x;
    d.x = coords.y;
    float e1 = texture(inputBuffer, coords.xy).g;
    coords.z = searchYDown(vOffset1.zw, vOffset2.w);
    d.y = coords.z;
    d = round(resolution.yy * d - vPixCoord.yy);
    vec2 sqrtD = sqrt(abs(d));
    float e2 = sampleLevelZeroOffset(coords.xz, ivec2(0, 1)).g;
    weights.ba = area(sqrtD, e1, e2, subsampleIndices.x);
    coords.x = vUv.x;
  }
  out_FragColor = weights;
}`
}

/** Preserve source varying interpolation on the original fullscreen triangle. */
export function createSourceSmaaNeighborhoodVertexShader(): string {
  return sourceSmaaPrograms.programs.neighborhood.vertex
}

/** Original standalone linear-output SMAA EffectMaterial, including alpha clamp. */
export function createSourceSmaaNeighborhoodShader(): string {
  // Preserve the current carrier's disabled identity behavior. Source unmount /
  // pass-owner removal is a separate lifecycle contract, not a shader branch.
  return replaceExactlyOnce(sourceSmaaPrograms.programs.neighborhood.fragment,
    'void main(){',
    'uniform float enabled; void main(){ if (enabled < 0.5) { gl_FragColor = texture2D(inputBuffer, UV); return; }',
    'SMAA neighborhood output')
}
