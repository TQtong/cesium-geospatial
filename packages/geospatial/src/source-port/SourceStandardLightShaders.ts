import common from '../vendor/three-r184/common.glsl?raw'
import physical from '../vendor/three-r184/lights_physical_pars_fragment.glsl?raw'
import packing from '../vendor/three-geospatial/core/shaders/packing.glsl?raw'
import { SOURCE_LIGHT_PROBE_IRRADIANCE } from './SourceLambertLightShader'
import { SOURCE_THREE_DIRECTIONAL_SHADOW_FRAGMENT } from './SourceThreeShadowShaders'
import { SOURCE_THREE_CUBE_UV_CHUNK } from './SourceThreePmremShaders'

/** Original r184 chunks; only GLSL 300 texture spelling is adapted. */
export const SOURCE_STANDARD_BRDF = /* glsl */ `
#define HIGH_PRECISION
#define NUM_RECT_AREA_LIGHTS 0
#define texture2D texture
${common}
${physical}
`

/** The active non-IOR lights_physical_fragment initialization, with PVS inputs. */
export const SOURCE_STANDARD_MATERIAL_INPUT = /* glsl */ `
PhysicalMaterial sourceStandardMaterial(vec4 diffuseColor, vec4 normalData, vec4 sourceMaterialData) {
  float metalnessFactor = normalData.b;
  float roughnessFactor = normalData.a;
  // Calculated in the original geometry draw, before normal-map perturbation.
  float geometryRoughness = sourceMaterialData.r;
  PhysicalMaterial material;
  material.diffuseColor = diffuseColor.rgb;
  material.diffuseContribution = diffuseColor.rgb * ( 1.0 - metalnessFactor );
  material.metalness = metalnessFactor;
  material.roughness = max( roughnessFactor, 0.0525 );
  material.roughness += geometryRoughness;
  material.roughness = min( material.roughness, 1.0 );
  material.specularColor = vec3( 0.04 );
  material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );
  material.specularF90 = 1.0;
  return material;
}
`

/** Same eye-distance representation used by the Cesium Aerial adapter. */
export const SOURCE_STANDARD_VIEW_POSITION = /* glsl */ `
vec3 sourceStandardViewPosition(vec2 uv, float eyeDistance) {
  vec4 nearPoint = inverseProjectionMatrix * vec4(uv * 2.0 - 1.0, -1.0, 1.0);
  vec3 ray = nearPoint.xyz / nearPoint.w;
  if (sourcePerspectiveCamera) return normalize(ray) * eyeDistance;
  return vec3(ray.xy, -sqrt(max(0.0, eyeDistance * eyeDistance - dot(ray.xy, ray.xy))));
}
`

export const SOURCE_STANDARD_LIGHT_SHADER = /* glsl */ `
precision highp float;
uniform sampler2D inputBuffer;
uniform sampler2D normalBuffer;
uniform sampler2D distanceBuffer;
uniform sampler2D sourceMaterialBuffer;
uniform mat4 inverseProjectionMatrix;
uniform mat4 viewMatrix;
uniform bool sourcePerspectiveCamera;
uniform vec3 sunDirection;
uniform vec3 sourceSunLightColor;
uniform vec3 sourceSkyLightCoefficients[9];
uniform float sourceSunLightEnabled;
uniform float sourceSkyLightEnabled;
in vec2 v_textureCoordinates;
${SOURCE_STANDARD_BRDF}
${packing}
${SOURCE_STANDARD_MATERIAL_INPUT}
${SOURCE_STANDARD_VIEW_POSITION}
${SOURCE_LIGHT_PROBE_IRRADIANCE}
${SOURCE_THREE_DIRECTIONAL_SHADOW_FRAGMENT}
void main() {
  vec2 uv = v_textureCoordinates;
  vec4 baseColor = texture(inputBuffer, uv);
  float eyeDistance = texture(distanceBuffer, uv).r;
  vec4 sourceMaterialData = texture(sourceMaterialBuffer, uv);
  // The glTF unlit branch remains unlit, even with scene Sun/Sky lights.
  if (eyeDistance <= 0.0 || sourceMaterialData.b < 0.5) {
    out_FragColor = baseColor;
    return;
  }
  vec4 normalData = texture(normalBuffer, uv);
  vec3 geometryNormal = unpackVec2ToNormal(normalData.xy);
  vec3 geometryPosition = sourceStandardViewPosition(uv, eyeDistance);
  vec3 geometryViewDir = sourcePerspectiveCamera ? normalize(-geometryPosition) : vec3(0.0, 0.0, 1.0);
  vec3 worldNormal = inverseTransformDirection(geometryNormal, viewMatrix);
  PhysicalMaterial material = sourceStandardMaterial(baseColor, normalData, sourceMaterialData);
  ReflectedLight reflectedLight = ReflectedLight(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
  IncidentLight directLight;
  directLight.direction = transformDirection(sunDirection, viewMatrix);
  directLight.color = sourceSunLightColor * sourceSunLightEnabled;
  // The source normal bias was applied per vertex, before interpolation.
  // GBA carries that eye-space point; never offset with the shading normal.
  // The affine eye-to-shadow transform commutes with perspective interpolation.
  directLight.color *= sourceGetShadow(sourceDirectionalShadowMatrix * vec4(texture(distanceBuffer, uv).gba, 1.0));
  directLight.visible = true;
  vec3 irradiance = shGetIrradianceAt(worldNormal, sourceSkyLightCoefficients) * sourceSkyLightEnabled;
  if (sourceMaterialData.b > 1.5) {
    // r184 RE_Direct_Lambert / RE_IndirectDiffuse_Lambert, source ground only.
    float dotNL = saturate(dot(geometryNormal, directLight.direction));
    reflectedLight.directDiffuse += (dotNL * directLight.color) * BRDF_Lambert(baseColor.rgb);
    reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert(baseColor.rgb);
  } else {
    RE_Direct_Physical(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryNormal, material, reflectedLight);
    RE_IndirectDiffuse_Physical(irradiance, geometryPosition, geometryNormal, geometryViewDir, geometryNormal, material, reflectedLight);
  }
  reflectedLight.indirectDiffuse *= sourceMaterialData.g;
  out_FragColor = vec4(reflectedLight.directDiffuse + reflectedLight.directSpecular + reflectedLight.indirectDiffuse, baseColor.a);
}
`

