import { assembleSourceShader, createSourceShaderLibrary } from './SourceShaderAssembler'
import { replaceExactlyOnce } from './SourceShaderPatch'
import { stabilizeAerialHorizon } from './SourceAerialHorizon'
import { SOURCE_THREE_DIRECTIONAL_SHADOW_FRAGMENT } from './SourceThreeShadowShaders'
import { createSourceCloudTilesScreenMain } from './SourceCloudTilesScreenShader'

const AERIAL_VARYINGS = `varying vec3 vCameraPosition;
varying vec3 vRayDirection;
varying vec3 vGeometryAltitudeCorrection;
varying vec3 vEllipsoidRadiiSquared;`

const AERIAL_GLOBALS = `in vec2 v_textureCoordinates;
vec3 vCameraPosition;
vec3 vRayDirection;
vec3 vGeometryAltitudeCorrection;
vec3 vEllipsoidRadiiSquared;`

const AERIAL_INTERPOLATED_INPUTS = `in vec2 v_textureCoordinates;
in vec3 vCameraPosition;
in vec3 vRayDirection;
in vec3 vGeometryAltitudeCorrection;
in vec3 vEllipsoidRadiiSquared;`

const AERIAL_INTERPOLATED_MAIN = `
void main() {
  mainImage(
    texture(inputBuffer, v_textureCoordinates),
    v_textureCoordinates,
    out_FragColor
  );
}
`

/** Original mainSupport runs at the original fullscreen triangle vertices.
 * Moving this calculation to fragments changes interpolation/rounding in the
 * atmosphere inputs. Only the WebGL2 interface names are adapted. */
export function createSourceAerialPerspectiveVertexShader(correctGeometricError: boolean): string {
  return assembleSourceShader({
    entry: 'atmosphere/shaders/aerialPerspectiveEffect.vert',
    prefix: `precision highp float;
in vec3 position;
out vec2 v_textureCoordinates;
#define METER_TO_LENGTH_UNIT 0.0010000
${correctGeometricError ? '#define CORRECT_GEOMETRIC_ERROR 1' : ''}`,
    suffix: `void main() {
  v_textureCoordinates = position.xy * 0.5 + 0.5;
  mainSupport();
  gl_Position = vec4(position, 1.0);
}`
  }).replace(/\bvarying\b/g, 'out')
}

const SKY_VARYINGS = `in vec2 vUv;
in vec3 vCameraPosition;
in vec3 vRayDirection;`

const SKY_GLOBALS = `in vec2 v_textureCoordinates;
vec2 vUv;
vec3 vCameraPosition;
vec3 vRayDirection;`

const CESIUM_SKY_VERTEX_UNIFORMS = `
uniform mat4 inverseProjectionMatrix;
uniform mat4 inverseViewMatrix;
uniform vec3 cameraPosition;
uniform mat4 worldToECEFMatrix;
uniform vec3 altitudeCorrection;`

const CESIUM_POSTPROCESS_INTERFACE = `
precision highp sampler3D;
#define PI 3.141592653589793
#define PI2 6.283185307179586
#define RECIPROCAL_PI 0.3183098861837907
#define RECIPROCAL_PI2 0.15915494309189535

uniform sampler2D inputBuffer;
uniform sampler2D depthBuffer;
uniform vec2 resolution;
uniform float cameraNear;
uniform float cameraFar;
uniform vec3 cameraPosition;
uniform vec3 altitudeCorrection;
uniform vec3 ellipsoidRadii;

float orthographicDepthToViewZ(const in float depth, const in float near, const in float far) {
  return depth * (near - far) - near;
}

// three@0.184 packing chunk used implicitly by the source CSM include.
float viewZToOrthographicDepth(const in float viewZ, const in float near, const in float far) {
  return (viewZ + near) / (near - far);
}

float perspectiveDepthToViewZ(const in float depth, const in float near, const in float far) {
  return (near * far) / ((far - near) * depth - far);
}

float getViewZ(const float depth) {
  #ifdef PERSPECTIVE_CAMERA
  return perspectiveDepthToViewZ(depth, cameraNear, cameraFar);
  #else
  return orthographicDepthToViewZ(depth, cameraNear, cameraFar);
  #endif
}

float sourceReadCesiumDepth(const sampler2D sourceDepth, const vec2 uv) {
  float depth = czm_readDepth(sourceDepth, uv);
  return depth <= 1e-7 ? 1.0 : depth;
}
`

