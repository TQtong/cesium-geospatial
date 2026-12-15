/**
 * Compile-time active directional PCF path copied from three@0.184.0:
 * `shadowmap_pars_fragment.glsl.js` and `shadowmap_vertex.glsl.js`.
 *
 * The outer PCF equations/constants are retained, but the current carrier
 * expands hardware comparison manually. The legacy position/normal helper
 * below still serves unported consumers; cases 13/14 instead pass their
 * interpolated vertex-biased position directly to sourceGetShadow. Hardware
 * comparison remains incomplete; see doc/06 sections 6.7–6.10.
 */
export const SOURCE_THREE_DIRECTIONAL_SHADOW_FRAGMENT = /* glsl */ `
uniform sampler2D sourceDirectionalShadowMap;
uniform mat4 sourceDirectionalShadowMatrix;
uniform vec2 sourceDirectionalShadowMapSize;
uniform float sourceDirectionalShadowIntensity;
uniform float sourceDirectionalShadowBias;
uniform float sourceDirectionalShadowNormalBias;
uniform float sourceDirectionalShadowRadius;

float sourceInterleavedGradientNoise(vec2 position) {
  return fract(52.9829189 * fract(dot(position, vec2(0.06711056, 0.00583715))));
}

vec2 sourceVogelDiskSample(int sampleIndex, int samplesCount, float phi) {
  const float goldenAngle = 2.399963229728653;
  float r = sqrt((float(sampleIndex) + 0.5) / float(samplesCount));
  float theta = float(sampleIndex) * goldenAngle + phi;
  return vec2(cos(theta), sin(theta)) * r;
}

// Cesium 1.133.1's current uniform binder rejects sampler2DShadow. This manual
// four-comparison/bilinear helper is not proven equivalent to the source
// driver PCF; restoring the source sampler interface is a bridge concern.
float sourceShadowTexelCompare(const ivec2 coord, const float referenceDepth) {
  ivec2 size = textureSize(sourceDirectionalShadowMap, 0);
  ivec2 clampedCoord = clamp(coord, ivec2(0), size - ivec2(1));
  return step(referenceDepth, texelFetch(sourceDirectionalShadowMap, clampedCoord, 0).r);
}

float sourceLinearShadowCompare(const vec2 uv, const float referenceDepth) {
  vec2 position = uv * sourceDirectionalShadowMapSize - vec2(0.5);
  ivec2 base = ivec2(floor(position));
  vec2 weight = fract(position);
  float s00 = sourceShadowTexelCompare(base, referenceDepth);
  float s10 = sourceShadowTexelCompare(base + ivec2(1, 0), referenceDepth);
  float s01 = sourceShadowTexelCompare(base + ivec2(0, 1), referenceDepth);
  float s11 = sourceShadowTexelCompare(base + ivec2(1, 1), referenceDepth);
  return mix(mix(s00, s10, weight.x), mix(s01, s11, weight.x), weight.y);
}

float sourceGetShadow(vec4 shadowCoord) {
  float shadow = 1.0;

  shadowCoord.xyz /= shadowCoord.w;
  shadowCoord.z += sourceDirectionalShadowBias;

  bool inFrustum = shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 &&
    shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0;
  bool frustumTest = inFrustum && shadowCoord.z <= 1.0;

  if (frustumTest) {
    vec2 texelSize = vec2(1.0) / sourceDirectionalShadowMapSize;
    float radius = sourceDirectionalShadowRadius * texelSize.x;
    float phi = sourceInterleavedGradientNoise(gl_FragCoord.xy) * PI2;

    shadow = (
      sourceLinearShadowCompare(
        shadowCoord.xy + sourceVogelDiskSample(0, 5, phi) * radius,
        shadowCoord.z
      ) +
      sourceLinearShadowCompare(
        shadowCoord.xy + sourceVogelDiskSample(1, 5, phi) * radius,
        shadowCoord.z
      ) +
      sourceLinearShadowCompare(
        shadowCoord.xy + sourceVogelDiskSample(2, 5, phi) * radius,
        shadowCoord.z
      ) +
      sourceLinearShadowCompare(
        shadowCoord.xy + sourceVogelDiskSample(3, 5, phi) * radius,
        shadowCoord.z
      ) +
      sourceLinearShadowCompare(
        shadowCoord.xy + sourceVogelDiskSample(4, 5, phi) * radius,
        shadowCoord.z
      )
    ) * 0.2;
  }

  return mix(1.0, shadow, sourceDirectionalShadowIntensity);
}

float sourceGetDirectionalShadow(const vec3 worldPosition, const vec3 worldNormal) {
  vec4 shadowWorldPosition = vec4(
    worldPosition + worldNormal * sourceDirectionalShadowNormalBias,
    1.0
  );
  return sourceGetShadow(sourceDirectionalShadowMatrix * shadowWorldPosition);
}
`