// Case 29 has the same Standard BRDF, but no source directional shadow owner.
// This is the source USE_SHADOWMAP=false branch, not a white shadow texture.
export const SOURCE_STANDARD_UNSHADOWED_LIGHT_SHADER = SOURCE_STANDARD_LIGHT_SHADER
  .replace(SOURCE_THREE_DIRECTIONAL_SHADOW_FRAGMENT, '')
  .replace('  directLight.color *= sourceGetShadow(sourceDirectionalShadowMatrix * vec4(texture(distanceBuffer, uv).gba, 1.0));', '')

/** r184 scene.environment consumer, including its separate dielectric/metal paths. */
export const SOURCE_STANDARD_ENVIRONMENT_SHADER = /* glsl */ `
precision highp float;
#define CUBEUV_TEXEL_WIDTH ${1 / 336}
#define CUBEUV_TEXEL_HEIGHT ${1 / 256}
#define CUBEUV_MAX_MIP 6.0
uniform sampler2D sceneBuffer;
uniform sampler2D directLightBuffer;
uniform sampler2D normalBuffer;
uniform sampler2D albedoBuffer;
uniform sampler2D distanceBuffer;
uniform sampler2D sourceMaterialBuffer;
uniform sampler2D envMap;
uniform mat4 inverseProjectionMatrix;
uniform mat4 viewMatrix;
uniform mat3 envMapRotation;
uniform float envMapIntensity;
uniform bool enabled;
uniform bool sourcePerspectiveCamera;
in vec2 v_textureCoordinates;
${SOURCE_STANDARD_BRDF}
${packing}
${SOURCE_STANDARD_MATERIAL_INPUT}
${SOURCE_THREE_CUBE_UV_CHUNK}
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
void main() {
  vec2 uv = v_textureCoordinates;
  if (texture(distanceBuffer, uv).r <= 0.0) {
    out_FragColor = texture(sceneBuffer, uv);
    return;
  }
  vec4 directLight = texture(directLightBuffer, uv);
  vec4 sourceMaterialData = texture(sourceMaterialBuffer, uv);
  if (!enabled || sourceMaterialData.b < 0.5) {
    out_FragColor = directLight;
    return;
  }
  vec4 normalData = texture(normalBuffer, uv);
  vec3 geometryNormal = unpackVec2ToNormal(normalData.xy);
  vec4 viewRay = inverseProjectionMatrix * vec4(uv * 2.0 - 1.0, -1.0, 1.0);
  vec3 geometryViewDir = sourcePerspectiveCamera ? normalize(-viewRay.xyz / viewRay.w) : vec3(0.0, 0.0, 1.0);
  PhysicalMaterial material = sourceStandardMaterial(texture(albedoBuffer, uv), normalData, sourceMaterialData);
  ReflectedLight reflectedLight = ReflectedLight(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
  vec3 irradiance = getIBLIrradiance(geometryNormal);
  vec3 radiance = getIBLRadiance(geometryViewDir, geometryNormal, material.roughness);
  RE_IndirectSpecular_Physical(radiance, irradiance, vec3(0.0), vec3(0.0), geometryNormal, geometryViewDir, geometryNormal, material, reflectedLight);
  // r184 aomap_fragment active Standard + environment path (strength=1).
  reflectedLight.indirectDiffuse *= sourceMaterialData.g;
  float dotNV = saturate(dot(geometryNormal, geometryViewDir));
  reflectedLight.indirectSpecular *= computeSpecularOcclusion(dotNV, sourceMaterialData.g, material.roughness);
  out_FragColor = vec4(directLight.rgb + reflectedLight.indirectDiffuse + reflectedLight.indirectSpecular, directLight.a);
}
`