// PVS stores length(positionEC) in metres, not NDC/log depth. Convert that
// carrier representation back to the source's viewPosition before executing
// its unchanged world/ECEF, geometric correction and scattering operations.
const CESIUM_DISTANCE_POSITION = `
uniform sampler2D distanceBuffer;
vec3 sourceViewPositionFromDistance(const vec2 uv, const float eyeDistance) {
  vec4 viewRay = inverseProjectionMatrix * vec4(uv * 2.0 - 1.0, -1.0, 1.0);
  viewRay /= viewRay.w;
  #ifdef PERSPECTIVE_CAMERA
  return normalize(viewRay.xyz) * eyeDistance;
  #else
  // Orthographic rays have different XY origins. The stored distance is still
  // measured from the eye, not from the ray's near-plane starting point.
  float viewZ = -sqrt(max(0.0, eyeDistance * eyeDistance - dot(viewRay.xy, viewRay.xy)));
  return vec3(viewRay.xy, viewZ);
  #endif
}
`

const CESIUM_AERIAL_MAIN = `
void sourceAerialGetCameraRay(
  const vec3 position,
  out vec3 origin,
  out vec3 direction
) {
  bool isPerspective = inverseProjectionMatrix[2][3] != 0.0;
  if (isPerspective) {
    vec4 viewPosition = inverseProjectionMatrix * vec4(position, 1.0);
    vec4 worldDirection = inverseViewMatrix * vec4(viewPosition.xyz, 0.0);
    origin = cameraPosition;
    direction = worldDirection.xyz;
  } else {
    vec4 nearPoint = inverseProjectionMatrix * vec4(position.xy, -1.0, 1.0);
    vec4 farPoint = inverseProjectionMatrix * vec4(position.xy, -0.9, 1.0);
    nearPoint /= nearPoint.w;
    farPoint /= farPoint.w;
    vec4 worldDirection = inverseViewMatrix * vec4(farPoint.xyz - nearPoint.xyz, 0.0);
    vec3 worldOrigin = cameraPosition + (inverseViewMatrix * vec4(nearPoint.xyz, 0.0)).xyz;
    direction = worldDirection.xyz;
    origin = worldOrigin;
  }
}

void main() {
  vec3 position = vec3(v_textureCoordinates * 2.0 - 1.0, 0.0);
  vec3 origin, direction;
  sourceAerialGetCameraRay(position, origin, direction);

  vec3 cameraPositionECEF = (worldToECEFMatrix * vec4(origin, 1.0)).xyz;
  vCameraPosition = (cameraPositionECEF + altitudeCorrection) * METER_TO_LENGTH_UNIT;
  vRayDirection = (worldToECEFMatrix * vec4(direction, 0.0)).xyz;
  vGeometryAltitudeCorrection = altitudeCorrection * METER_TO_LENGTH_UNIT;
  #ifdef CORRECT_GEOMETRIC_ERROR
  vGeometryAltitudeCorrection *= 1.0 - geometricErrorCorrectionAmount;
  #endif
  vec3 radii = ellipsoidRadii * METER_TO_LENGTH_UNIT;
  vEllipsoidRadiiSquared = radii * radii;

  mainImage(
    texture(inputBuffer, v_textureCoordinates),
    v_textureCoordinates,
    out_FragColor
  );
}
`

const SOURCE_LAMBERT_IRRADIANCE = `#if defined(SUN_LIGHT) || defined(SKY_LIGHT)

vec3 getSunSkyIrradiance(
  const vec3 positionECEF,
  const vec3 normal,
  const vec3 inputColor,
  const float sunTransmittance
) {
  // Assume lambertian BRDF. If both SUN_LIGHT and SKY_LIGHT are not defined,
  // regard the inputColor as radiance at the texel.
  vec3 diffuse = inputColor * albedoScale * RECIPROCAL_PI;
  vec3 skyIrradiance;
  vec3 sunIrradiance = GetSunAndSkyIrradiance(positionECEF, normal, sunDirection, skyIrradiance);

  #ifdef HAS_SHADOW
  sunIrradiance *= sunTransmittance;
  #endif // HAS_SHADOW

  #if defined(SUN_LIGHT) && defined(SKY_LIGHT)
  return diffuse * (sunIrradiance + skyIrradiance);
  #elif defined(SUN_LIGHT)
  return diffuse * sunIrradiance;
  #elif defined(SKY_LIGHT)
  return diffuse * skyIrradiance;
  #endif // defined(SUN_LIGHT) && defined(SKY_LIGHT)
}

#endif // defined(SUN_LIGHT) || defined(SKY_LIGHT)`

