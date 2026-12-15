import { sourceColorSpace } from './SourceLutViewerShaders'
import { assembleSourceShader } from './SourceShaderAssembler'

const PACKING = /* glsl */ `
vec2 signNotZero(vec2 v) {
  return vec2(v.x >= 0.0 ? 1.0 : -1.0, v.y >= 0.0 ? 1.0 : -1.0);
}
vec3 unpackVec2ToNormal(vec2 e) {
  vec3 v = vec3(e.xy, 1.0 - abs(e.x) - abs(e.y));
  if (v.z < 0.0) v.xy = (1.0 - abs(v.yx)) * signNotZero(v.xy);
  return normalize(v);
}`

/** Direct port of effects/shaders/geometryEffect.frag OUTPUT_NORMAL/PBR. */
export function createSourceGeometryEffectShader(output: 'normal' | 'pbr'): string {
  return `
precision highp float;
uniform sampler2D inputBuffer;
uniform sampler2D geometryBuffer;
in vec2 v_textureCoordinates;
${PACKING}
void main() {
  vec4 inputColor = texture(inputBuffer, v_textureCoordinates);
  vec4 normalMetalnessRoughness = texture(geometryBuffer, v_textureCoordinates);
  ${
    output === 'normal'
      ? 'vec3 normal = unpackVec2ToNormal(normalMetalnessRoughness.xy);\n  out_FragColor = vec4(normal * 0.5 + 0.5, inputColor.a);'
      : 'out_FragColor = vec4(normalMetalnessRoughness.b, normalMetalnessRoughness.a, 0.0, inputColor.a);'
  }
}`
}

/** Reproject PVS eye distance into the full camera's non-log depth buffer. */
export const SOURCE_PROJECTED_DEPTH_INPUT = /* glsl */ `
uniform mat4 projectionMatrix;
uniform mat4 inverseProjectionMatrix;
float readDepthValue(const sampler2D distanceBuffer, const vec2 uv) {
  float distance = texture(distanceBuffer, uv).r;
  if (distance <= 0.0) return 1.0;
  vec4 ray = inverseProjectionMatrix * vec4(uv * 2.0 - 1.0, -1.0, 1.0);
  ray /= ray.w;
  vec3 position;
  if (inverseProjectionMatrix[2][3] != 0.0) {
    position = normalize(ray.xyz) * distance;
  } else {
    position = vec3(ray.xy, -sqrt(max(0.0, distance * distance - dot(ray.xy, ray.xy))));
  }
  vec4 clip = projectionMatrix * vec4(position, 1.0);
  return clamp(clip.z / clip.w * 0.5 + 0.5, 0.0, 1.0);
}
`

// DEPTH_PACKING is intentionally absent. The adapter supplies readDepthValue
// while the pinned effect retains its own linearization and Turbo color map.
export const SOURCE_DEPTH_EFFECT_SHADER = assembleSourceShader({
  entry: 'effects/shaders/depthEffect.frag',
  prefix: /* glsl */ `
#define USE_TURBO
uniform sampler2D inputBuffer;
uniform sampler2D depthBuffer;
uniform float cameraNear;
uniform float cameraFar;
in vec2 v_textureCoordinates;
${SOURCE_PROJECTED_DEPTH_INPUT}
${sourceColorSpace}`,
  suffix: /* glsl */ `
void main() {
  vec4 color;
  mainImage(texture(inputBuffer, v_textureCoordinates), v_textureCoordinates, color);
  out_FragColor = linearToOutputTexel(color);
}`
})
