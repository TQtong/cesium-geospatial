import { SOURCE_THREE_CUBE_UV_CHUNK } from './SourceThreePmremShaders'

/**
 * Active shader path of three@0.184.0 MeshPhysicalMaterial for the pinned
 * Sky-EnvironmentMap story. The Story has no direct lights or material maps;
 * its exact enabled inputs are color=.4, metalness=0, roughness=1,
 * clearcoat=.5, clearcoatRoughness=0 and scene.environment.
 */
export const SOURCE_THREE_PHYSICAL_VERTEX_SHADER = `
precision highp float;

in vec3 position;
in vec3 normal;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat3 normalMatrix;
out vec3 vViewPosition;
out vec3 vNormal;

void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewPosition = -mvPosition.xyz;
  vNormal = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mvPosition;
}
`

export function createSourceThreePhysicalFragmentShader(): string {
  return `
precision highp float;

#define PI 3.141592653589793
#define RECIPROCAL_PI 0.3183098861837907
#define EPSILON 1e-6
#define saturate(a) clamp(a, 0.0, 1.0)
#define CUBEUV_TEXEL_WIDTH ${1 / 336}
#define CUBEUV_TEXEL_HEIGHT ${1 / 256}
#define CUBEUV_MAX_MIP 6.0

in vec3 vViewPosition;
in vec3 vNormal;
uniform sampler2D envMap;
uniform sampler2D dfgLUT;
uniform mat4 viewMatrix;
uniform mat3 envMapRotation;
uniform float envMapIntensity;

${SOURCE_THREE_CUBE_UV_CHUNK}

float pow2(const in float x) { return x * x; }
vec3 pow2(const in vec3 x) { return x * x; }
float pow4(const in float x) { float x2 = x * x; return x2 * x2; }

vec3 inverseTransformDirection(in vec3 dir, in mat4 matrix) {
  return normalize((vec4(dir, 0.0) * matrix).xyz);
}

vec3 F_Schlick(const in vec3 f0, const in float f90, const in float dotVH) {
  float fresnel = exp2((-5.55473 * dotVH - 6.98316) * dotVH);
  return f0 * (1.0 - fresnel) + (f90 * fresnel);
}

vec3 getIBLIrradiance(const in vec3 normal) {
  vec3 worldNormal = inverseTransformDirection(normal, viewMatrix);
  vec4 envMapColor = textureCubeUV(envMap, envMapRotation * worldNormal, 1.0);
  return PI * envMapColor.rgb * envMapIntensity;
}

vec3 getIBLRadiance(const in vec3 viewDir, const in vec3 normal, const in float roughness) {
  vec3 reflectVec = reflect(-viewDir, normal);
  reflectVec = normalize(mix(reflectVec, normal, pow4(roughness)));
  reflectVec = inverseTransformDirection(reflectVec, viewMatrix);
  vec4 envMapColor = textureCubeUV(envMap, envMapRotation * reflectVec, roughness);
  return envMapColor.rgb * envMapIntensity;
}

vec3 EnvironmentBRDF(
  const in vec3 normal,
  const in vec3 viewDir,
  const in vec3 specularColor,
  const in float specularF90,
  const in float roughness
) {
  float dotNV = saturate(dot(normal, viewDir));
  vec2 fab = texture(dfgLUT, vec2(roughness, dotNV)).rg;
  return specularColor * fab.x + specularF90 * fab.y;
}

void computeMultiscattering(
  const in vec3 normal,
  const in vec3 viewDir,
  const in vec3 specularColor,
  const in float specularF90,
  const in float roughness,
  inout vec3 singleScatter,
  inout vec3 multiScatter
) {
  float dotNV = saturate(dot(normal, viewDir));
  vec2 fab = texture(dfgLUT, vec2(roughness, dotNV)).rg;
  vec3 Fr = specularColor;
  vec3 FssEss = Fr * fab.x + specularF90 * fab.y;
  float Ess = fab.x + fab.y;
  float Ems = 1.0 - Ess;
  vec3 Favg = Fr + (1.0 - Fr) * 0.047619;
  vec3 Fms = FssEss * Favg / (1.0 - Ems * Favg);
  singleScatter += FssEss;
  multiScatter += Fms * Ems;
}

void main() {
  vec3 geometryViewDir = normalize(vViewPosition);
  vec3 geometryNormal = normalize(vNormal);
  vec3 geometryClearcoatNormal = geometryNormal;

  vec3 dxy = max(abs(dFdx(geometryNormal)), abs(dFdy(geometryNormal)));
  float geometryRoughness = max(max(dxy.x, dxy.y), dxy.z);
  float materialRoughness = min(max(1.0, 0.0525) + geometryRoughness, 1.0);
  float clearcoatRoughness = min(max(0.0, 0.0525) + geometryRoughness, 1.0);

  const vec3 diffuseColor = vec3(0.4);
  const float metalness = 0.0;
  const float clearcoat = 0.5;
  const vec3 dielectricSpecular = vec3(0.04);
  const float specularF90 = 1.0;

  vec3 iblIrradiance = getIBLIrradiance(geometryNormal);
  vec3 radiance = getIBLRadiance(geometryViewDir, geometryNormal, materialRoughness);
  vec3 clearcoatRadiance = getIBLRadiance(
    geometryViewDir,
    geometryClearcoatNormal,
    clearcoatRoughness
  );

  vec3 singleScatteringDielectric = vec3(0.0);
  vec3 multiScatteringDielectric = vec3(0.0);
  vec3 singleScatteringMetallic = vec3(0.0);
  vec3 multiScatteringMetallic = vec3(0.0);
  computeMultiscattering(
    geometryNormal,
    geometryViewDir,
    dielectricSpecular,
    specularF90,
    materialRoughness,
    singleScatteringDielectric,
    multiScatteringDielectric
  );
  computeMultiscattering(
    geometryNormal,
    geometryViewDir,
    diffuseColor,
    specularF90,
    materialRoughness,
    singleScatteringMetallic,
    multiScatteringMetallic
  );

  vec3 singleScattering = mix(
    singleScatteringDielectric,
    singleScatteringMetallic,
    metalness
  );
  vec3 multiScattering = mix(
    multiScatteringDielectric,
    multiScatteringMetallic,
    metalness
  );
  vec3 totalScatteringDielectric =
    singleScatteringDielectric + multiScatteringDielectric;
  vec3 diffuseContribution = diffuseColor * (1.0 - metalness);
  vec3 diffuse = diffuseContribution * (
    1.0 - max(
      max(totalScatteringDielectric.r, totalScatteringDielectric.g),
      totalScatteringDielectric.b
    )
  );
  vec3 cosineWeightedIrradiance = iblIrradiance * RECIPROCAL_PI;
  vec3 indirectSpecular = radiance * singleScattering;
  indirectSpecular += multiScattering * cosineWeightedIrradiance;
  vec3 indirectDiffuse = diffuse * cosineWeightedIrradiance;

  vec3 outgoingLight = indirectDiffuse + indirectSpecular;
  vec3 clearcoatSpecularIndirect = clearcoatRadiance * EnvironmentBRDF(
    geometryClearcoatNormal,
    geometryViewDir,
    vec3(0.04),
    1.0,
    clearcoatRoughness
  );
  float dotNVcc = saturate(dot(geometryClearcoatNormal, geometryViewDir));
  vec3 Fcc = F_Schlick(vec3(0.04), 1.0, dotNVcc);
  outgoingLight = outgoingLight * (1.0 - clearcoat * Fcc)
    + clearcoatSpecularIndirect * clearcoat;

  out_FragColor = vec4(outgoingLight, 1.0);
}
`
}

/** Exact active-path composite for SkyMaterial depthTest plus the torus draw. */
export const SOURCE_SKY_TORUS_COMPOSITE_SHADER = `
precision highp float;
uniform sampler2D skyBuffer;
uniform sampler2D torusBuffer;
in vec2 v_textureCoordinates;
void main() {
  vec4 sky = texture(skyBuffer, v_textureCoordinates);
  vec4 torus = texture(torusBuffer, v_textureCoordinates);
  out_FragColor = vec4(mix(sky.rgb, torus.rgb, torus.a), 1.0);
}
`