/**
 * Compile-time active Three r184 MeshPhysicalMaterial path from
 * Atmosphere-Vanilla.tsx. The BRDF equations and fixed Story values are copied
 * from lights_physical_fragment / lights_physical_pars_fragment; only the
 * GBuffer normal/view-vector and atmosphere texture carriers differ.
 */
const SOURCE_VANILLA_PHYSICAL_IRRADIANCE = `#if defined(SUN_LIGHT) || defined(SKY_LIGHT)

uniform sampler2D dfgLUT;
uniform vec3 sourceLightPositionECEF;
uniform vec3 sourceSkyProbeNormalECEF;
vec3 sourcePhysicalGeometryNormal;
vec3 sourcePhysicalGeometryViewDirection;

float sourcePhysicalPow2(const in float x) { return x * x; }

vec3 sourcePhysicalFSchlick(
  const in vec3 f0,
  const in float f90,
  const in float dotVH
) {
  float fresnel = exp2((-5.55473 * dotVH - 6.98316) * dotVH);
  return f0 * (1.0 - fresnel) + (f90 * fresnel);
}

vec3 sourcePhysicalBRDFLambert(const in vec3 diffuseColor) {
  return RECIPROCAL_PI * diffuseColor;
}

float sourcePhysicalVGGXSmithCorrelated(
  const in float alpha,
  const in float dotNL,
  const in float dotNV
) {
  float a2 = sourcePhysicalPow2(alpha);
  float gv = dotNL * sqrt(a2 + (1.0 - a2) * sourcePhysicalPow2(dotNV));
  float gl = dotNV * sqrt(a2 + (1.0 - a2) * sourcePhysicalPow2(dotNL));
  return 0.5 / max(gv + gl, 1e-6);
}

float sourcePhysicalDGGX(const in float alpha, const in float dotNH) {
  float a2 = sourcePhysicalPow2(alpha);
  float denom = sourcePhysicalPow2(dotNH) * (a2 - 1.0) + 1.0;
  return RECIPROCAL_PI * a2 / sourcePhysicalPow2(denom);
}

vec3 sourcePhysicalBRDFGGX(
  const in vec3 lightDir,
  const in vec3 viewDir,
  const in vec3 normal,
  const in vec3 f0,
  const in float f90,
  const in float roughness
) {
  float alpha = sourcePhysicalPow2(roughness);
  vec3 halfDir = normalize(lightDir + viewDir);
  float dotNL = saturate(dot(normal, lightDir));
  float dotNV = saturate(dot(normal, viewDir));
  float dotNH = saturate(dot(normal, halfDir));
  float dotVH = saturate(dot(viewDir, halfDir));
  vec3 F = sourcePhysicalFSchlick(f0, f90, dotVH);
  float V = sourcePhysicalVGGXSmithCorrelated(alpha, dotNL, dotNV);
  float D = sourcePhysicalDGGX(alpha, dotNH);
  return F * (V * D);
}

vec3 sourcePhysicalBRDFGGXMultiscatter(
  const in vec3 lightDir,
  const in vec3 viewDir,
  const in vec3 normal,
  const in vec3 f0,
  const in float f90,
  const in float roughness
) {
  vec3 singleScatter = sourcePhysicalBRDFGGX(
    lightDir,
    viewDir,
    normal,
    f0,
    f90,
    roughness
  );
  float dotNL = saturate(dot(normal, lightDir));
  float dotNV = saturate(dot(normal, viewDir));
  vec2 dfgV = texture(dfgLUT, vec2(roughness, dotNV)).rg;
  vec2 dfgL = texture(dfgLUT, vec2(roughness, dotNL)).rg;
  vec3 FssEssV = f0 * dfgV.x + f90 * dfgV.y;
  vec3 FssEssL = f0 * dfgL.x + f90 * dfgL.y;
  float EssV = dfgV.x + dfgV.y;
  float EssL = dfgL.x + dfgL.y;
  float EmsV = 1.0 - EssV;
  float EmsL = 1.0 - EssL;
  vec3 Favg = f0 + (1.0 - f0) * 0.047619;
  vec3 Fms = FssEssV * FssEssL * Favg /
    (1.0 - EmsV * EmsL * Favg + 1e-6);
  float compensationFactor = EmsV * EmsL;
  vec3 multiScatter = Fms * compensationFactor;
  return singleScatter + multiScatter;
}

vec3 sourcePhysicalSunColor() {
  float r = length(sourceLightPositionECEF);
  float muS = dot(sourceLightPositionECEF, sunDirection) / r;
  return ATMOSPHERE.solar_irradiance * GetTransmittanceToSun(
    ATMOSPHERE,
    transmittance_texture,
    r,
    muS
  ) * SUN_SPECTRAL_RADIANCE_TO_LUMINANCE;
}

vec3 sourcePhysicalSkyIrradiance(const in vec3 normal) {
  float r = length(sourceLightPositionECEF);
  float muS = dot(sourceLightPositionECEF, sunDirection) / r;
  vec3 irradiance = GetIrradiance(
    ATMOSPHERE,
    irradiance_texture,
    r,
    muS
  ) * SKY_SPECTRAL_RADIANCE_TO_LUMINANCE;
  return irradiance *
    (1.0 + dot(normal, sourceSkyProbeNormalECEF)) * 0.5;
}

vec3 getSunSkyIrradiance(
  const vec3 positionECEF,
  const vec3 normal,
  const vec3 inputColor,
  const float sunTransmittance
) {
  vec3 geometryNormal = normalize(sourcePhysicalGeometryNormal);
  vec3 geometryViewDir = normalize(sourcePhysicalGeometryViewDirection);
  vec3 dxy = max(abs(dFdx(geometryNormal)), abs(dFdy(geometryNormal)));
  float geometryRoughness = max(max(dxy.x, dxy.y), dxy.z);

  float roughness = min(max(0.5, 0.0525) + geometryRoughness, 1.0);
  float clearcoatRoughness = min(max(0.1, 0.0525) + geometryRoughness, 1.0);
  const float ior = 1.45;
  vec3 specularColor = vec3(sourcePhysicalPow2((ior - 1.0) / (ior + 1.0)));
  const float specularF90 = 1.0;
  const float clearcoat = 1.0;
  const vec3 clearcoatF0 = vec3(0.04);
  const float clearcoatF90 = 1.0;
  vec3 diffuseContribution = inputColor;

  vec3 directDiffuse = vec3(0.0);
  vec3 directSpecular = vec3(0.0);
  vec3 indirectDiffuse = vec3(0.0);
  vec3 clearcoatSpecularDirect = vec3(0.0);

  #ifdef SUN_LIGHT
  vec3 sunIrradiance = saturate(dot(geometryNormal, sunDirection)) *
    sourcePhysicalSunColor();

  #ifdef HAS_SHADOW
  sunIrradiance *= sunTransmittance;
  #endif // HAS_SHADOW

  directDiffuse += sunIrradiance * sourcePhysicalBRDFLambert(diffuseContribution);
  directSpecular += sunIrradiance * sourcePhysicalBRDFGGXMultiscatter(
    sunDirection,
    geometryViewDir,
    geometryNormal,
    specularColor,
    specularF90,
    roughness
  );
  clearcoatSpecularDirect += sunIrradiance * sourcePhysicalBRDFGGX(
    sunDirection,
    geometryViewDir,
    geometryNormal,
    clearcoatF0,
    clearcoatF90,
    clearcoatRoughness
  );
  #endif // SUN_LIGHT

  #ifdef SKY_LIGHT
  indirectDiffuse += sourcePhysicalSkyIrradiance(geometryNormal) *
    sourcePhysicalBRDFLambert(diffuseContribution);
  #endif // SKY_LIGHT

  vec3 outgoingLight = directDiffuse + indirectDiffuse + directSpecular;
  float dotNVcc = saturate(dot(geometryNormal, geometryViewDir));
  vec3 Fcc = sourcePhysicalFSchlick(clearcoatF0, clearcoatF90, dotNVcc);
  outgoingLight = outgoingLight * (1.0 - clearcoat * Fcc) +
    clearcoatSpecularDirect * clearcoat;
  return outgoingLight;
}

#endif // defined(SUN_LIGHT) || defined(SKY_LIGHT)`

