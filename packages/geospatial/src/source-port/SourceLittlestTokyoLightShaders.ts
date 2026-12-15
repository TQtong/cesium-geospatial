import packing from '../vendor/three-geospatial/core/shaders/packing.glsl?raw'
import {
  SOURCE_STANDARD_BRDF, SOURCE_STANDARD_MATERIAL_INPUT, SOURCE_STANDARD_VIEW_POSITION
} from './SourceStandardLightShaders'

/**
 * Pinned r184 physical BRDF/LTC chunks, with Cesium PVS and eye-space light inputs.
 * The source Lambert ground is selected by material kind, never by alpha.
 * No Three runtime is imported.
 */
export const SOURCE_LITTLEST_TOKYO_LOCAL_LIGHT_SHADER = /* glsl */ `
precision highp float;
uniform sampler2D inputBuffer;
uniform sampler2D normalBuffer;
uniform sampler2D distanceBuffer;
uniform sampler2D albedoBuffer;
uniform sampler2D sourceMaterialBuffer;
uniform sampler2D ltc_1;
uniform sampler2D ltc_2;
uniform mat4 inverseProjectionMatrix;
uniform bool sourcePerspectiveCamera;
uniform float localLightIntensity;

uniform vec3 pointLightPosition0;
uniform vec3 pointLightPosition1;
uniform vec3 pointLightPosition2;
uniform vec3 pointLightPosition3;
uniform vec3 pointLightPosition4;
uniform vec3 pointLightColor0;
uniform vec3 pointLightColor1;

uniform vec3 rectLightPosition0;
uniform vec3 rectLightPosition1;
uniform vec3 rectLightPosition2;
uniform vec3 rectLightHalfWidth0;
uniform vec3 rectLightHalfWidth1;
uniform vec3 rectLightHalfWidth2;
uniform vec3 rectLightHalfHeight0;
uniform vec3 rectLightHalfHeight1;
uniform vec3 rectLightHalfHeight2;
uniform vec3 rectLightColor;

in vec2 v_textureCoordinates;


// lights_pars_begin.glsl::RectAreaLight, r184.
struct RectAreaLight {
  vec3 color;
  vec3 position;
  vec3 halfWidth;
  vec3 halfHeight;
};
${SOURCE_STANDARD_BRDF.replace('#define NUM_RECT_AREA_LIGHTS 0', '#define NUM_RECT_AREA_LIGHTS 3')}
${packing}
${SOURCE_STANDARD_MATERIAL_INPUT}
${SOURCE_STANDARD_VIEW_POSITION}
float getDistanceAttenuation(
  const in float lightDistance,
  const in float cutoffDistance,
  const in float decayExponent
) {
  float distanceFalloff = 1.0 / max(pow(lightDistance, decayExponent), 0.01);
  if (cutoffDistance > 0.0) {
    distanceFalloff *= pow2(saturate(1.0 - pow4(lightDistance / cutoffDistance)));
  }
  return distanceFalloff;
}


vec3 pointLight(
  const in vec3 position,
  const in vec3 color,
  const in vec3 geometryPosition,
  const in vec3 geometryNormal,
  const in vec3 geometryViewDir,
  const in PhysicalMaterial material
) {
  vec3 lVector = position - geometryPosition;
  IncidentLight light;
  light.direction = normalize(lVector);
  light.color = color * getDistanceAttenuation(length(lVector), 0.0, 2.0);
  light.visible = light.color != vec3(0.0);
  ReflectedLight reflectedLight = ReflectedLight(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
  RE_Direct_Physical(light, geometryPosition, geometryNormal, geometryViewDir, geometryNormal, material, reflectedLight);
  return reflectedLight.directDiffuse + reflectedLight.directSpecular;
}

// Exact RE_Direct_Lambert active path used by the Story's ground Plane.
vec3 pointLightLambert(
  const in vec3 position,
  const in vec3 color,
  const in vec3 geometryPosition,
  const in vec3 geometryNormal,
  const in vec3 diffuseColor
) {
  vec3 lVector = position - geometryPosition;
  vec3 direction = normalize(lVector);
  vec3 attenuated = color * getDistanceAttenuation(length(lVector), 0.0, 2.0);
  float dotNL = saturate(dot(geometryNormal, direction));
  vec3 irradiance = dotNL * attenuated;
  return irradiance * BRDF_Lambert(diffuseColor);
}


vec3 rectAreaLight(
  const in vec3 lightPos,
  const in vec3 halfWidth,
  const in vec3 halfHeight,
  const in vec3 lightColor,
  const in vec3 geometryPosition,
  const in vec3 geometryNormal,
  const in vec3 geometryViewDir,
  const in PhysicalMaterial material
) {
  RectAreaLight light = RectAreaLight(lightColor, lightPos, halfWidth, halfHeight);
  ReflectedLight reflectedLight = ReflectedLight(vec3(0.0), vec3(0.0), vec3(0.0), vec3(0.0));
  RE_Direct_RectArea_Physical(light, geometryPosition, geometryNormal, geometryViewDir, geometryNormal, material, reflectedLight);
  return reflectedLight.directDiffuse + reflectedLight.directSpecular;
}

void main() {
  vec4 inputColor = texture(inputBuffer, v_textureCoordinates);
  float distanceToEye = texture(distanceBuffer, v_textureCoordinates).r;
  vec4 sourceMaterialData = texture(sourceMaterialBuffer, v_textureCoordinates);
  if (distanceToEye <= 0.0 || localLightIntensity <= 0.0 || sourceMaterialData.b < 0.5) {
    out_FragColor = inputColor;
    return;
  }

  vec4 normalRoughness = texture(normalBuffer, v_textureCoordinates);
  vec3 geometryNormal = unpackVec2ToNormal(normalRoughness.xy);
  vec3 geometryPosition = sourceStandardViewPosition(v_textureCoordinates, distanceToEye);
  vec3 geometryViewDir = sourcePerspectiveCamera ? normalize(-geometryPosition) : vec3(0.0, 0.0, 1.0);
  vec4 albedo = texture(albedoBuffer, v_textureCoordinates);
  PhysicalMaterial material = sourceStandardMaterial(albedo, normalRoughness, sourceMaterialData);

  vec3 color = vec3(0.0);
  if (sourceMaterialData.b > 1.5) {
    color += pointLightLambert(pointLightPosition0, pointLightColor0, geometryPosition, geometryNormal, albedo.rgb);
    color += pointLightLambert(pointLightPosition1, pointLightColor1, geometryPosition, geometryNormal, albedo.rgb);
    color += pointLightLambert(pointLightPosition2, pointLightColor1, geometryPosition, geometryNormal, albedo.rgb);
    color += pointLightLambert(pointLightPosition3, pointLightColor1, geometryPosition, geometryNormal, albedo.rgb);
    color += pointLightLambert(pointLightPosition4, pointLightColor1, geometryPosition, geometryNormal, albedo.rgb);
  } else {
    color += pointLight(pointLightPosition0, pointLightColor0, geometryPosition, geometryNormal, geometryViewDir, material);
    color += pointLight(pointLightPosition1, pointLightColor1, geometryPosition, geometryNormal, geometryViewDir, material);
    color += pointLight(pointLightPosition2, pointLightColor1, geometryPosition, geometryNormal, geometryViewDir, material);
    color += pointLight(pointLightPosition3, pointLightColor1, geometryPosition, geometryNormal, geometryViewDir, material);
    color += pointLight(pointLightPosition4, pointLightColor1, geometryPosition, geometryNormal, geometryViewDir, material);
    color += rectAreaLight(rectLightPosition0, rectLightHalfWidth0, rectLightHalfHeight0, rectLightColor, geometryPosition, geometryNormal, geometryViewDir, material);
    color += rectAreaLight(rectLightPosition1, rectLightHalfWidth1, rectLightHalfHeight1, rectLightColor, geometryPosition, geometryNormal, geometryViewDir, material);
    color += rectAreaLight(rectLightPosition2, rectLightHalfWidth2, rectLightHalfHeight2, rectLightColor, geometryPosition, geometryNormal, geometryViewDir, material);
  }
  out_FragColor = vec4(inputColor.rgb + color * localLightIntensity, inputColor.a);
}
`
