/**
 * Direct shader port from the pinned
 * `storybook/src/clouds/BuildingBlocks-VolumetricShape.tsx` Story.
 * Cesium supplies the same model/view/projection uniforms and box geometry;
 * the only added code is three r184's active sRGB output transfer carrier.
 */
export const SOURCE_VOLUMETRIC_SHAPE_VERTEX_SHADER = `
out vec3 vOrigin;
out vec3 vDirection;

in vec3 position;
uniform mat4 modelMatrix;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform vec3 cameraPosition;

void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vOrigin = vec3(inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
  vDirection = position - vOrigin;
  gl_Position = projectionMatrix * mvPosition;
}
`

export const SOURCE_VOLUMETRIC_SHAPE_FRAGMENT_SHADER = `
precision highp float;
precision highp sampler3D;

uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;

in vec3 vOrigin;
in vec3 vDirection;

uniform sampler3D shape;
uniform sampler3D detail;

uniform vec3 base;
uniform float threshold;
uniform float range;
uniform float opacity;
uniform float steps;
uniform float frame;
uniform float scale;

vec4 sRGBTransferOETF(in vec4 value) {
  return vec4(
    mix(
      pow(value.rgb, vec3(0.41666)) * 1.055 - vec3(0.055),
      value.rgb * 12.92,
      vec3(lessThanEqual(value.rgb, vec3(0.0031308)))
    ),
    value.a
  );
}

vec4 linearToOutputTexel(vec4 value) {
  return sRGBTransferOETF(value);
}

float remap(float value, float min1, float max1, float min2, float max2) {
  return min2 + (value - min1) / (max1 - min1) * (max2 - min2);
}

uint hash(uint seed) {
  seed = seed ^ 61u ^ (seed >> 16u);
  seed *= 9u;
  seed = seed ^ (seed >> 4u);
  seed *= 0x27d4eb2du;
  seed = seed ^ (seed >> 15u);
  return seed;
}

float random(inout uint seed) {
  return float(hash(seed)) / 4294967296.0;
}

vec2 hitBox(vec3 origin, vec3 direction) {
  const vec3 minBox = vec3(-0.5);
  const vec3 maxBox = vec3(0.5);
  vec3 a = (minBox - origin) / direction;
  vec3 b = (maxBox - origin) / direction;
  vec3 minT = min(a, b);
  vec3 maxT = max(a, b);
  float t0 = max(minT.x, max(minT.y, minT.z));
  float t1 = min(maxT.x, min(maxT.y, maxT.z));
  return vec2(t0, t1);
}

float sampleTexture(vec3 uvw) {
  return texture(shape, uvw * scale).r;
}

float shading(vec3 coord) {
  const float step = 0.005;
  return sampleTexture(coord + vec3(-step)) - sampleTexture(coord + vec3(step));
}

void main() {
  vec3 rayDirection = normalize(vDirection);
  vec2 bounds = hitBox(vOrigin, rayDirection);
  if (bounds.x > bounds.y) {
    discard;
  }

  bounds.x = max(bounds.x, 0.0);

  vec3 point = vOrigin + bounds.x * rayDirection;
  vec3 increment = 1.0 / abs(rayDirection);
  float delta = min(increment.x, min(increment.y, increment.z));
  delta /= steps;

  uint seed =
    uint(gl_FragCoord.x) * uint(1973) +
    uint(gl_FragCoord.y) * uint(9277) +
    uint(frame) * uint(26699);
  vec3 size = vec3(textureSize(shape, 0));
  float rand = random(seed) * 2.0 - 1.0;
  point += rayDirection * rand * (1.0 / size);

  vec4 color = vec4(base, 0.0);
  for (float t = bounds.x; t < bounds.y; t += delta) {
    float d = sampleTexture(point + 0.5);
    d = smoothstep(threshold - range, threshold + range, d) * opacity;

    float col = shading(point + 0.5) * 3.0 + (point.x + point.y) * 0.25 + 0.2;
    color.rgb += (1.0 - color.a) * d * col;
    color.a += (1.0 - color.a) * d;
    if (color.a > 0.99) {
      break;
    }
    point += rayDirection * delta;
  }

  out_FragColor = linearToOutputTexel(color);
}
`