// This is sky.vert's getCameraRay/main copied verbatim at the algorithm level.
// Only the carrier vertex position is replaced by Cesium's viewport UV because
// createViewportQuadCommand owns the vertex shader.
const CESIUM_SKY_MAIN = `
void sourceSkyGetCameraRay(out vec3 origin, out vec3 direction) {
  vec3 position = vec3(v_textureCoordinates * 2.0 - 1.0, 1.0);
  bool isPerspective = inverseProjectionMatrix[2][3] != 0.0;

  if (isPerspective) {
    vec4 viewPosition = inverseProjectionMatrix * vec4(position, 1.0);
    vec4 worldDirection = inverseViewMatrix * vec4(viewPosition.xyz, 0.0);
    origin = cameraPosition;
    direction = worldDirection.xyz;
  } else {
    vec4 nearPoint = inverseProjectionMatrix * vec4(position.xy, -1.0, 1.0);
    vec4 farPoint = inverseProjectionMatrix * vec4(position.xy, -0.9, 1.0);
    nearPoint /= nearPoint.w;
    farPoint /= farPoint.w;
    vec4 worldDirection = inverseViewMatrix * vec4(farPoint.xyz - nearPoint.xyz, 0.0);
    vec3 worldOrigin = cameraPosition + (inverseViewMatrix * vec4(nearPoint.xyz, 0.0)).xyz;
    direction = worldDirection.xyz;
    origin = worldOrigin;
  }
}

void main() {
  vUv = v_textureCoordinates;
  vec3 direction, origin;
  sourceSkyGetCameraRay(origin, direction);
  vec3 cameraPositionECEF = (worldToECEFMatrix * vec4(origin, 1.0)).xyz;
  vCameraPosition = (cameraPositionECEF + altitudeCorrection) * METER_TO_LENGTH_UNIT;
  vRayDirection = (worldToECEFMatrix * vec4(direction, 0.0)).xyz;
  sourceSkyMain();
}
`

// RenderCubeTexture uses the conventional WebGL cubemap cameras. These six
// direction mappings are the same camera rays expressed without introducing
// another renderer or context.
const CESIUM_SKY_CUBEMAP_MAIN = `
uniform int cubeFaceIndex;
uniform vec3 cubeCameraPosition;
uniform vec3 altitudeCorrection;

vec3 sourceCubeCameraRay(const vec2 uv) {
  vec2 p = uv * 2.0 - 1.0;
  if (cubeFaceIndex == 0) return vec3( 1.0, -p.y, -p.x);
  if (cubeFaceIndex == 1) return vec3(-1.0, -p.y,  p.x);
  if (cubeFaceIndex == 2) return vec3( p.x,  1.0,  p.y);
  if (cubeFaceIndex == 3) return vec3( p.x, -1.0, -p.y);
  if (cubeFaceIndex == 4) return vec3( p.x, -p.y,  1.0);
  return vec3(-p.x, -p.y, -1.0);
}

void main() {
  vUv = v_textureCoordinates;
  vCameraPosition = (cubeCameraPosition + altitudeCorrection) * METER_TO_LENGTH_UNIT;
  vRayDirection = sourceCubeCameraRay(v_textureCoordinates);
  sourceSkyMain();
}
`

/** 组装来源 AerialPerspectiveEffect，适配 Cesium 的相机与纹理输入。 */
export function createSourceAerialPerspectiveShader(options: {
  /** 仅大气 3D Tiles 案例使用有限线段散射和高精度的地平线查表坐标。 */
  stabilizeHorizon?: boolean
  /** Selected source profiles keep mainSupport in its actual vertex stage. */
  sourceVertexStage?: boolean
  /** Final Cloud Tiles Effect group; absent for every other source profile. */
  screenOutput?: 'aerial' | 'clouds-aerial'
  combinedScattering?: boolean
  sceneDistance?: boolean
  /** Keep source readDepthValue/reverseLogDepth for ordinary full-camera depth. */
  projectedSceneDepth?: boolean
  perspectiveCamera?: boolean
  hasNormals: boolean
  /** NormalPass supplies RGB; only GeometryPass supplies oct XY. */
  octEncodedNormal?: boolean
  lightingMask: boolean
  debugShowLightingMask: boolean
  overlay: boolean
  shadow: boolean
  shadowCascadeCount: number
  shadowSampleCount: number
  shadowLength: boolean
  surfaceShadow?: boolean
  /** CPU-composed eye-to-shadow matrix; never round-trip a metre-scale receiver through float ECEF. */
  surfaceShadowEyeSpace?: boolean
  vanillaPhysicalMaterial?: boolean
  sunLight: boolean
  skyLight: boolean
  transmittance: boolean
  inscatter: boolean
  sky: boolean
  sun: boolean
  moon: boolean
  ground: boolean
  correctGeometricError: boolean
}): string {
  const defines = [
    options.combinedScattering ? '#define COMBINED_SCATTERING_TEXTURES 1' : '',
    '#define DEPTH_PACKING 0',
    options.perspectiveCamera !== false ? '#define PERSPECTIVE_CAMERA 1' : '',
    '#define TRANSMITTANCE_TEXTURE_WIDTH 256',
    '#define TRANSMITTANCE_TEXTURE_HEIGHT 64',
    '#define SCATTERING_TEXTURE_R_SIZE 32',
    '#define SCATTERING_TEXTURE_MU_SIZE 128',
    '#define SCATTERING_TEXTURE_MU_S_SIZE 32',
    '#define SCATTERING_TEXTURE_NU_SIZE 8',
    '#define IRRADIANCE_TEXTURE_WIDTH 64',
    '#define IRRADIANCE_TEXTURE_HEIGHT 16',
    '#define METER_TO_LENGTH_UNIT 0.0010000',
    '#define HAS_HIGHER_ORDER_SCATTERING_TEXTURE 1',
    options.hasNormals ? '#define HAS_NORMALS 1' : '',
    options.hasNormals && options.octEncodedNormal !== false ? '#define OCT_ENCODED_NORMAL 1' : '',
    options.lightingMask ? '#define HAS_LIGHTING_MASK 1\n#define LIGHTING_MASK_CHANNEL r' : '',
    options.debugShowLightingMask ? '#define DEBUG_SHOW_LIGHTING_MASK 1' : '',
    options.overlay ? '#define HAS_OVERLAY 1' : '',
    options.shadow ? '#define HAS_SHADOW 1' : '',
    options.shadow ? `#define SHADOW_CASCADE_COUNT ${options.shadowCascadeCount}` : '',
    options.shadow ? `#define SHADOW_SAMPLE_COUNT ${options.shadowSampleCount}` : '',
    options.shadowLength ? '#define HAS_SHADOW_LENGTH 1' : '',
    options.surfaceShadow ? '#define HAS_SURFACE_SHADOW 1' : '',
    options.sunLight ? '#define SUN_LIGHT 1' : '',
    options.skyLight ? '#define SKY_LIGHT 1' : '',
    options.transmittance ? '#define TRANSMITTANCE 1' : '',
    options.inscatter ? '#define INSCATTER 1' : '',
    options.sky ? '#define SKY 1' : '',
    options.sun ? '#define SUN 1' : '',
    options.moon ? '#define MOON 1' : '',
    options.ground ? '#define GROUND 1' : '',
    options.correctGeometricError ? '#define CORRECT_GEOMETRIC_ERROR 1' : ''
  ]
    .filter(Boolean)
    .join('\n')

  let source = assembleSourceShader({
    entry: 'atmosphere/shaders/aerialPerspectiveEffect.frag',
    prefix: `${defines}\n${CESIUM_POSTPROCESS_INTERFACE}\n${
      options.surfaceShadow ? SOURCE_THREE_DIRECTIONAL_SHADOW_FRAGMENT : ''
    }`,
    unroll: true
  })
  source = replaceExactlyOnce(source, AERIAL_VARYINGS,
    options.sourceVertexStage ? AERIAL_INTERPOLATED_INPUTS : AERIAL_GLOBALS, 'aerial varyings')
  if (options.stabilizeHorizon && (options.inscatter || options.transmittance)) {
    const precompute = createSourceShaderLibrary().get('atmosphere/shaders/bruneton/precompute.glsl')
    source = stabilizeAerialHorizon(source, precompute)
  }
  if (options.vanillaPhysicalMaterial) {
    source = replaceExactlyOnce(
      source,
      SOURCE_LAMBERT_IRRADIANCE,
      SOURCE_VANILLA_PHYSICAL_IRRADIANCE,
      'Atmosphere Vanilla MeshPhysicalMaterial'
    )
    source = replaceExactlyOnce(
      source,
      '  vec3 worldPosition = (inverseViewMatrix * vec4(viewPosition, 1.0)).xyz;',
      `  vec3 worldPosition = (inverseViewMatrix * vec4(viewPosition, 1.0)).xyz;
  sourcePhysicalGeometryViewDirection = normalize((
    worldToECEFMatrix * inverseViewMatrix * vec4(-viewPosition, 0.0)
  ).xyz);`,
      'Atmosphere Vanilla physical view direction carrier'
    )
    source = replaceExactlyOnce(
      source,
      `  #ifdef CORRECT_GEOMETRIC_ERROR
  correctGeometricError(positionECEF, normalECEF);`,
      `  sourcePhysicalGeometryNormal = normalECEF;

  #ifdef CORRECT_GEOMETRIC_ERROR
  correctGeometricError(positionECEF, normalECEF);`,
      'Atmosphere Vanilla physical normal carrier'
    )
  }
  if (options.sceneDistance) {
    source = replaceExactlyOnce(source, 'void mainImage(', `${CESIUM_DISTANCE_POSITION}\nvoid mainImage(`, 'aerial PVS position helper')
    source = replaceExactlyOnce(source,
      'float depth = readDepthValue(depthBuffer, uv);\n  if (depth >= 1.0 - 1e-8)',
      'float eyeDistance = texture(distanceBuffer, uv).r;\n  if (eyeDistance <= 0.0)',
      'aerial PVS coverage')
    source = replaceExactlyOnce(source, '  depth = reverseLogDepth(depth, cameraNear, cameraFar);', '', 'aerial PVS depth format')
    source = replaceExactlyOnce(source,
      `vec3 viewPosition = screenToView(
    uv,
    depth,
    getViewZ(depth),
    projectionMatrix,
    inverseProjectionMatrix
  );`,
      'vec3 viewPosition = sourceViewPositionFromDistance(uv, eyeDistance);',
      'aerial PVS view position')
  } else if (!options.projectedSceneDepth) {
    source = replaceExactlyOnce(
      source,
      'readDepthValue(depthBuffer, uv)',
      'sourceReadCesiumDepth(depthBuffer, uv)',
      'aerial Cesium depth read'
    )
  }
  if (options.shadow) {
    source = replaceExactlyOnce(
      source,
      'uniform sampler2DArray shadowBuffer;',
      `uniform sampler3D shadowBuffer;
vec4 sourceSampleAerialShadow(const vec2 uv, const float layer) {
  return texture(
    shadowBuffer,
    vec3(uv, (layer + 0.5) / float(SHADOW_CASCADE_COUNT))
  );
}`,
      'aerial Cesium shadow array interface'
    )
    source = replaceExactlyOnce(
      source,
      'texture(shadowBuffer, vec3(uv, float(cascadeIndex)))',
      'sourceSampleAerialShadow(uv, float(cascadeIndex))',
      'aerial Cesium shadow sampling'
    )
    source = replaceExactlyOnce(
      source,
      'vec2 shadowSize = vec2(textureSize(shadowBuffer, 0));',
      'vec2 shadowSize = vec2(textureSize(shadowBuffer, 0).xy);',
      'aerial Cesium shadow texture size'
    )
  }
  if (options.surfaceShadow) {
    const shadowQuery = options.surfaceShadowEyeSpace
      ? `sourceGetDirectionalShadow(viewPosition, ${options.hasNormals ? 'viewNormal' : 'vec3(0.0)'})`
      : 'sourceGetDirectionalShadow(worldPosition, worldNormal)'
    source = replaceExactlyOnce(
      source,
      `#ifdef HAS_SHADOW
  sunIrradiance *= sunTransmittance;
  #endif // HAS_SHADOW`,
      `#if defined(HAS_SHADOW) || defined(HAS_SURFACE_SHADOW)
  sunIrradiance *= sunTransmittance;
  #endif // defined(HAS_SHADOW) || defined(HAS_SURFACE_SHADOW)`,
      'aerial three r184 surface shadow irradiance'
    )
    source = replaceExactlyOnce(
      source,
      `#else // HAS_SHADOW
  float sunTransmittance = 1.0;
  #endif // HAS_SHADOW`,
      `#else // HAS_SHADOW
  #ifdef HAS_SURFACE_SHADOW
  float sunTransmittance = ${shadowQuery};
  #else // HAS_SURFACE_SHADOW
  float sunTransmittance = 1.0;
  #endif // HAS_SURFACE_SHADOW
  #endif // HAS_SHADOW`,
      'aerial three r184 surface shadow query'
    )
  }
  const main = options.sourceVertexStage ? AERIAL_INTERPOLATED_MAIN : CESIUM_AERIAL_MAIN
  return `${source}\n${options.screenOutput == null ? main : createSourceCloudTilesScreenMain(main, options.screenOutput)}`
}

/**
 * Assemble the pinned SkyMaterial fragment shader. The Bruneton runtime, sky,
 * sun, moon and ground branches remain the source implementation; this
 * function only maps SkyMaterial's fullscreen vertex contract onto Cesium's
 * viewport quad contract.
 */
export function createSourceSkyShader(options: {
  combinedScattering?: boolean
  perspectiveCamera?: boolean
  sun: boolean
  moon: boolean
  ground: boolean
  groundAlbedo: boolean
  shadowLength: boolean
}): string {
  const defines = [
    options.combinedScattering ? '#define COMBINED_SCATTERING_TEXTURES 1' : '',
    options.perspectiveCamera !== false ? '#define PERSPECTIVE_CAMERA 1' : '',
    '#define TRANSMITTANCE_TEXTURE_WIDTH 256',
    '#define TRANSMITTANCE_TEXTURE_HEIGHT 64',
    '#define SCATTERING_TEXTURE_R_SIZE 32',
    '#define SCATTERING_TEXTURE_MU_SIZE 128',
    '#define SCATTERING_TEXTURE_MU_S_SIZE 32',
    '#define SCATTERING_TEXTURE_NU_SIZE 8',
    '#define IRRADIANCE_TEXTURE_WIDTH 64',
    '#define IRRADIANCE_TEXTURE_HEIGHT 16',
    '#define METER_TO_LENGTH_UNIT 0.0010000',
    '#define HAS_HIGHER_ORDER_SCATTERING_TEXTURE 1',
    options.sun ? '#define SUN 1' : '',
    options.moon ? '#define MOON 1' : '',
    options.ground ? '#define GROUND 1' : '',
    options.groundAlbedo ? '#define GROUND_ALBEDO 1' : '',
    options.shadowLength ? '#define HAS_SHADOW_LENGTH 1' : ''
  ]
    .filter(Boolean)
    .join('\n')

  let source = assembleSourceShader({
    entry: 'atmosphere/shaders/sky.frag',
    prefix: `${defines}\n#define PI 3.141592653589793\nprecision highp sampler3D;\n${CESIUM_SKY_VERTEX_UNIFORMS}`,
    unroll: true
  })
  source = replaceExactlyOnce(source, SKY_VARYINGS, SKY_GLOBALS, 'sky varyings')
  source = replaceExactlyOnce(
    source,
    'layout(location = 0) out vec4 outputColor;',
    '',
    'sky output declaration'
  )
  source = source.replace(/^[ \t]*#include <mrt_(?:layout|output)>[ \t]*$/gmu, '')
  source = replaceExactlyOnce(source, 'void main() {', 'void sourceSkyMain() {', 'sky main')
  source = source.replace(/\boutputColor\b/gu, 'out_FragColor')
  return `${source}\n${CESIUM_SKY_MAIN}`
}

/** Exact SkyMaterial fragment rendered through RenderCubeTexture's six rays. */
export function createSourceSkyCubemapShader(
  options: { sun?: boolean; moon?: boolean; combinedScattering?: boolean } = {}
): string {
  const defines = [
    options.combinedScattering ? '#define COMBINED_SCATTERING_TEXTURES 1' : '',
    '#define PERSPECTIVE_CAMERA 1',
    options.sun !== false ? '#define SUN 1' : '',
    options.moon !== false ? '#define MOON 1' : '',
    '#define GROUND 1',
    '#define TRANSMITTANCE_TEXTURE_WIDTH 256',
    '#define TRANSMITTANCE_TEXTURE_HEIGHT 64',
    '#define SCATTERING_TEXTURE_R_SIZE 32',
    '#define SCATTERING_TEXTURE_MU_SIZE 128',
    '#define SCATTERING_TEXTURE_MU_S_SIZE 32',
    '#define SCATTERING_TEXTURE_NU_SIZE 8',
    '#define IRRADIANCE_TEXTURE_WIDTH 64',
    '#define IRRADIANCE_TEXTURE_HEIGHT 16',
    '#define METER_TO_LENGTH_UNIT 0.0010000',
    '#define HAS_HIGHER_ORDER_SCATTERING_TEXTURE 1',
    '#define PI 3.141592653589793'
  ].filter(Boolean).join('\n')
  let source = assembleSourceShader({
    entry: 'atmosphere/shaders/sky.frag',
    prefix: `${defines}\nprecision highp sampler3D;`,
    unroll: true
  })
  source = replaceExactlyOnce(source, SKY_VARYINGS, SKY_GLOBALS, 'sky cubemap varyings')
  source = replaceExactlyOnce(
    source,
    'layout(location = 0) out vec4 outputColor;',
    '',
    'sky cubemap output declaration'
  )
  source = source.replace(/^[ \t]*#include <mrt_(?:layout|output)>[ \t]*$/gmu, '')
  source = replaceExactlyOnce(
    source,
    'void main() {',
    'void sourceSkyMain() {',
    'sky cubemap main'
  )
  source = source.replace(/\boutputColor\b/gu, 'out_FragColor')
  return `${source}\n${CESIUM_SKY_CUBEMAP_MAIN}`
}
